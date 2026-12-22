# Agentic 技术志

简体中文技术博客与可检索档案，用于发布 Agentic AI **日报**和**深度汇总**。

文章全部以 Markdown 存放在 `content/posts/`。新增一篇文章，只需提交一个带 YAML frontmatter 的 `.md` 文件，无需改页面代码。

## 本地运行

```bash
npm install
npm run dev
```

浏览器打开 [http://localhost:3000](http://localhost:3000)。

生产构建会把静态站点输出到 `./out`：

```bash
npm run build
```

推送到 `main` 后，GitHub Actions 会把 `./out` 部署到 GitHub Pages，自定义域名为 [https://al.wangxu.me](https://al.wangxu.me)。

## 如何新增一篇文章

1. 在 `content/posts/` 下新建文件，文件名建议使用日期前缀，例如：

   `content/posts/2026-12-23-x-agentic-daily.md`

   文件名去掉 `.md` 后就是文章地址：`/posts/2026-12-23-x-agentic-daily`。

2. 在文件开头写入 YAML frontmatter，然后写正文：

```md
---
title: "文章标题"
date: "2026-12-23"
category: "日报"
tags: ["Agentic", "Harness", "Eval"]
summary: "一两句话概括本文，会出现在首页卡片和搜索结果中。"
---

这里开始写正文。支持 GitHub Flavored Markdown：标题、列表、表格、代码块、引用和链接。
```

3. 字段说明：

   | 字段 | 必填 | 说明 |
   | --- | --- | --- |
   | `title` | 是 | 文章标题 |
   | `date` | 是 | `YYYY-MM-DD`，或同一天发多篇时写 `YYYY-MM-DD HH:mm`（UTC+8）。也支持 ISO 时间戳。首页按时间倒序，最新文章在最上方 |
   | `category` | 是 | 使用 `日报` 或 `深度汇总`，对应首页分类页签 |
   | `tags` | 是 | 字符串数组，首页可点击筛选 |
   | `summary` | 是 | 摘要，参与首页即时搜索 |

同一天发布多篇文章时，请在 `date` 里写上时间，例如 `date: "2026-12-23 09:30"`（UTC+8）。时间越晚，首页越靠前。若两篇文章的 `date` 完全相同，构建时会用该文件最近一次 git 提交时间打破平局；浅克隆拿不到 git 历史时，再按文件名稳定排序。

4. 提交该 Markdown 文件。站点会在下次构建时自动收录新文章，并把它加入标题、摘要、标签和全文搜索。

## 现有文章

- `content/posts/2026-12-22-akrites-sirt-research.md`：深度汇总
- `content/posts/2026-12-22-eval-harness-engineering-guide.md`：深度汇总
- `content/posts/2026-12-22-x-agentic-daily.md`：日报

## 功能

- 首页即时搜索标题、摘要、标签和全文
- 分类页签：全部 / 日报 / 深度汇总
- 可点击标签筛选
- 浅色 / 深色主题切换
- 文章页支持表格、代码块、引用和列表
- 外链在新标签页打开
- 桌面端粘性目录，移动端表格可横向滚动
