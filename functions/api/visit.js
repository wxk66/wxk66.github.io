/**
 * 访问计数接口：
 * - GET  /api/visit   只读当前总数
 * - POST /api/visit   +1 并返回总数（前端用 localStorage 保证每浏览器每天只记一次）
 */
import { ensureSchema, dbUnavailable } from '../_lib/db.js';

async function readTotal(db) {
  const row = await db
    .prepare("SELECT value FROM counters WHERE key = 'visits'")
    .first();
  return row?.value ?? 0;
}

export async function onRequestGet(context) {
  const db = context.env.DB;
  if (!db) return dbUnavailable();
  await ensureSchema(db);
  return Response.json(
    { total: await readTotal(db) },
    { headers: { 'Cache-Control': 'public, max-age=60' } }
  );
}

export async function onRequestPost(context) {
  const db = context.env.DB;
  if (!db) return dbUnavailable();
  await ensureSchema(db);
  await db
    .prepare(
      `INSERT INTO counters (key, value) VALUES ('visits', 1)
       ON CONFLICT(key) DO UPDATE SET value = value + 1`
    )
    .run();
  return Response.json(
    { total: await readTotal(db) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
