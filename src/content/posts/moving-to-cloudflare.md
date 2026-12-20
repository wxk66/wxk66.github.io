---
title: 把博客和域名一起搬到 Cloudflare
description: 从 GitHub Pages 迁到 Cloudflare Pages，域名 DNS 也迁进自己的账户；顺便搞清楚 Pages 到底能不能有后端——能，而且已经给博客加了第一个接口。
date: 2026-12-20
tags: [博客, Cloudflare, 部署]
---

## 为什么搬

博客原来跑在 GitHub Pages 上，域名 wxk666.pp.ua 的 DNS 在注册商那边的后台里改。能用，但有几个别扭的地方：改一条 DNS 记录要进注册商后台，域名邮箱、子域名、跳转规则这些都施展不开，博客也只是纯静态文件。

注册了 Cloudflare 免费账户之后，决定把两件事一起办了：**博客迁到 Cloudflare Pages，域名 DNS 迁进自己的 Cloudflare 账户**。全程不绑卡，免费计划够用。

## 迁移顺序（不让网站断线）

顺序很重要，拆错了就会有空窗期：

1. 先在 Cloudflare 里添加域名，核对复制过来的 DNS 记录和原来一模一样；
2. 把博客仓库接到 Pages，先在 `wxk66-blog.pages.dev` 上部署验证好；
3. 最后才去注册商后台把 NS 改成 Cloudflare 分配的那一对；
4. 等 NS 传播、zone 激活后，再把自定义域名绑到 Pages 上。

传播期间新旧两套 DNS 指向的都是同一个博客，所以访客无感。唯一的坑是博客仓库是 Astro 源码，Pages 构建配置要选 Astro 预设、`npm run build`、输出 `dist`，选错了部署出来就是 404。

## Pages 必须静态吗？能有后端吗？

这是我搬之前最关心的问题。答案是：**页面是静态的，但可以有后端。**

Cloudflare Pages 支持 Pages Functions：在仓库根目录放一个 `functions/` 文件夹，里面的文件就会变成跑在 Cloudflare 边缘节点上的接口，写法和 Workers 一样。比如本站现在就有两个：

- `GET /api/now` —— 服务器报时，首页「后端小实验」卡片问的就是它；
- `GET /api/stars` —— 实时统计我全部仓库的 Star 总数，缓存一小时，首页战绩条用它刷新数字，不用重新部署。

再往后还能接 D1（数据库）、KV（键值存储）、R2（对象存储），做留言板、访问计数、短链接都行。免费额度对个人博客绰绰有余。唯一的取舍是：这些接口只在 Cloudflare 上活，GitHub Pages 那份备份打开时会自动降级成纯静态，不会报错。

## 顺便更新了什么

- 首页加了战绩条：21 颗 Star、10 个开源项目，点 Star 数字有彩蛋；
- 精选项目换成收获了 Star 的六个代表作，private-diary 以 12 颗 Star 排第一；
- 项目卡片多了 Fork 数、最近更新时间和话题标签；
- 删掉了占位的假邮箱，域名邮箱开通后再填真的。

写完这篇没多久，留言板和访问计数就用 D1 做出来了，在导航栏的「留言」里。下一步想给域名开个 `hello@` 邮箱转发。慢慢来，比较快。
