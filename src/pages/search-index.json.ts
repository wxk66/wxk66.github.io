/**
 * 全局搜索索引（构建时生成，⌘K 搜索弹窗唯一的数据源）。
 * 文章取标题 / 描述 / 标签，项目取名称 / 描述 / topics。
 * 前端运行时不请求任何外部服务。
 */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { projects } from '../utils/projects';

export const GET: APIRoute = async () => {
  const posts = (await getCollection('posts', ({ data }) => !data.draft)).map((post) => ({
    title: post.data.title,
    description: post.data.description,
    tags: post.data.tags,
    url: `/blog/${post.id}/`,
    date: post.data.date.toISOString().slice(0, 10),
  }));

  const index = {
    posts,
    projects: projects.map((p) => ({
      name: p.name,
      description: p.description,
      topics: p.topics,
      url: p.url,
    })),
  };

  return new Response(JSON.stringify(index), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
