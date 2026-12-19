import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * 博客文章集合：src/content/posts/ 下的 Markdown。
 * frontmatter 必须包含 title / description / date，tags 可选。
 */
const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    /** 草稿：true 时不出现在列表、RSS、搜索中 */
    draft: z.boolean().default(false),
  }),
});

export const collections = { posts };
