/**
 * Cloudflare Pages Function：GET /api/stars
 * 实时统计 wxk66 全部非 fork 公开仓库的 Star 总数，结果缓存 1 小时。
 * 首页战绩条用它刷新构建时写入的数字，这样不用重新部署也能看到最新 Star。
 */
const USER = 'wxk66';

export async function onRequestGet(context) {
  const cache = caches.default;
  const cacheKey = new Request(new URL('/api/stars', context.request.url));
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const resp = await fetch(
    `https://api.github.com/users/${USER}/repos?per_page=100`,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'wxk66-blog-pages-function',
      },
    }
  );
  if (!resp.ok) {
    return Response.json(
      { error: `GitHub API ${resp.status}` },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  const repos = await resp.json();
  const own = repos.filter((r) => !r.fork && !r.private);
  const total = own.reduce((sum, r) => sum + (r.stargazers_count ?? 0), 0);
  const top = own
    .map((r) => ({ name: r.name, stars: r.stargazers_count ?? 0 }))
    .sort((a, b) => b.stars - a.stars)
    .slice(0, 5);

  const out = Response.json(
    { total, top, updatedAt: new Date().toISOString() },
    { headers: { 'Cache-Control': 'public, max-age=3600' } }
  );
  context.waitUntil(cache.put(cacheKey, out.clone()));
  return out;
}
