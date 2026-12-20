/**
 * D1 共享逻辑：留言板 + 访问计数共用一个数据库（绑定名 DB）。
 * 表结构在首次请求时自动创建，免去手动在控制台执行 SQL。
 */
export async function ensureSchema(db) {
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        message TEXT NOT NULL,
        ip_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`
    ),
    db.prepare(
      `CREATE INDEX IF NOT EXISTS idx_messages_created ON messages (created_at DESC)`
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS counters (
        key TEXT PRIMARY KEY,
        value INTEGER NOT NULL DEFAULT 0
      )`
    ),
  ]);
}

export function dbUnavailable() {
  return Response.json(
    { error: '数据库未绑定（需要给 Pages 项目绑定名为 DB 的 D1 数据库）' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } }
  );
}

/** IP 只存哈希，用于限频，不存明文 */
export async function hashIp(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const data = new TextEncoder().encode(`wxk66-blog:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}
