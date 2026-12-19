#!/usr/bin/env node
/**
 * 构建时拉取 GitHub 公开仓库数据 → src/data/projects.json
 *
 * 设计要点：
 * - 前端只读取这个 JSON，运行时不请求任何 GitHub 接口；
 * - GITHUB_TOKEN 可选：设置后可避开匿名请求的限流（无需任何 scope）；
 * - 拉取失败时保留现有 projects.json（本地也没有则写入内置回退数据），
 *   构建永不因网络问题中断；
 * - OVERRIDES 用于补全 API 缺失的字段（如 fork 的语言识别为空），
 *   除此之外不编造任何数据。
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const USER = process.env.GITHUB_USERNAME || 'wxk66';
const TOKEN = process.env.GITHUB_TOKEN || '';
const OUT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'src',
  'data',
  'projects.json'
);

// fork 仓库默认排除；白名单里的 fork 属于代表项目，保留展示
const KEEP_FORKS = new Set(['fluxdo', 'zcode-switch']);

// 手动补全 API 缺失的字段
const OVERRIDES = {
  fluxdo: { language: 'Dart' },
  'zcode-switch': { language: 'Rust' },
  'clash-node-filter': {
    description: '网络节点过滤工具：按关键字 / 正则批量筛选 Clash 订阅节点。',
  },
  'mc-lan-scanner': {
    description: '扫描局域网内开放的 Minecraft 联机房间，显示 MOTD 与协议版本。',
  },
};

// 断网 / 限流时的兜底数据（与最近一次成功拉取的真实数据一致）
const FALLBACK = [
  {
    name: 'private-diary',
    description:
      'A fully offline, calendar-style private journal — PWA + Android APK. No account, no network, bilingual (中文 / English).',
    language: 'HTML',
    stars: 9,
    url: 'https://github.com/wxk66/private-diary',
    topics: ['android', 'apk', 'i18n', 'journal', 'offline-first', 'privacy', 'pwa'],
  },
  {
    name: 'clash-node-filter',
    description: '网络节点过滤工具：按关键字 / 正则批量筛选 Clash 订阅节点。',
    language: 'Go',
    stars: 4,
    url: 'https://github.com/wxk66/clash-node-filter',
    topics: [],
  },
  {
    name: 'mc-lan-scanner',
    description: '扫描局域网内开放的 Minecraft 联机房间，显示 MOTD 与协议版本。',
    language: 'Python',
    stars: 1,
    url: 'https://github.com/wxk66/mc-lan-scanner',
    topics: [],
  },
  {
    name: 'lan-enhancer',
    description:
      '把多人游戏界面里平平无奇的「局域网房间」列表，升级成像服务器列表一样显示延迟、玩家数和版本，还能一键屏蔽垃圾房间。',
    language: 'Java',
    stars: 0,
    url: 'https://github.com/wxk66/lan-enhancer',
    topics: [],
  },
  {
    name: 'fluxdo',
    description: '一个 Linux.do 第三方客户端',
    language: 'Dart',
    stars: 0,
    url: 'https://github.com/wxk66/fluxdo',
    topics: [],
  },
  {
    name: 'zcode-switch',
    description: 'One-click switcher for multiple ZCode accounts · 多账号一键切换，额度展示 / 活动领取 / 加密导出',
    language: 'Rust',
    stars: 0,
    url: 'https://github.com/wxk66/zcode-switch',
    topics: [],
  },
];

// 安全校验：只允许 HTTPS 且目标固定为 GitHub API，防止环境变量把请求指到别处
function assertSafeUrl(u) {
  if (u.protocol !== 'https:') throw new Error(`拒绝非 HTTPS 请求: ${u}`);
  if (u.host !== 'api.github.com') throw new Error(`拒绝非 GitHub API 请求: ${u}`);
}

async function readExisting() {
  try {
    const data = JSON.parse(await readFile(OUT, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function main() {
  const url = new URL(
    `https://api.github.com/users/${encodeURIComponent(USER)}/repos?per_page=100&sort=updated`
  );
  assertSafeUrl(url);

  const existing = await readExisting();

  let repos;
  try {
    const resp = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'wxk66-blog-build',
        ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
      },
    });
    if (!resp.ok) throw new Error(`GitHub API ${resp.status} ${resp.statusText}`);
    repos = await resp.json();
    if (!Array.isArray(repos)) {
      throw new Error('GitHub API 返回了非数组数据（通常是限流响应）');
    }
  } catch (err) {
    console.warn(`[fetch-github-projects] 拉取失败：${err.message}`);
    if (existing.length > 0) {
      console.warn('[fetch-github-projects] 保留现有 src/data/projects.json 继续构建。');
      return;
    }
    console.warn('[fetch-github-projects] 本地无数据，写入内置回退数据（请尽快配好网络或 GITHUB_TOKEN 重新拉取）。');
    await mkdir(path.dirname(OUT), { recursive: true });
    await writeFile(OUT, JSON.stringify(FALLBACK, null, 2) + '\n', 'utf8');
    return;
  }

  const projects = repos
    .filter((r) => !r.private)
    .filter((r) => !r.fork || KEEP_FORKS.has(r.name))
    .map((r) => {
      const ov = OVERRIDES[r.name] ?? {};
      return {
        name: r.name,
        description: r.description || ov.description || '',
        language: r.language || ov.language || null,
        stars: r.stargazers_count ?? 0,
        url: r.html_url,
        topics: r.topics ?? [],
      };
    })
    .sort((a, b) => b.stars - a.stars || a.name.localeCompare(b.name));

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(projects, null, 2) + '\n', 'utf8');
  console.log(`[fetch-github-projects] 已写入 ${projects.length} 个项目 → src/data/projects.json`);
}

main();
