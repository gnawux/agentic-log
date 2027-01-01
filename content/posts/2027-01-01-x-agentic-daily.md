---
title: "X Agentic 技术热点日报（2027-01-01）"
date: "2027-01-01 08:30"
category: "日报"
tags: ["Agentic", "Grok 5", "Harness", "开源模型", "Agent 验证", "Agent 安全", "沙箱"]
summary: "Grok 5 发布并在智能体类评测大幅提升，HarnessTax 揭示同模型不同 harness 成本差可达 5.1 倍，另有开源 agentic 编码模型、编码智能体验证与安全、deepagents 架构和沙箱快照/克隆等要点。"
---

> 时间均为新加坡时间（UTC+8），统计窗口约为 2026-12-31 08:15 至 2027-01-01 08:15。跨年假期期间整体讨论量偏低，以下按学习价值排序。

## 1. Grok 5 发布：智能体类能力是主要增量

- 来源：[@ArtificialAnlys](https://x.com/ArtificialAnlys/status/2138740972381184323)，2027-01-01 04:55
- Artificial Analysis 给出的独立评测：Grok 5 在 Intelligence Index 上得分 60，与 Gemini 4 Neon (xhigh) 持平，仅落后于 Anthropic 和 OpenAI 的模型；比 Grok 4.7 高 25 分。
- 关键数据：
  - **AA-Briefcase**（他们的「智能体知识工作」基准）：Grok 5 (max) 以 1822 Elo 排名第一，略高于 Claude Sonnet 5.5 (max)。
  - **终端操作提升最大**：Terminal-Bench 4.1 从 Grok 4.7 (xhigh) 的 25% 升到 68%，Terminal-Bench-Science 从 13% 升到 79%。
  - **单位成本智能**：high 与 max 档都得 60 分，但 high 每任务成本 $2.98，而 Grok 4.7 要 $6.97，低 57%。
  - AA-Omniscience 幻觉率 6%；上下文 500K tokens；标准定价 $2 输入 / $0.20 缓存 / $6 输出（每百万 tokens）。
- 学习点：评测机构越来越多地单独衡量「智能体知识工作」和「终端操作」，而不只是问答准确率；同时看 **cost per task**（每任务成本），这和下一条的 Harness Tax 是同一个思路。

## 2. Harness Tax：同一模型换一个 harness，成功率几乎不变，成本差到 5.1 倍

- 来源：[@EmilIsanov](https://x.com/EmilIsanov/status/2138698093365174530)（2027-01-01 02:05）、[@LucasBennebmbi](https://x.com/LucasBennebmbi/status/2138671495044018457)（2027-01-01 00:19）、[@miao_jp_](https://x.com/miao_jp_/status/2138502622395130207)（2026-12-31 13:08）
- **HarnessTax（2026 年 12 月）**：把 8 个模型分别放进 Claude Code、Codex 和 Pi，跑 4 个编码和终端基准：
  - 72 组对比中有 36 组成功率相差不到 5%，但成本最多差 5.1 倍（中位数 1.33 倍）。
  - 只有 4 个工具的 Pi 在每个基准上都落在成本-成功率的帕累托前沿。
  - 额外成本主要来自**每次调用都重发的上下文**：system prompt、工具定义（包括模型从来不调的工具）和累积的对话。
  - 在 Codex 里开启 subagents，Terminal-Bench 2.0 上成本翻三倍，成功率没有提升。
- **另一位日本开发者的实测**（同一模型 deepseek-v4.1-flash，6 个 CLI 编码智能体）：只让它回复「OK」，OpenCode 用了 4,482 个输入 tokens，Claude Code 用了 21,465 个（约 4.79 倍）。在 3 个真实 Node.js 任务上，Claude Code 的 tokens 是 2.78 倍，但靠 81.2% 的 prompt cache 命中率，成本只有 1.99 倍；缓存命中为 0 时升到 3.64 倍。OpenCode 在简单重构上更好，Claude Code 在异步竞态 bug 上快 18%。
- 学习点：harness 的固定开销 ≈ system prompt + 工具 schema + 历史上下文 × 调用次数。优化方向是**精简工具集、按需加载工具和技能、保持前缀稳定以命中 prompt cache**，并且用「**每个成功任务的成本**」而不是单纯成功率来评估一套智能体配置。

## 3. 开源 agentic 编码模型：非 NVIDIA 训练的 MoE，以及 Mamba 混合架构

- **China Telecom Xing4.1-Flash**：[@toankhontech](https://x.com/toankhontech/status/2138640051609444445)（2026-12-31 22:14）、[@hanoverr56](https://x.com/hanoverr56/status/2138578182160670898)（2026-12-31 18:09）
  - 据帖子转述的 model card：285B 总参数、每 token 激活 17B（MoE，约 6% 参数参与计算），原生 1M 上下文，Apache 2.0，12 月 30 日发布到 Hugging Face。
  - 在 8,192 颗华为 Ascend 910C 上用 MindSpore 训练，架构按 910C 的特点设计；面向 agentic coding 和长时任务，称可以配合 Codex、OpenCode、Claude Code 风格的 harness。
  - model card 中 Terminal-Bench-Science 0.1：Xing4.1-Flash 32，DeepSeek-V4.1-Flash-1017 13.8，GLM-5.3 9.5。
- **NVIDIA 一款开源编码模型**（帖子没有写出模型名）：[@Suyash1277768](https://x.com/Suyash1277768/status/2138465817247244597)（2026-12-31 10:42）
  - 30B 总参数、3B 激活；52 层里只有 6 层是 attention，其余是 Mamba + MoE；32 个 query head 共享 2 个 KV head（GQA）。
  - 因为只有 6 层保留 KV cache，长上下文服务成本低，配置允许 1M tokens。Terminal-Bench 4.1 得分 18.5（Qwen4 35B 为 21.2），NL2Repo 55.6（对方 51.7）。
- **Ling 3.3 Flash 的 18 小时长任务**：[@sudoingX](https://x.com/sudoingX/status/2138641064269684757)（2026-12-31 22:18）用 Hermes Agent 给它一个 prompt 文件，跑了 18 小时 41 分，生成 7,740 行代码的曼谷嘟嘟车游戏，过程中自己写测试、找 bug。代价是需要 4 台 DGX Spark（512GB 统一内存），Q4 权重就有 337GB。
- 学习点：开源编码模型的竞争点正在从「单题分数」转向**长上下文的推理成本**（混合 SSM/attention、GQA）和**长时自主运行的稳定性**。

## 4. 「自报完成」不等于验收通过：给编码智能体加验证层

- **Tally**：[@clampdown19](https://x.com/clampdown19/status/2138770975948722300)（2027-01-01 06:55）。它对比智能体最后的报告和录下来的会话，检查它说跑过的测试是否真的跑过，并列出不一致，支持 Claude Code、Codex 等。
- **AnyProof**：[@theyoucheng](https://x.com/theyoucheng/status/2138634415236420030)（2026-12-31 21:52）。智能体先把代码意图写成 contract，AnyProof 再自动证明。结果分四级：✅ 对 contract 允许的全部输入成立、🟩 在限定范围内成立的 bounded proof、🧪 已测输入没有失败、❌ 给出反例。支持 Codex、Claude Code，覆盖 33 种语言，接入 91 个验证和测试工具，开源；演示里发现了 LiteLLM 的一个真实 bug 并证明了修复。
- **数据视角**：[@cnaghost1916](https://x.com/cnaghost1916/status/2138496992741609638)（2026-12-31 12:46）引用 UC Berkeley 的 MAST 研究（NeurIPS 2025）：7 个开源多智能体框架、1600 多条轨迹，失败率 41%–86.7%，其中任务验证失效占 23.5%。作者给出的原则是：调度、执行、独立验收分开；最小权限；留下确定性证据。
- 学习点：智能体工程的下一层是**可核验性**。常见做法有三种：会话审计（核对说的和做的）、形式化或 bounded 证明、硬规则门禁。用模型去审模型效果有限。

## 5. 编码智能体成为凭据和供应链攻击目标

- **RPG Stealer**：[@earnest_penfold](https://x.com/earnest_penfold/status/2138579858825388515)（2026-12-31 18:15），原始报告见 [Jamf Threat Labs](https://www.jamf.com/blog/rpg-stealer-signed-macos-stealer/)（12 月 29 日）。
  - 伪装成「Chrome 需要安全更新」的页面，诱导用户在 Terminal 粘贴命令。文件用 curl 下载，不带 quarantine 标记，所以 Gatekeeper 不会检查 loader。loader 有 Apple Developer ID 签名，但没有 notarize。
  - 会窃取浏览器数据、钱包、钥匙串，以及 **Claude Code、Codex、Gemini、Cursor、GitHub Copilot 的登录凭据**；还带 HVNC 隐藏远程桌面和 shell，只结束进程不能清除感染。
- **Slopsquatting**：[@PyRo1121](https://x.com/PyRo1121/status/2138767626730168552)（2027-01-01 06:41）指出，编码智能体会自主执行 npm/pip/cargo 安装，因此容易装到模型「幻觉」出来的包名，或 CVE 公布前几小时才上传的恶意包（帖子同时在推广自家扫描服务 OMG Security）。
- 学习点：智能体的 token 和会话凭据已经是高价值资产。防护思路是**凭据不落在智能体能读到的地方**（由代理或 broker 注入）、依赖安装走白名单或实时扫描，以及在隔离环境中运行。

## 6. deepagents 0.7.58：长任务 harness 的典型结构

- 来源：[@ll685998568638](https://x.com/ll685998568638/status/2138751527456301368)（2027-01-01 05:37），仓库 [langchain-ai/deepagents](https://github.com/langchain-ai/deepagents)（MIT，12 月 27 日发布 0.7.58）
- 设计要点：
  - 每个子智能体有**独立的上下文窗口**；工具输出太长就**写到文件里**，不塞进上下文；长对话自动压缩成摘要。
  - 文件系统后端可以是本地目录、沙箱或远程存储；命令在用户选择的沙箱中执行；跨会话记忆可插拔。
  - 工具调用前可以让人批准、编辑或拒绝；技能按需加载；可以接任何 MCP 服务器。底层 LangGraph 负责流式输出、持久化和 checkpoint，LangSmith 负责追踪和评测。附带终端编码智能体 Deep Agents Code。
  - 安全文档的立场：模型能做什么由给它的工具决定，边界要放在**工具和沙箱层**。
- 相关：Qwen Code 0.35.0（12 月 30 日）增加了 Swarm 面板，可以集中查看多个会话，还有「Send now」，能在运行中插入排队消息（[@FKinght38657](https://x.com/FKinght38657/status/2138604122706501799)，2026-12-31 19:52）。
- 学习点：这套结构（子上下文隔离、输出落盘、上下文压缩、按需加载技能）正是第 2 条里降低 Harness Tax 的工程手段。

## 7. 沙箱基础设施：快照、克隆与在线扩缩容

- **腾讯云 Cube Sandbox 1.0 预告**：[@turingcat](https://x.com/turingcat/status/2138637074593124831)（2026-12-31 22:03）
  - 冷启动 60ms，快照 180ms。重点是**工作区持久化**：闲置时先暂停，状态同步后可以在另一个节点恢复；快照不用关机，还能并行克隆出多个分支同时尝试。
  - 注意：这是 GA 预告，还没有正式发布。
- **gVisor 在线调整 CPU**：[@shayonj](https://x.com/shayonj/status/2138742151424963041)（2027-01-01 05:00）提到，gVisor 很快可以给运行中的沙箱调整 vCPU 数量：先预热 1 vCPU 的空沙箱，在某个步骤开始前扩到 8 个，兼顾冷启动速度和 bin-packing。
- 学习点：智能体沙箱的关键能力正从「启动快」扩展到 **snapshot/restore/fork 和弹性资源**，这样可以并行试错、回滚，并提高集群利用率。
