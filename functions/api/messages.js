/**
 * 留言板接口：
 * - GET  /api/messages        最新 50 条留言
 * - POST /api/messages        发表留言 { name?, message, website?（蜜罐） }
 * 防刷：蜜罐字段、限长、禁链接、同 IP 60 秒一条 / 每天最多 10 条。
 */
import { ensureSchema, dbUnavailable, hashIp } from '../_lib/db.js';

const MAX_NAME = 20;
const MAX_MESSAGE = 300;

export async function onRequestGet(context) {
  const db = context.env.DB;
  if (!db) return dbUnavailable();
  await ensureSchema(db);
  const { results } = await db
    .prepare(
      'SELECT id, name, message, created_at FROM messages ORDER BY id DESC LIMIT 50'
    )
    .all();
  return Response.json(
    { messages: results },
    { headers: { 'Cache-Control': 'public, max-age=30' } }
  );
}

export async function onRequestPost(context) {
  const db = context.env.DB;
  if (!db) return dbUnavailable();

  let body;
  try {
    body = await context.request.json();
  } catch {
    return Response.json({ error: '请求格式不对' }, { status: 400 });
  }

  // 蜜罐：正常访客看不到这个字段，填了的基本是机器人，假装成功直接丢弃
  if (body.website) return Response.json({ ok: true });

  const name = String(body.name || '匿名').trim().slice(0, MAX_NAME) || '匿名';
  const message = String(body.message || '').trim();
  if (!message) return Response.json({ error: '留言不能为空' }, { status: 400 });
  if (message.length > MAX_MESSAGE) {
    return Response.json(
      { error: `留言太长了，最多 ${MAX_MESSAGE} 字` },
      { status: 400 }
    );
  }
  if (/https?:\/\/|www\./i.test(message)) {
    return Response.json({ error: '留言里不能带链接' }, { status: 400 });
  }

  await ensureSchema(db);
  const ipHash = await hashIp(context.request);
  const now = new Date();
  const minuteAgo = new Date(now.getTime() - 60_000).toISOString();
  const dayAgo = new Date(now.getTime() - 86_400_000).toISOString();

  const recent = await db
    .prepare(
      `SELECT
         SUM(created_at > ?1) AS last_minute,
         SUM(created_at > ?2) AS last_day
       FROM messages WHERE ip_hash = ?3`
    )
    .bind(minuteAgo, dayAgo, ipHash)
    .first();
  if ((recent?.last_minute ?? 0) > 0) {
    return Response.json({ error: '发得太快啦，一分钟后再试' }, { status: 429 });
  }
  if ((recent?.last_day ?? 0) >= 10) {
    return Response.json({ error: '今天留言次数到上限了，明天再来' }, { status: 429 });
  }

  const createdAt = now.toISOString();
  const inserted = await db
    .prepare(
      'INSERT INTO messages (name, message, ip_hash, created_at) VALUES (?1, ?2, ?3, ?4)'
    )
    .bind(name, message, ipHash, createdAt)
    .run();

  return Response.json({
    ok: true,
    message: {
      id: inserted.meta.last_row_id,
      name,
      message,
      created_at: createdAt,
    },
  });
}
