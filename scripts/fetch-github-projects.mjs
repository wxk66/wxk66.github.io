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
const KEEP_FORKS = new Set(['fluxdo', 'magpie-android']);

// 不展示的仓库（博客本体不是作品集项目）
const EXCLUDE = new Set(['wxk66.github.io']);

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
  'private-diary': {
    description:
      '完全离线、私密的日历式日记应用：PWA + Android APK，无账号、无网络请求，中英双语。',
  },
  BigCursor: {
    description: '晃一晃鼠标，Windows 光标就放大；停下来自动恢复。给找不到光标的人的小工具。',
  },
  'magpie-android': { language: 'Kotlin' },
};

// 断网 / 限流时的兜底数据（与最近一次成功拉取的真实数据一致）
const FALLBACK = [
  {
    "name": "private-diary",
    "description": "完全离线、私密的日历式日记应用：PWA + Android APK，无账号、无网络请求，中英双语。",
    "language": "HTML",
    "stars": 12,
    "forks": 2,
    "updatedAt": "2026-10-01T04:31:21Z",
    "url": "https://github.com/wxk66/private-diary",
    "topics": [
      "android",
      "apk",
      "i18n",
      "journal",
      "no-network",
      "offline-first",
      "privacy",
      "pwa",
      "vanilla-js",
      "webview"
    ]
  },
  {
    "name": "clash-node-filter",
    "description": "网络节点过滤工具：按关键字 / 正则批量筛选 Clash 订阅节点。",
    "language": "Go",
    "stars": 5,
    "forks": 0,
    "updatedAt": "2026-10-28T13:28:16Z",
    "url": "https://github.com/wxk66/clash-node-filter",
    "topics": []
  },
  {
    "name": "BigCursor",
    "description": "晃一晃鼠标，Windows 光标就放大；停下来自动恢复。给找不到光标的人的小工具。",
    "language": "C#",
    "stars": 1,
    "forks": 0,
    "updatedAt": "2026-12-04T12:22:49Z",
    "url": "https://github.com/wxk66/BigCursor",
    "topics": []
  },
  {
    "name": "jingse-koutu",
    "description": "按颜色删除图片背景的 Windows 桌面工具 | Windows desktop tool to erase image backgrounds by color",
    "language": "Python",
    "stars": 1,
    "forks": 0,
    "updatedAt": "2026-10-11T02:16:53Z",
    "url": "https://github.com/wxk66/jingse-koutu",
    "topics": []
  },
  {
    "name": "lan-enhancer",
    "description": "它把多人游戏界面里平平无奇的「局域网房间」列表，升级成像服务器列表一样显示延迟、玩家数和版本还能一键屏蔽垃圾房间列表",
    "language": "Java",
    "stars": 1,
    "forks": 0,
    "updatedAt": "2026-08-28T13:18:46Z",
    "url": "https://github.com/wxk66/lan-enhancer",
    "topics": []
  },
  {
    "name": "mc-lan-scanner",
    "description": "扫描局域网内开放的 Minecraft 联机房间，显示 MOTD 与协议版本。",
    "language": "Python",
    "stars": 1,
    "forks": 0,
    "updatedAt": "2026-07-02T09:26:25Z",
    "url": "https://github.com/wxk66/mc-lan-scanner",
    "topics": []
  },
  {
    "name": "fluxdo",
    "description": "一个 Linux.do 第三方客户端",
    "language": "Dart",
    "stars": 0,
    "forks": 0,
    "updatedAt": "2026-11-09T07:56:26Z",
    "url": "https://github.com/wxk66/fluxdo",
    "topics": []
  },
  {
    "name": "key2magpie",
    "description": "轻量 Tampermonkey 脚本：一键将 New API / Sub2API Key 导入 Magpie",
    "language": "JavaScript",
    "stars": 0,
    "forks": 0,
    "updatedAt": "2026-12-11T13:50:43Z",
    "url": "https://github.com/wxk66/key2magpie",
    "topics": []
  },
  {
    "name": "magpie-android",
    "description": "magpie手机端 非官方 magpie Android 客户端：无需 Root 在手机上运行本地 AI 网关，支持 App 内更新内核、局域网共享与 Material 3 界面",
    "language": "Kotlin",
    "stars": 0,
    "forks": 0,
    "updatedAt": "2026-12-19T12:20:53Z",
    "url": "https://github.com/wxk66/magpie-android",
    "topics": []
  },
  {
    "name": "ScreenDock",
    "description": "浮屏：把浏览器窗口托管到扩展屏或屏幕之外，任务栏独立图标一键召回",
    "language": "C#",
    "stars": 0,
    "forks": 0,
    "updatedAt": "2026-12-18T13:21:36Z",
    "url": "https://github.com/wxk66/ScreenDock",
    "topics": []
  }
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
    .filter((r) => !EXCLUDE.has(r.name))
    .filter((r) => !r.fork || KEEP_FORKS.has(r.name))
    .map((r) => {
      const ov = OVERRIDES[r.name] ?? {};
      return {
        name: r.name,
        description: ov.description || r.description || '',
        language: ov.language || r.language || null,
        stars: r.stargazers_count ?? 0,
        forks: r.forks_count ?? 0,
        updatedAt: r.pushed_at ?? r.updated_at ?? null,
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
