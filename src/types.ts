/** src/data/projects.json 中单个项目的结构 */
export interface Project {
  name: string;
  description: string;
  /** 主语言，GitHub 检测不到时为 null（按「其他」处理） */
  language: string | null;
  stars: number;
  forks: number;
  /** 最近更新日期（ISO 字符串），旧数据可能没有 */
  updatedAt: string | null;
  url: string;
  topics: string[];
}

/** 项目页语言过滤分组 */
export const LANGUAGE_GROUPS = [
  '全部',
  'Python',
  'Go',
  'Java',
  'C#',
  'JavaScript',
  'Dart',
  'HTML',
  '其他',
] as const;

/** 归组：四大主力语言单独一组，其余（含未知）归「其他」 */
export function languageGroup(language: string | null): string {
  if (language && (LANGUAGE_GROUPS as readonly string[]).includes(language)) {
    return language;
  }
  return '其他';
}

/** 语言对应的圆点颜色（低饱和，与整体克制的配色不冲突） */
export const LANGUAGE_COLORS: Record<string, string> = {
  Python: '#3776ab',
  Go: '#00add8',
  Java: '#b07219',
  Rust: '#dea584',
  Dart: '#0175c2',
  TypeScript: '#3178c6',
  JavaScript: '#e8c268',
  'C#': '#178600',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
};

export function languageColor(language: string | null): string {
  if (!language) return 'var(--muted)';
  return LANGUAGE_COLORS[language] ?? 'var(--muted)';
}
