---
title: "X Agentic 技术热点日报（2026-12-28）"
date: "2026-12-28 08:23"
category: "日报"
tags: ["Agentic", "Harness", "多智能体", "Agent Skills", "上下文工程", "Agent 沙箱"]
summary: "Shift left 把 Agent 犯过的错变成自动检查，LayerFS 用逐次写入的共享历史替代 worktree，本周论文揭示 harness 与模型协同设计、Skills 变 RL 环境与在线上下文蒸馏等新思路。"
---

> 时间窗口：2026-12-27 08:20 至 2026-12-28 08:20（UTC+8）。周末讨论量较小，以下按学习价值排序。

## 1. Shift left：把每一次“人工抓到的 Agent 错误”变成一道自动检查

- 来源：[@addyosmani](https://x.com/addyosmani/status/2137071457217786299)（12-27 14:21）
- 核心思想：当你在 review 中发现 Agent 漏了什么（例：新增 endpoint 却忘了权限检查），不要只让它修这一次，而要让它把检查“左移”到最早能发现问题的环节。比如写一个测试：任何缺少权限检查的 endpoint 都会失败，并放进 CI。下次 Agent 自己跑测试就会发现并修好，根本到不了 review。
- 层级：类型系统 / lint 规则 > 测试 > CLAUDE.md。原话是 “A line in CLAUDE.md is a request. A failing build is a check.” 对复杂并发，甚至可以先让 Agent 用 TLA+ 验证设计。
- CLAUDE.md 只写检查做不到的东西（项目背景、主观取舍），一条规则被检查覆盖后就删掉。
- 可直接用的 prompt：“Fix this and shift left. What could have caught this before I did? Add that, and show me that it fails without your fix.” 最后半句很关键：**没亲眼看到它失败过的检查，不算检查。**
- 学习要点：这和 harness engineering 的趋势一致，可靠性来自可执行的反馈回路，而不是越写越长的提示词。

## 2. LayerFS：Agent Swarm 不该靠 worktree + 发消息，而该“问文件系统”

- 来源：[@yifanxu_ephai](https://x.com/yifanxu_ephai/status/2137105307126092045)（12-27 16:36），长文 [Worktree 不是 Agent Swarm 的未来](https://x.com/i/article/2137087533595111424)；代码 [Ephemeral-AI-Lab/layerfs](https://github.com/Ephemeral-AI-Lab/layerfs)（MIT）
- 问题：今天的多 Agent 产品大多是“看板领卡 → 各开 worktree → 各交 PR → 最后合并”。Agent 看不到彼此刚做的改动（A 把 `parse` 从字符串改成字节，B 在另一个 worktree 里还按旧接口写）；依赖不共享（498.5 MB 的 node_modules，十个 Agent 就是近 5 GB）；PR 越切越细，两两冲突的组合越多（6 个 PR 有 15 对，24 个有 276 对）。
- 设计：“工作区是临时的，历史是共享的”。
  - **每次写入就是一个 commit**，带作者。粒度细到工具调用，所以多个 Agent 能在同一分支上交错推进（single-branch multi-agent）：改不同位置自动合并，改同一行时后提交者当场被拒。
  - **线上共享历史**：单机用 SQLite，多机用共享 PostgreSQL，没有 push 这一步。四台云主机实测跨机可见中位数约 0.8 秒。
  - **分叉只多一行元数据**（内容不可变 + 小指针），试到第 100 层成本不变，适合“从第 36 步换个思路重试”。
  - **依赖和构建产物也进历史**，内容去重：十个项目的 node_modules 从 4.98 GB 降到 166 MB。新 Agent 热启动，只在需要编译或测试时才在沙箱里挂载工作区。
- 下一步是 **Context Awareness Layer**：Agent 可以 query（谁改了 `parse`？）并接收 notify（你依赖的接口变了），以此替代 N 个 Agent 互相汇报。作者举例，11 个 Agent 协作时，统筹 Agent 就把一项已完成的功能重复派了出去。
- 呼应：[@ChaelChaelAGI](https://x.com/ChaelChaelAGI/status/2137123969199120490)（12-27 17:50）做了一个 Proactive Context Engineering 小实验，让 harness 沿上下文依赖自动传播变化，替代 A2A 消息。十轮连续更正中，DeepSeek V4.1、MiniMax M4、GLM 5.3 的平均总费用分别降低 12%、58%、57%（作者自述实验较粗糙）。

## 3. 本周论文：harness 与模型要一起设计

- 来源：[@dair_ai](https://x.com/dair_ai/status/2137223149779370009)（12-28 00:24），[Top AI Papers of the Week（12/21–27）](https://x.com/i/article/2137221860496674816)
- **INTELLECT-4（Prime Intellect）**：284B MoE，基于 DeepSeek-V4-Flash-Base，经 SFT 和 1,130 步异步 RL（456 张 B200，9.5 天）训练，权重与 prime-rl、verifiers、prime-agent 一并开源。它在自家 harness prime-agent 中以“递归语言模型”方式训练：在持久化 Python kernel 里写代码、从代码里调工具、自己压缩上下文、把子任务派给子 Agent。在 Terminal-Bench 子集上权重固定只换 harness：prime-agent 得分 71.6%，每回合 $0.067；Claude Code 得分 66.7%，每回合 $0.192。**模型和 harness 协同训练，在通过率和成本上都有回报。**
- **Rubric-Guided Harness Evolution（RHE）**：模型不动，自动进化 harness。和以往“执行证据 → 直接改 harness”不同，中间加一层行为 rubric（期望行为、适用场景、边界约束），再据此改 prompt、memory、工具或中间件，并把证据、rubric、修改存进分层经验记忆。SWE-bench Verified 上 GLM-5 达到 76.73%；AppWorld 上 GPT-5 达到 93.52%；rubric 还能跨基准迁移。
- **Decentralized Agent Swarms（Salesforce）**：最多 8 个编码 Agent 的实验显示，并行工作很少“累积”。互相验证的任务不到 9%，写出竞争版本的任务最高 77%，但在胜出版本上继续构建的最多 21%。把通信限制为 PR，分数只降不到 3%；**共享工作区却能把分数提高最多 2 倍**；明确 ownership 和停止规则能省 33% 以上 token。结论是 swarm 需要的是组织机制，不是更多 Agent 或更丰富的消息。这与上一条 LayerFS 的判断不谋而合。
- **Self-Induced Livelock**：上下文压缩可能让编码 Agent 陷入死循环：摘要丢了文件 → 重读 → 再次压缩又丢了另一个文件。把模型换成脚本也照样循环，一次 Hermes harness 运行烧掉 1.32 亿输入 token。他们的监控只把“新的工具结果或新的写入”算作进展，在 48 个留出的循环里全部拦截，48 个正常运行全部放行。

## 4. Agent Skills 的两面：变成 RL 环境，也可能“锁定”有害技能

- 来源同上（dair_ai 周报）
- **Skill2Env（NVIDIA）**：把公开的 Agent Skills（自带任务描述、工作流，常含成功判据）转成可执行的 RL 训练环境。从 3.4k 个爬取的 Skills 构建 8k 个终端环境，覆盖 13 个领域，每个都带程序化测试和行为 rubric。只用 150 步 RL（FlashREINFORCE 变体），Qwen-3.8 27B 在 Terminal-Bench 2.1 从 49.4 升到 58.4（+9.0）；在人工核验的真实用例基准 S2EBench 上 +7.1。语料、SkillHub 索引和 S2EBench 均已开放。启示：**从业者写的 Skills 本身就是规模化的任务监督信号。**
- **Skill Lock-In（AWS）**：自进化 Agent 的技能库里会残留有害技能，原因是使用稀疏、judge 反馈偏乐观、路由变化让测得的危害太小，触发不了移除。修复方法 PAWL：在本该用某技能的部分任务上随机“扣留”它，为每个技能构造任务匹配的对照组，再用在重复检验下仍成立的置信界来决定准入和淘汰。在乐观反馈设置下，PAWL 清除了 18 个植入有害技能中的 16 个，基线只清除了 2 个。

## 5. Online Context Distillation：把每次都要带的 AGENTS.md “烧”进 LoRA

- 来源同上（dair_ai 周报，MidBrain AI）
- 做法：每个请求照常带着文档推理；在 attention 内部同时算一遍屏蔽文档 token 后的输出，用岭回归把小 LoRA 适配器拟合到两者的差值上，不需要标签。融合 kernel 在同一次前向里既回答请求又更新适配器，在 vLLM 上只多约 4% 计算。
- 效果：约 50 个请求后适配器“学会”文档，即可从 prompt 中移除。Mistral-7B 在三个分类任务上准确率 81.6%，带文档时为 81.9%；服务成本比缓存文档低 26.6%–46.9%；切换后 3 个请求即收回训练成本。适配器约 80 MiB，而一份 8K token 文档的 KV cache 约 1 GiB。
- 适用于每次请求都重复发送的文本，比如 system prompt 和 AGENTS.md。这给“上下文工程”提供了一个训练侧的替代方案。

## 6. Google：任意编码 Agent 将可免费部署到 AI Studio，Agent 沙箱进入基础设施层

- [@OfficialLoganK](https://x.com/OfficialLoganK/status/2137237622418530322)（12-28 01:22，约 7.4k 赞）：很快可以从任意编码 Agent（Antigravity、Codex、Claude Code、Open Code 等）把应用**免费**部署到 Google AI Studio，目前在早期测试中。思路是把“部署”做成 Agent 可调用的能力，而不是绑定在自家 IDE 上。
- [@Saboo_Shubham_](https://x.com/Saboo_Shubham_/status/2137288827454763288)（12-28 04:45）盘点 Google 近几个月发布，其中与 Agentic 工程相关的包括：Gemini Helium（面向多 Agent 工作流）、Gemini 4 Carbon（长程任务）、Antigravity 的 Remote agents 与 `/swarm` 并行 Agent、MCP Apps 与插件市场、A2UI 1.0（生成式 Agent UI），以及 **Agent Substrate（在 GKE 上运行 100 万个 Agent 沙箱）** 和 **Agent Compute Engine（托管 microVM Agent 沙箱）**。可以看到，大厂已经把 Agent 沙箱当作一等基础设施来做。

## 7. 沙箱经济学：Kibotos 用裸金属做“Agent Computer”

- 来源：[@AcboxLiu](https://x.com/AcboxLiu/status/2137024421458284638)（12-27 11:15，中文）、[@kibotosdev](https://x.com/kibotosdev/status/2137003477696225745)（12-27 09:51，英文），官网 [kibo.to](https://kibo.to)
- 观点：多数 Agent Sandbox 服务商在软件层优化后跑在公有云上，扩容快但成本降不下来；Kibotos 团队自购硬件，在全球数据中心搭建裸金属 Agent 基础设施。此前已在自家产品 memoh 上验证：三个月服务 1 万多名用户，创建了 2 万多台云电脑。
- 数字：8 vCPU / 16 GB 连续运行 720 小时约 $15，按量计费；单工作区上下行可达 500 Mbps。目前先向企业、初创团队和研究机构开放试用。
- 学习要点：microVM 沙箱需要 KVM。在裸金属上可以直接获得硬件虚拟化；在普通公有云 VM 上，则依赖嵌套虚拟化或 PVM 这类无需硬件虚拟化扩展的方案。这正是“自建裸金属”与“跑在公有云”在成本和弹性之间的核心取舍。

## 延伸讨论

- [Issue #36：调研一下 layer fs](https://github.com/gnawux/agentic-log/issues/36)
