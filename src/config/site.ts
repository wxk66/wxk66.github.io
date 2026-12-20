/**
 * 全站唯一的个人信息配置文件。
 * 改这里就能换掉整个站点的身份、导航、弹幕、技能与时间线。
 */

export const SITE = {
  /** 站点标识（导航栏 logo、页脚署名） */
  name: 'wxk66',
  /** 未指定页面标题时的默认标题 */
  title: 'wxk66 · 在写代码，也在成长',
  /** 默认站点描述（SEO / Open Graph） */
  description:
    '初中生，AI / 编程 / 科技爱好者。记录我的开源项目、技术笔记与成长过程。',
  /** 站点语言 */
  locale: 'zh-CN',
  /** 社交与联系方式 */
  github: 'https://github.com/wxk66',
  /** 邮箱：留空则不展示（域名邮箱转发开通后再填，如 hello@wxk666.pp.ua） */
  email: '',
  /** 首页 Hero 主标题 */
  heroTitle: '初中生，AI / 编程 / 科技爱好者。',
  /**
   * 彩蛋「本地草稿箱」的解锁口令：连点左上角 logo 5 次后输入。
   * 注意：口令在前端代码里可见，只是入口门槛而非安全机制；
   * 草稿只保存在访问者自己的浏览器里，他人解锁也只影响自己的浏览器。
   */
  editPasscode: '130220',
  /** 首页精选项目（按 GitHub 仓库名匹配，展示 6 个：优先收获了 Star 的代表作） */
  featuredProjects: [
    'private-diary',
    'clash-node-filter',
    'BigCursor',
    'jingse-koutu',
    'lan-enhancer',
    'mc-lan-scanner',
  ],
} as const;

export const NAV = [
  { href: '/', label: '首页' },
  { href: '/projects/', label: '项目' },
  { href: '/blog/', label: '博客' },
  { href: '/games/', label: '游戏' },
  { href: '/guestbook/', label: '留言' },
  { href: '/about/', label: '关于' },
] as const;

/** Hero 打字机轮播的短句 */
export const TYPEWRITER_PHRASES = [
  '在写代码，也在成长。',
  '把想法做成能用的东西。',
  '用开源记录学习轨迹。',
] as const;

/** 首页背景飘过的励志「弹幕」（纯 CSS 动画，构建时生成，无运行时 JS） */
export const DANMAKU_PHRASES = [
  '加油',
  'nb',
  '坚持写下去',
  '今天也要写代码',
  'keep coding',
  '少年，未来可期',
  '纸上得来终觉浅',
  '慢慢来，比较快',
  '从小事做起',
  '相信积累的力量',
] as const;

/** 「关于」页技能标签云：数字越大字号越大（只分三档，不做进度条） */
export const SKILLS: { name: string; level: 1 | 2 | 3 }[] = [
  { name: 'Python', level: 3 },
  { name: 'HTML / CSS / JS', level: 3 },
  { name: 'Git', level: 3 },
  { name: 'Go', level: 2 },
  { name: 'Java', level: 2 },
  { name: 'TypeScript', level: 2 },
  { name: 'Rust', level: 1 },
  { name: 'Dart / Flutter', level: 1 },
  { name: 'Astro', level: 2 },
  { name: 'C#', level: 2 },
  { name: 'Cloudflare', level: 2 },
  { name: 'PWA', level: 2 },
  { name: 'Linux', level: 2 },
  { name: 'SQL', level: 1 },
];

/** 「关于」页时间线：学习历程（内容为占位示例，请按真实经历修改） */
export const TIMELINE: { year: string; title: string; text: string }[] = [
  {
    year: '2022',
    title: '第一次让电脑听我的话',
    text: '从 Scratch 到 Python，写下第一行 print。第一次觉得「指令真的会被执行」很神奇。',
  },
  {
    year: '2023',
    title: '开始做网页',
    text: '自学 HTML / CSS / JS，给同学做了几个小工具页面，顺便学会了什么叫「浏览器兼容性」。',
  },
  {
    year: '2024',
    title: '第一个像样的项目',
    text: '写了 mc-lan-scanner 和 lan-enhancer，学会了抓包、多线程，也第一次收到陌生人的 issue。',
  },
  {
    year: '2025',
    title: '把东西做完、发布出去',
    text: 'private-diary 上架 APK 和 PWA；用 Go 和 Rust 各写了一个小工具，体会到了不同语言的脾气。',
  },
  {
    year: '2026',
    title: '把博客搬上 Cloudflare',
    text: '开源项目累计收获 21 颗 Star，private-diary 占了 12 颗。博客和域名 wxk666.pp.ua 一起迁到 Cloudflare Pages，还给它加了第一个后端接口。',
  },
];
