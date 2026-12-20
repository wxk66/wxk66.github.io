import rawProjects from '../data/projects.json';
import { SITE } from '../config/site';
import type { Project } from '../types';

/**
 * 项目数据只来自构建时生成的 src/data/projects.json。
 * 前端任何地方都不请求 GitHub 接口。
 */
export const projects: Project[] = rawProjects as Project[];

/** 首页精选：按 site.ts 里的 featuredProjects 顺序取，缺了就用星标最高的补 */
export function getFeaturedProjects(limit = 4): Project[] {
  const byName = new Map(projects.map((p) => [p.name, p]));
  const picked: Project[] = [];
  for (const name of SITE.featuredProjects) {
    const p = byName.get(name);
    if (p) picked.push(p);
    if (picked.length >= limit) return picked;
  }
  for (const p of [...projects].sort((a, b) => b.stars - a.stars)) {
    if (picked.length >= limit) break;
    if (!picked.includes(p)) picked.push(p);
  }
  return picked;
}

/** Star 数格式化：1234 → 1.2k */
export function formatStars(n: number): string {
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(n);
}

/** 全部项目 Star 总数（构建时数据；Cloudflare 上还会用 /api/stars 实时刷新） */
export const totalStars = projects.reduce((sum, p) => sum + p.stars, 0);

/** 项目里出现过的主语言种数 */
export const languageCount = new Set(
  projects.map((p) => p.language).filter(Boolean)
).size;
