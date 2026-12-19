/**
 * 文章原始 Markdown 索引（构建时生成，供彩蛋「本地草稿箱」使用）。
 * 内容与博客页面公开可见的内容一致，只是额外携带源码，
 * 让编辑模式能加载某篇已发布文章的真实 Markdown 进行修改。
 */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

export const GET: APIRoute = async () => {
  const posts = (await getCollection('posts', ({ data }) => !data.draft)).map((post) => ({
    slug: post.id,
    title: post.data.title,
    description: post.data.description,
    date: post.data.date.toISOString().slice(0, 10),
    tags: post.data.tags,
    body: post.body ?? '',
  }));

  return new Response(JSON.stringify({ posts }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
