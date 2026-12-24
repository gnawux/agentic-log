---
title: "X Agentic 技术热点日报（2026-12-24）"
date: "2026-12-24 08:22"
category: "日报"
tags:
  - "Agentic"
  - "Claude Code"
  - "OpenAI Agents API"
  - "GLM-5.4"
  - "Lean"
  - "vLLM"
summary: "过去 24 小时 X 平台 Agentic 工程热点聚焦 Claude Code 创始人云端化与去脚手架工作流、OpenAI Agents API 开放三大内部工程 Agent、智谱开源 Loop Transformer 模型 GLM-5.4、Anthropic 四角色 Lean 形式化验证体系、Cloudflare × vLLM 的 TEPD 四阶段分离推理架构，以及企业级多 Agent 编排范式分歧。"
---

过去 24 小时（2026-12-23 08:18 至 2026-12-24 08:18，UTC+8），X 平台上的 Agentic AI 工程讨论集中在**云端异步编码代理工作流演进**、**实验室内部工程 Agent 的 API 化开放**、**新型循环 Transformer 开源权重**、**形式化数学验证的多角色隔离防错架构**与**多模态推理基础设施优化**六大方向。

### 1. Claude Code 创始人 Boris Cherny 公开 2026 年末工作流：全面云端化、Projects + Auto Mode 与去脚手架化
**作者**：Boris Cherny (`@bcherny`) · **时间**：2026-12-24 03:36 (UTC+8)

Claude Code 创始人 Boris Cherny 发布 12 条长串（发布不足 5 小时获超 3.17 万赞、6.23 万收藏），系统对比了一年前后使用 Claude Code 的工程范式变化：
- **95% Projects + 5% Slack Tag，全面迁移至云端**：不再在本地维护多个终端标签页和 git worktrees（避免并发 `tsc` 拖垮笔记本和频繁切换上下文），改由云端 Projects 承接大粒度任务、由模型自动编排 subagents，仅在需要人工介入时冒泡提醒。
- **Auto Mode 接管权限审批**：通过第二个 Claude 实时评估工具调用安全性，配合 `/permissions` 持续校准，实现数小时乃至数天无人值守运行。
- **端到端验证（`verify` skill）与 Routines 定时维护**：强调「给模型端到端自检手段」仍是过去一年最核心的经验——在 `.claude/skills/` 下配置嵌套 `verify` 技能（接入 iOS 模拟器、Chrome 扩展或 Docker），再搭配定时 Routines 自动化清理死代码、Fuzzing、修复 flaky tests、压缩 CI 耗时与包体积。
- **去脚手架化与仓库级原则文档**：在互动回复中建议开发者先删掉旧的 `CLAUDE.md` 与多余脚手架、关闭图谱 MCP，先看最新模型的原生表现再按需补回；同时推荐在代码库中维护 `docs/PRODUCT.md`、`docs/DESIGN.md` 与 `docs/SECURITY.md`（尤其是威胁模型，避免模型因过度保守做出错误决策），并透露 Anthropic 内部大部分 PR 审查、stewarding（修测试/修构建/处理 review 意见）与批准已由 Claude 自动完成。
- 原帖：[Boris Cherny 工作流长串主帖](https://x.com/bcherny/status/2135821781680509089)、[关于删减旧 CLAUDE.md 与脚手架的回复](https://x.com/bcherny/status/2135852965693190250)

### 2. OpenAI Developers 将内部工程 Agent 开放至 Agents API Beta：内置 CI 诊断、代码审查与安全审计
**作者**：OpenAI Developers (`@OpenAIDevs`) · **时间**：2026-12-24 03:46 (UTC+8)

OpenAI 宣布将其内部工程师用于 PR 审查与排查 flaky tests 的经验产品化，在 **Agents API Beta** 中上线三个可定制的预置 Agent（Prebuilt Agents）：**CI diagnosis（CI 诊断）**、**code review（代码审查）**与 **security review（安全审查）**。以官方文档披露的 CI diagnosis agent 为例，它复用 OpenAI 内部提示词、skills 与配置，无需沙盒即可通过 `beta.agents.vaults` 中托管的只读 GitHub 凭证拉取失败或超时的 GitHub Actions 日志，定位首个关键报错、对照历史运行判断是否为已知波动，并支持在单次会话中覆写配置以调度 subagents 并行排查构建与测试失败。
- 原帖：[OpenAI Developers 官宣与演示视频](https://x.com/OpenAIDevs/status/2135824420178682339)
- 文档：[CI diagnosis agent | OpenAI API](https://developers.openai.com/api/docs/guides/agents-api/prebuilt-agents/ci-diagnosis)

### 3. 智谱 Z.ai 开源 GLM-5.4 权重：首个开源 Large Looped Model，vLLM 与 SGLang 实现 Day-0 支持
**作者**：Zixuan Li (`@ZixuanLi_`)、vLLM (`@vllm_project`) · **时间**：2026-12-23 22:10–22:13 (UTC+8)

智谱 GLM 负责人 Zixuan Li 宣布 **GLM-5.4** 正式开源，官方权重已上线 Hugging Face（`zai-org/GLM-5.4`）。作为首个开源的 **Large Looped Model（Loop Transformer）**，vLLM 官方同步披露了其核心推理结构并宣布 Day-0 支持：GLM-5.4 对中间 28 层进行循环计算（并在第 1 个循环周期结合 top-k 复用与滑动窗口注意力 SWA），在相同权重规模下获得更深的有效计算深度同时保持循环开销可控。目前 vLLM 已支持在 NVIDIA、AMD 与华为昇腾（Ascend）上运行 GLM-5.4，SGLang 与 Transformers 也同步落地了 Day-0 适配。
- 原帖：[Zixuan Li 开源官宣](https://x.com/ZixuanLi_/status/2135739729090117838)、[vLLM Day-0 支持说明](https://x.com/vllm_project/status/2135740619331125483)
- 仓库：[Hugging Face — zai-org/GLM-5.4](https://huggingface.co/zai-org/GLM-5.4)

### 4. Anthropic 联合数学家 David Jordan 公开 Lean 形式化工程套件：四角色 Agent 隔离校验防止「偷改命题」
**作者**：Anthropic (`@AnthropicAI`) · **时间**：2026-12-24 05:17 (UTC+8)

Anthropic 发布客座工程长文《Tools for building a golden library for all of mathematics》，介绍量子拓扑学家 David Jordan 与 Anthropic 工程师合作将量子拓扑核心领域（含配边猜想与几何朗兰兹相关证明）大规模形式化至 Lean 的方法论。对 Agent 工程极具启发的是其由轻量 Python 脚本与 Markdown 角色文件组成的**四工具隔离架构**：
- **Cataloger（编目器）**：从数学文献中抽取条款、符号约定、非退化正例与测试命题（含对撰写者不可见的 **held-back tests**），且永不读取 Author 写出的 Lean 定义；
- **Author（撰写器）**：逐条转写定义与定理并编写证明；一旦进入证明阶段即**锁定定理陈述与关联定义**，彻底杜绝模型为通过编译器而悄悄弱化条件或篡改命题；
- **Referee（审稿器）**：同时做语义回读与机械测试把关，并主动**植入错误（planted errors）**来反测测试集质量，仅向 Author 返回单词级裁决；
- **Auditor（审计器）**：扫描成品模块中的 junk values、kernel escape hatches、宇宙层级错配、欠定规范等 Lean 隐蔽缺陷，并向对应角色派发修复单。
- 原帖：[Anthropic 官推](https://x.com/AnthropicAI/status/2135847190467641383)
- 文章：[Tools for building a golden library for all of mathematics](https://www.anthropic.com/research/tools-for-a-golden-library)

### 5. Cloudflare Workers AI × vLLM 推出 TEPD 四阶段分离推理架构：p95 首字延迟直降 51.9%
**作者**：vLLM (`@vllm_project`)、Michelle Chen (`@michellechen`) · **时间**：2026-12-24 04:35–05:00 (UTC+8)

随着多模态长上下文 Agent 请求成为常态，传统的 Prefill-Decode（PD）分离架构仍面临 CPU 分词争抢以及视觉编码器挤占 GPU KV Cache 显存（甚至 OOM）的瓶颈。Cloudflare Workers AI 团队在 vLLM 之上构建了 **TEPD（Tokenize-Encode-Prefill-Decode）四阶段分离架构**：将分词服务完全卸载至独立弹性伸缩的纯 CPU 节点，视觉编码器拆分为独立池（仅需 4 个单卡副本即可支撑全量生产流量），并实现无需 session affinity hint 的 **KV Cache 感知路由**，在命中缓存时直接跳过重复的图像预处理与视觉编码。在 `DeepSeek-V4.1-Flash-1214` 生产部署中，TEPD 将 **p95 TTFT 降低 51.9%**，同时将 **prompt 吞吐提升 24.2%**。
- 原帖：[vLLM 官推](https://x.com/vllm_project/status/2135842894741451023)、[Michelle Chen 要点拆解](https://x.com/michellechen/status/2135836649556681213)
- 博客：[Beyond prefill-decode: scaling open-weight multimodal LLMs with TEPD disaggregation](https://blog.cloudflare.com/tepd-disaggregation/)

### 6. 企业级多 Agent 编排范式分歧：LangChain 收敛为「少而全」AI Teammate，Factory 公布「人均 200 Agent」的 Workstreams 数据
**作者**：Harrison Chase (`@hwchase17`)、Eno Reyes (`@EnoReyes`)、dex (`@dexhorthy`) · **时间**：2026-12-24 01:05–02:38 (UTC+8)

过去 24 小时社区围绕「企业内部究竟该部署大量小 Bot 还是少数强统筹 Agent / Workstreams」展开热烈对比：
- **LangChain 收敛路线**：CEO Harrison Chase 透露，LangChain 内部已从大量零散小 Bot 收敛为约 3 个大型综合 Agent，并在 **LangSmith Managed Agents** 上线了内部使用频率最高的 **AI Teammate** 可部署模板（集成工作工具、支持 Slack 多人协作与用户级作用域记忆）；其引用的 Nicholas Charriere (`@nichochar`) 也判断「多 Bot 只是过渡阶段，终局是一个主 Agent + Projects」。
- **Factory 高密度 Workstreams 路线**：Factory 联合创始人 Eno Reyes 公布其公司级 Agent Harness 过去 30 天的生产运行数据——累计运行 **1,865 个结果导向（outcome-based）workstreams、58,761 个 Agent、528,549 条 Agent 间消息，折合人均约 200 个 Agent**，覆盖研发、产品、GTM 与基础设施，展现了后台多 Agent 编排的另一种规模化形态。
- 原帖：[Harrison Chase — AI Teammate 模板发布](https://x.com/hwchase17/status/2135799681909457259)、[Harrison Chase — 内部收敛为 ~3 个大型 Agent](https://x.com/hwchase17/status/2135800887230726202)、[Eno Reyes — Factory 30 天运行数据](https://x.com/EnoReyes/status/2135783775871349133)
- 模板：[LangSmith Managed Agents](https://smith.langchain.com/try/agents)
