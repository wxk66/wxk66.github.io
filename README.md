# wxk66 的个人博客

纯静态的个人博客 / 作品集。Astro + Tailwind CSS 构建，现代极简风格，强调阅读体验与流畅度。

**特点：无后端、无评论系统、无运行时第三方请求**——所有项目数据在构建时生成本地 JSON，访客与站点之间只有你自己的域名。

## 特性

- **框架**：Astro 5（Content Collections 管理 Markdown，View Transitions API 页面切换）
- **样式**：Tailwind CSS v4 + CSS 设计令牌，默认浅色，深色模式跟随系统 / 手动切换（记忆在 localStorage）
- **语言**：TypeScript 严格模式；客户端只有一份原生 TS 小脚本（搜索 / 复制 / 打字机 / 筛选），无框架运行时
- **代码高亮**：Shiki 双主题（github-light / github-dark），跟随明暗模式自动切换，带一键复制按钮
- **全局搜索**：`Ctrl / Cmd + K`，检索文章标题 / 描述 / 标签与项目名称 / topics，数据来自构建时生成的 `/search-index.json`
- **RSS**：`/rss.xml` 自动生成；**SEO**：语义化 HTML、动态 meta、Open Graph、`sitemap.xml`
- **项目数据**：构建时由 `scripts/fetch-github-projects.mjs` 从 GitHub API 拉取，写入 `src/data/projects.json`，前端只读该文件
- **动效**：Hero 逐字入场、滚动渐显、鼠标追随微光、卡片聚光 + 轻微 3D 倾斜，全部基于 CSS transition / animation + Astro View Transitions，尊重 `prefers-reduced-motion`
- **彩蛋草稿箱**：连点左上角 logo 5 次 → 输入口令 → 在浏览器里直接新建 / 编辑文章（见下文）
- **无障碍**：跳转链接、aria 标签、键盘可操作的搜索与筛选
- **统计接口**：默认关闭，接入位置见 `src/components/BaseHead.astro` 中注释（Umami 示例）

## 快速开始

需要 Node.js ≥ 20。

```bash
npm install
npm run dev        # 开发服务器 http://localhost:4321
```

## 构建

```bash
# 可选：配置 GitHub Token，避免匿名拉取时的限流（不需要任何 scope）
cp .env.example .env

npm run build      # 会先自动执行 prebuild：拉取 GitHub 项目数据
npm run preview    # 本地预览构建产物
```

关于项目数据拉取：

- 脚本读取 `GITHUB_USERNAME`（默认 `wxk66`）和 `GITHUB_TOKEN`（可选）；
- **拉取失败不会中断构建**：会保留上一次的 `src/data/projects.json`；本地也没有数据时，写入脚本内置的回退数据（与最近一次成功拉取的真实数据一致）；
- 想手动重新拉取：`npm run fetch-projects`；
- fork 仓库默认不展示，`KEEP_FORKS` 白名单中的除外；API 缺失字段用脚本内的 `OVERRIDES` 补全。

## 彩蛋：本地草稿箱（浏览器里直接写博客）

这是一个纯静态站点，没有后端，无法把内容直接写进服务器。草稿箱提供了「能在网页里写、也有办法正式发布」的折中方案：

**进入方式**：连点左上角 logo 5 次 → 输入口令（默认 `130220`，在 `src/config/site.ts` 的 `editPasscode` 修改）→ 右下角出现「草稿箱」按钮。

**能做什么**：

- **新建文章**：填写标题 / slug / 日期 / 标签 / 摘要，正文用 Markdown，带实时预览（`Ctrl / Cmd + S` 快速保存）；
- **编辑已发布文章**：构建时会把每篇文章的原始 Markdown 生成到 `/posts-source.json`，编辑模式加载真实源码，改完保存为本地修改（可一键「还原为线上版本」）；
- **草稿在博客列表页可见**：解锁状态下，`/blog/` 顶部会显示本地草稿（带「未发布」徽章），点击可直接继续编辑；
- **导出 .md**：把草稿导出为标准文章文件，放进 `src/content/posts/` 提交到仓库并重新部署，即正式发布；
- **JSON 备份 / 导入**：换浏览器或清缓存前，用左上角的下载 / 上传按钮迁移全部草稿。

**必须知道的边界**：

1. 草稿只保存在**当前浏览器的 localStorage** 里——换设备、清缓存、无痕模式都会丢失，重要内容请及时导出；
2. 口令写在前端代码里，只是入口门槛而**不是安全机制**；草稿本来也只存在于各自浏览器中，他人解锁影响不到你；
3. 预览渲染用 `marked`，面向作者本人使用，未做额外消毒；
4. 草稿不会进入 RSS / sitemap / 搜索索引——只有提交到仓库构建后的文章才会。

## 写文章

在 `src/content/posts/` 下新建 Markdown 文件：

```markdown
---
title: 文章标题
description: 一句话摘要（用于列表、SEO 和 RSS）
date: 2026-10-06
tags: [标签1, 标签2]
---

正文……
```

文件名即 URL（`foo.md` → `/blog/foo/`）。`draft: true` 的文章不会出现在列表、RSS 和搜索中。

## 小游戏

- **小游戏中心**：`/games/`（贪吃蛇 / 2048 / 俄罗斯方块 / 打方块），源码在 `src/pages/games/index.astro`，画布配色跟随站点明暗主题，键盘和触屏都能玩；最高分存在浏览器 localStorage，无需任何后端。
- **纯静态**：全站没有任何服务端接口或常驻进程，构建出的 `dist/` 丢到任意静态托管都能完整运行。

## 自定义个人信息

**只需改一个文件：`src/config/site.ts`**——姓名、站点标题、描述、邮箱、导航、Hero 文案、打字机句子、首页弹幕、技能标签云、时间线都在里面。「关于」页的正文在 `src/pages/about.astro`。

## 部署

### Vercel

1. 把仓库推到 GitHub；
2. Vercel → Add New Project → 导入该仓库；
3. Framework Preset 会自动识别为 **Astro**（Build Command `npm run build`，Output `dist`）；
4. 环境变量里添加：
   - `GITHUB_TOKEN`（可选，避免构建时限流）
   - `SITE_URL`（如 `https://your-domain.com`，影响 sitemap / canonical / RSS）
5. Deploy。

之后每次 push 会自动重新构建，项目数据随之更新。

### 自建服务器（无 root / 共用服务器也可用）

一条命令完成构建、上传、服务上线与线上验证：

```bash
node scripts/deploy.mjs
```

首次使用前，在项目根目录建一个 `.env.deploy`（已加入 `.gitignore`，**不要提交**）：

```ini
DEPLOY_HOST=服务器IP
DEPLOY_PORT=22
DEPLOY_USER=ssh用户名
DEPLOY_PASSWORD=ssh密码
# 对外 HTTP 端口：没有 root 绑不了 80/443，用高位端口（默认 8000）
DEPLOY_WEB_PORT=8000
# 站点正式地址（影响 sitemap / canonical / RSS），留空则自动按上面拼
DEPLOY_SITE_URL=http://服务器IP:8000
```

方案：网站文件部署到家目录 `~/wxk66-blog/site`，用 **Caddy** 单文件二进制（放在 `~/bin`，首次部署自动下载，不需要 root）做静态服务器，由 **systemd --user** 用户级服务托管（`wxk66-blog.service`，自动重启；服务器开启 linger 时断线、重启后也会自动拉起）。之后更新站点，重复运行同一条命令即可（每次全量替换）。若服务器上还留着旧版 `wxk66-score` 排行榜服务，部署脚本会自动停用并移除它（保留同目录 `leaderboard.json` 数据不删）。

常用命令（SSH 到服务器后）：

```bash
systemctl --user status  wxk66-blog     # 查看状态
journalctl --user -u wxk66-blog -f      # 看日志
systemctl --user restart wxk66-blog     # 重启
```

> 换了正式域名想上 HTTPS？把域名解析到服务器后，在有 root 的前提下用 `certbot` 或直接把 Caddyfile 里的站点地址改成域名（Caddy 会自动签发证书）。纯高位端口方案下，站点地址就是 `http://IP:端口`。

### Cloudflare Pages

1. Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git；
2. 构建配置：
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Build output directory: `dist`
3. 环境变量：同上 `GITHUB_TOKEN`（可选）与 `SITE_URL`（正式域名 `https://wxk666.pp.ua`）；
4. 部署后绑定自定义域名（可选）。

> 仓库根目录的 `functions/` 是 Cloudflare Pages Functions 后端接口
> （`/api/now` 报时、`/api/stars` 实时 Star 统计、`/api/messages` 留言板、`/api/visit` 访问计数），
> 后两者需要给 Pages 项目绑定名为 `DB` 的 D1 数据库，表结构首次请求时自动创建；部署到 Pages 时自动生效；
> 在 GitHub Pages 等纯静态托管上不存在，前端会自动降级，不影响页面。

> `robots.txt` 与 `sitemap` 的域名跟随构建时的 `SITE_URL` 自动生成，无需手动同步。

## 目录结构

```text
├── astro.config.mjs              # Astro 配置（sitemap、Shiki 双主题、Tailwind）
├── scripts/
│   ├── fetch-github-projects.mjs # 构建时拉取 GitHub 数据（带离线回退）
│   └── deploy.mjs                # 一键部署到自建服务器（无 root 用户态方案）
├── public/
│   └── favicon.svg
└── src/
    ├── config/site.ts            # ★ 全站个人信息集中配置
    ├── content.config.ts         # 文章集合 schema
    ├── content/posts/            # Markdown 文章
    ├── data/projects.json        # 构建生成的项目数据（前端唯一数据源）
    ├── scripts/app.ts            # 唯一的客户端脚本（搜索/复制/打字机/筛选）
    ├── styles/global.css         # 设计令牌 + Tailwind + 动效 + 正文排版
    ├── layouts/BaseLayout.astro
    ├── components/               # BaseHead / Header / Footer / Icon /
    │                             # SearchDialog / Danmaku / ProjectCard / PostCard
    └── pages/                    # 首页 / 项目 / 博客 / 文章 / 关于 / 404 /
                                  # rss.xml / search-index.json / robots.txt
```

## 设计约定

- 点缀色只有一个：`#3B82F6`（深色模式下为 `#60A5FA`），定义在 `src/styles/global.css` 的设计令牌里；
- 分隔只靠 1px 细边框与留白，阴影极淡，圆角 8–12px；
- 列表页最大宽 1100px，文章正文最大宽 720px；
- 所有动画 150–250ms `ease-out`，且在 `prefers-reduced-motion` 下全部停用（背景弹幕直接隐藏）；
- 图标为内联 SVG（Feather 风格），不引入图标库依赖。

## License

MIT
