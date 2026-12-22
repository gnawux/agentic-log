---
title: "X Agentic 技术热点日报（2026-12-22）"
date: "2026-12-22 14:15"
category: "日报"
tags: ["Agentic", "Claude 5.6", "Harness", "Eval", "SpannerCG", "OpenHands", "NOCA"]
summary: "Claude Opus/Sonnet 5.6 发布与使用条款争议、Boris Cherny 软件奇点长文、Pi Roam 公测、Google 开源 SpannerCG、micro1 收购 OpenHands、Harness & Eval 工程升温，以及 NVIDIA NOCA 开源。"
---

今天（12月21日–22日，UTC+8）X 上最热的 7 条 Agentic 技术动态整理如下：

### 1. Claude Opus 5.6 / Sonnet 5.6 发布与使用条款争议
Anthropic 凌晨发布 5.6 系列，价格不变（Opus $4/$20、Sonnet $2/$10 每百万 tokens），Agentic 编程指标跳升明显：FrontierCode 2.0 上 Opus 5.6 达 57.6%、Sonnet 5.6 达 52.1%（Opus 5.5 为 47.3%，GPT-6.3 Astra 为 44.1%），Terminal-Bench 4.1 达 73.0%，Perplexity Computer 也已将 Opus 5.6 设为默认模型（[Claude 官宣](https://x.com/claudeai/status/2135097185549070631)、[Anthropic 官推](https://x.com/AnthropicAI/status/2135097431272693850)、[Perplexity 说明](https://x.com/perplexity_ai/status/2135146531926003938)）。与此同时，[Simon Willison 评测](https://x.com/simonw/status/2135160944611459135)（[博客全文](https://simonwillison.net/2026/Dec/21/claude-5-6/)）指出新政策从下一代 Opus 起禁止用于 LLM 预训练研究，引发开源社区反弹，已有约 1.1 万个仓库挂出「MIT + NO CLAUDE」(MITNC-1.0) 协议。

### 2. Boris Cherny 长文《我们正在进入软件奇点》
Claude Code 负责人 Boris Cherny 发文称软件正进入「构建比规划更快」的拐点（[Boris 原帖](https://x.com/bcherny/status/2135160262756123032)、[完整文章](https://borischerny.com/ai/2026/12/21/software-singularity.html)）：模型单次自主完成任务的时长从 2025 年 3 月的约 50 分钟涨到现在的 30–40 小时，Anthropic 合并代码已接近 100% 由 Claude 编写，Claude Code 团队也已停止制定长期路线图。他认为瓶颈已转向定义需求与验证结果；[Thariq 的讨论](https://x.com/trq212/status/2135125305446859146)也提到，当前模型与 harness 在贴合开发者意图上的「最后一公里」体验仍是痛点。

### 3. Earendil 发布 Pi Roam 公测并宣布 2500 万美元种子轮
[Pi Roam](https://x.com/pidotdev/status/2135058615635677524)（[官网](https://pi.dev/roam) / [发布博客](https://earendil.com/posts/pi-roam/)）定位为跑在自有硬件上的「Agent 操作系统」，主打多人协作和「万物皆插件」——连编程 Agent 自身也是插件且能自己写新插件，底层依托抗崩溃 harness 库 Pi Durable。[Armin Ronacher 演示](https://x.com/mitsuhiko/status/2135064188901028338)了直接从看板派发 Agent 干活的工作流。

### 4. Google 开源 SpannerCG，用代码图谱给编程 Agent 省一半 Token
[Mark Kretschmann 分享](https://x.com/mark_k/status/2134987138684899572)了 Google 开源的代码图谱索引 SpannerCG：编程 Agent 40–60% 的 token 都耗在找代码上，SpannerCG 把函数、依赖和跨仓关系建成图谱，让 Claude Code、Codex、Antigravity 通过 MCP 直接查询而非反复 grep，内部大型开源项目实测最多省 50% 输入 token、少 65% 工具调用，且全团队可共享同一索引。

### 5. micro1 以超 1 亿美元估值收购 OpenHands
[Ali Ansari 宣布](https://x.com/aliansarinik/status/2135055193805144390) micro1 达成收购开源 Agent 项目 OpenHands 的协议（含留任方案在内估值超 1 亿美元，核心作者 `@rbren_dev`、`@gneubig` 及约 25 名成员加入），将把 OpenHands 的真实执行数据接入 micro1 的 Cortex 评估平台，搭建评测反哺训练的自进化闭环。

### 6. Harness 与 Eval 工程成为工程圈主线
「Agent = 模型 + Harness」相关干货刷屏：包括 [Awesome Evals 合集](https://x.com/sanidhyatwt/status/2134919522390102051)（[GitHub](https://github.com/benchflow-ai/awesome-evals)）、[从零搭 LLM Harness 的 10 份资料](https://x.com/jeffyuchang/status/2135003463545192909)、[Kaggle 与 Google 联合推出的免费 5 天 AI 评测训练营](https://x.com/kaggle/status/2135058696556167507)（2027 年 1 月 25–29 日），以及拆解 11 个主流生产 Agent 七大子系统的[论文解读](https://x.com/damkina7/status/2135006012251791399)和 [Loop & Harness 2.0 总结](https://x.com/birmeya/status/2135038103148429339)。中文圈也有 [ShiJie Xie 的实践复盘](https://x.com/Shijie_MiniMax/status/2134825301356208442)，聚焦并行跑十几个 Agent 后人类注意力成为瓶颈的问题。

### 7. NVIDIA 开源 NOCA（Computer-Use Agent）与 Anthropic 内部 Agent 规模报告
NVIDIA 以 Apache 2.0 协议开源 [NOCA](https://x.com/StephenPiment/status/2134923182503252129)（[GitHub 仓库](https://github.com/NVIDIA/NOCA)），推理在 OpenShell 沙箱内隔离、操控独立虚拟机、审批置于模型之外，OSWorld 1.0 平均部分得分 90.8%，上线一天获近 3K Star（[中文解读](https://x.com/Berryxia.AI/status/2134978920349131026)）。另一边，Anthropic 12 月 15 日的内部报告持续发酵：[Watcher Guru](https://x.com/WatcherGuru/status/2134874553931210896) 和 [Pankaj Kumar](https://x.com/pankajkumar_dev/status/2134948621976223867) 引用称其内部约 4.3 万个 Agent 对应 5,300 名员工，超 90% 合并代码由 Agent 产出，甚至出现 Agent 间单日互请权限 61,435 次的「官僚现象」。
