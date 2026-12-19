// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// 站点最终地址：部署时用 SITE_URL 环境变量覆盖。
// 该地址用于生成 sitemap、canonical、Open Graph 与 RSS 链接。
const site = process.env.SITE_URL || 'https://wxk66.vercel.app';

export default defineConfig({
  site,
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    shikiConfig: {
      // 双主题：Shiki 输出 CSS 变量（--shiki-light / --shiki-dark），
      // 由 global.css 按 html.dark 取对应值，代码块自动跟随明暗模式。
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false,
    },
  },
});
