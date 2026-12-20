/**
 * Cloudflare Pages Function：GET /api/now
 * 证明 Pages 不只是静态托管——这个接口跑在 Cloudflare 边缘节点上。
 * 在 GitHub Pages 等纯静态托管上不存在，前端会自动降级提示。
 */
export function onRequestGet(context) {
  const now = new Date();
  const beijing = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour12: false,
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);
  return Response.json(
    {
      message: `服务器说：现在是北京时间 ${beijing}。`,
      now: now.toISOString(),
      colo: context.request.cf?.colo ?? null,
      country: context.request.cf?.country ?? null,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
