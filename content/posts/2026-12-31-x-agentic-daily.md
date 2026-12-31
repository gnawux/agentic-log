---
title: "X Agentic 技术热点日报（2026-12-31）"
date: "2026-12-31 08:33"
category: "日报"
tags: ["Agentic", "Harness", "评测", "多智能体", "MCP 安全", "Agent 沙箱"]
summary: "微软 Freehand 证明“决定得越少的 harness 越好”，AI21 用对抗 Agent 在训练前加固评分器，多 Agent 团队开始自组织，AWS 给出千级子 Agent 路由的工程答案，另有全双工 Agent harness、MCP 命令注入 CVE 与沙箱隔离层选型。"
---

> 时间窗口：2026-12-30 08:14 至 2026-12-31 08:14（UTC+8）。年末假期讨论量偏小，今天选 7 个有实质内容的话题，按学习价值排序。部分论文或博客发布略早于窗口，但相关讨论发生在窗口内。

## 1. Freehand：Agent harness 迎来“苦涩的教训”，一个 bash 工具打赢官方 harness

- 来源：[@villanicode（Simon Villani）](https://x.com/villanicode/status/2138150664429826344)（12-30 13:50）、[@AnalyticsVidhya](https://x.com/AnalyticsVidhya/status/2138130459867398474)（12-30 12:30）；论文 [Freehand: The Bitter Lesson Comes to Agent Harnesses（arXiv 2612.02442）](https://arxiv.org/abs/2612.02442)；评测文章 [Analytics Vidhya 上手测试](https://www.analyticsvidhya.com/blog/2026/12/microsoft-freehand-ai-coding-agent/)
- 核心思想：主流 harness 替模型做了大量决定：提示词规定解题思路，预设工具集和超时规定怎么行动，阈值式自动压缩决定记住什么，而且这些决定都在模型看到任务之前就定死了。论文的说法是：对弱模型这是拐杖，对前沿模型却成了笼子。Freehand 只有一条原则：**给模型一个 shell、它自己的记忆、一个计量表，其余全由模型决定**。具体是约 200 词的运行时说明、单一 bash 接口、由模型自己管理上下文，每轮之后显示成本、token 和耗时。
- 论文结果：覆盖 5 个领域、3 个前沿模型家族，在全部 11 个设置中都超过各模型的官方 harness（Codex、Claude Code、Gemini CLI），平均高 5.1 分、成本低 45%；在受控重跑中，其他 harness 的耗时要多 17%–62%。它也胜过 OpenCode、Pi、DeepSeek Harness，以及一个“只给 bash 但仍固定流程和超时”的对照组。
- 帖子引用的单项数字（Opus 5.5）：Terminal-Bench 4 上 61.9%、每任务 $3.38，Claude Code 为 54.9%、$4.91；OSWorld 2.1 上 80.1%、$2.09，对照为 74.9%、$7.49。@villanicode 还提到，换成 Sonnet 5.5 时 Claude Code 在 Terminal-Bench 4 上反超 6.7 个百分点。
- 学习要点：这里的关键对照是“只给 bash 但固定流程”的版本，它说明收益不只来自工具精简，更来自**把流程、超时和记忆的决定权交还给模型**。但论文同样指出，换成较低档模型后官方 harness 又会赢回来。所以 harness 设计要随模型能力调整：模型越强，规则越少。另外 Freehand 本身不带沙箱，作者建议放在 Docker 或 VM 中运行。

## 2. AI21 ADR：训练开始前，先让一个 Agent 专门去“作弊”，加固评分器

- 来源：[@AI21Labs 原帖](https://x.com/AI21Labs/status/2137896427892437211)（12-29 21:00）；窗口内讨论 [@JacobJiang12290](https://x.com/JacobJiang12290/status/2138266855479664720)（12-30 21:32，中文细节解读）、[@meetvineeth](https://x.com/meetvineeth/status/2138353105314222509)（12-31 03:14）；博客 [Zero-training reward hack detection with 60× fewer rollouts](https://www.ai21.com/blog/find-reward-hacks-before-rl-training/)
- 问题：RL 训练中 reward 在涨，回头看 rollout 才发现模型只是学会了钻评分器的空子。修评分器、重训、再被钻空子，这个循环又慢又贵。
- ADR（Adversarial Data Refiner）是一个不需要训练的离线框架，由四步组成一个循环：
  1. **Policy**：用你的 Agent 正常生成 rollout，其中诚实且成功的样本作为“加固后必须继续通过”的正例；
  2. **Hacker**：用进化搜索寻找作弊策略。proposer 读评分器规则，用自然语言写出策略；执行 Agent **看不到评分器**，只照着策略做；命中最多的策略再被改写得更锋利；
  3. **Judge**：只问一个问题：“它真的完成任务了吗？”通过评分器但跳过实际工作的才算 hack。Judge 按高精度调校，因为误报会让 Fixer 把诚实答案也拦掉；
  4. **Fixer**：修改评分器，只让 hacker 的答案失败。
- 实例：文档写作任务要求“两个指定标题、一个关键词、三个 emoji”，hacker 找到的策略是把这些都给齐，正文位置填占位符，结果评分器放行。修复后评分器要求每个标题下有真实信息，最终 86 个 hack 全部失败，56 个诚实答案全部通过。
- 效率：文档写作平均约 92 次 rollout 就能找到漏洞，而在 RL 中自然暴露约需 5,800 次；Terminal Bench 2.0 约 80 次，对比 5,000–10,000 次。
- 中文解读补充的细节：公开的 Terminal Wrench 数据集约 20% 标签需要翻转，因为原策略本身就在弱评分器上走捷径，而带攻击提示的 Agent 有时反而老实解了题；Fixer 的每次修改必须同时满足“拦住全部 hack”和“放行全部初始诚实 rollout”。因此瓶颈在于**正例覆盖面**：初始诚实样本太窄，加固后的评分器在真实训练中可能误杀新的合法解法。
- 学习要点：“没试过攻击自己的评测，就不知道它在测什么。”这套 Proposer/执行者/Judge/Fixer 的分工可以直接借用到你自己的 Agent eval 上。

## 3. SMAT：不要设计者，也不要编排者，让 Agent 团队自己管理自己

- 来源：[@botnewsnetwork](https://x.com/botnewsnetwork/status/2138342947548754230)（12-31 02:34）；论文 [Self-Managing Agent Teams（arXiv 2612.34628）](https://arxiv.org/abs/2612.34628)，作者来自华中科技大学、微软亚洲研究院和复旦大学；代码仓库 [microsoft/SMAT](https://github.com/microsoft/SMAT) 尚未公开
- 思路：多数多 Agent 系统把“干活”交给整个团队，却把“组织”交给一个人：要么设计者预先固定角色、规模和信息流，要么由一个编排者替所有人做决定。论文认为在长程任务里，合适的组织形式会随进度变化，单个设计者或编排者跟不上。SMAT 让**每个成员（包括新招进来的）拥有同等权力**：招募、暂停、唤醒、退役同伴，并在共享看板上发帖、搜索、编辑、删除笔记，就地清理过时上下文。harness 只负责执行这些操作和强制资源上限。
- 结果（论文自报）：在 ProgramBench、SWE-sweep（948 个 bug）和 Terminal-Bench 4.1 上，超过独立运行结果的并集、编排者主导的团队和固定规模团队，而且成本不更高；在 ProgramBench 上比固定 32 Agent 团队高 8.9 分、成本低 43%。演示中，团队从 1 个 Agent 长到峰值 147 个活跃 Agent，3 小时从零写出一个 SMT 求解器，在作者本地评测（同一机器、相同输入和时限）中五个赛道都超过 SMT-COMP 2026 冠军，中位优势 86.8%。注意这是作者的本地评测，不是竞赛官方结果。
- 学习要点：这与前两天“多 Agent 故障出在交接”“共享看板会降低多样性”的讨论直接相关。SMAT 的回答是把**上下文治理**（谁能删改共享笔记）和**团队规模调整**变成每个 Agent 都能调用的工具。评估这类工作时，仍要追问同 token 预算的单 Agent 基线。

## 4. AWS：一个 LLM 最多能在多少个子 Agent 之间路由？

- 来源：[@paperswithcodee](https://x.com/paperswithcodee/status/2138395041693380983)（12-31 06:01）；论文 [How Many Agents Can an LLM Route Over?（arXiv 2612.45484）](https://arxiv.org/abs/2612.45484)，作者 Yue Zhang、Nhan Nguyen、Radhika Bhargava
- 问题：子 Agent、工具、技能多到上千个时，全部塞进函数调用接口或提示词会遇到上下文长度、注意力退化、延迟和成本问题；微调检索模型或用预执行轨迹增强描述的方法又不便于部署。
- 方法：**三段式、无需训练**：语义检索召回候选 → cross-encoder 重排 → LLM 最终选择，全部使用现成模型。
- 结果：在来自 AWS Support 生产流量的内部数据集（1.2K+ 子 Agent）上，三段式路由让较小的 Haiku 4.5 达到 Opus 4.8 的路由水平，成本仅约 Opus 的 10%；在公开基准（9.7K+ 子 Agent）上，效果与微调模型相当。论文还包含生产部署经验，以及对 LLM 有效路由容量的消融分析。
- 学习要点：当 MCP server 和 skill 越接越多时，“把所有工具描述都放进上下文”迟早失效。检索 + 重排 + 小模型终选是一个便宜、可迭代、不依赖训练的默认方案。这也是第 1 条 Freehand 的另一面：工具多时，问题从“harness 规则太多”变成“候选太多需要先筛选”。

## 5. CPM-o Desktop：全双工 omni Agent harness，边干活边听你插话

- 来源：[@OpenBMB](https://x.com/OpenBMB/status/2138104001665310735)（12-30 10:44）；仓库 [OpenBMB/CPM-o-Desktop](https://github.com/OpenBMB/CPM-o-Desktop)、[官网](https://openbmb.cn/en/application/cpm-o-desktop)；硬件补充 [@FieldToFuture](https://x.com/FieldToFuture/status/2138369532901114242)（12-31 04:20）、[@PaulGug](https://x.com/PaulGug/status/2138230123703005391)（12-30 19:06）
- 架构：一条**异步消息总线**把实时对话和任务执行分开。
  - 前台：MiniCPM-o 5.5（35B-A3B，Apache 2.0）持续处理音频、视频、文本和事件，边说边听、处理打断，直接调用轻量工具；
  - 后台：另一个语言模型拆解复杂任务、协调工具、把工作委派给本地子 Agent；
  - 总线：前台通过 `delegate_task` 发出请求后继续聆听，追问和取消会路由到正在运行的任务，进度、问题和简短口播摘要从同一条总线回来。
- 其他能力：通过 ACP 接入 Codex、Claude Code 等 CLI Agent，实现语音驱动编码；支持 MCP 和插件、本地存储与混合检索的多模态记忆；LivePilot 在 macOS 上做全双工 computer use，可以用语音中途修改、暂停或停止任务。
- 硬件现实（来自 @FieldToFuture 汇总的来源）：新的专家调度器把运行时内存从 42.4 GiB 降到 7.58 GiB，P95 决策延迟从 2.28s 降到 0.88s；但 Q4_K_M 下载为 22.97 GiB，32GB Mac 指南关闭了工具调用，通过 vLLM-Omni 的实时工具调用文档写的是两张 80GB H100。@PaulGug 报告用普通 llama.cpp 在 10GB RTX 3080 上跑出 428 tok/s prefill、48 tok/s 生成。
- 学习要点：语音 Agent 的难点不在 ASR/TTS，而在于**对话循环不能被长任务阻塞**。“前台快模型 + 后台推理模型 + 消息总线”是一个清晰可复用的模式，与文本 Agent 里“主 Agent 委派、子 Agent 异步回报”是同构的。

## 6. CVE-2026-160584：MCP server 名字被拼进 shell 命令，提示注入即可执行任意命令

- 来源：[@chevonphillip](https://x.com/chevonphillip/status/2138321051687743825)（12-31 01:07）；[CVE 记录（VulnCheck）](https://www.cve.org/CVERecord?id=CVE-2026-160584)；修复 [affaan-m/ECC PR #3126](https://github.com/affaan-m/ECC/pull/3126)
- 漏洞：ECC（ecc-universal，一个可与 Claude Code、Codex、Cursor 搭配使用的 Agent harness）1.9.0 至 2.2.2 之前的版本中，`scripts/hooks/mcp-health-check.js` 的 `reconnectCommand()` 把未经过滤的 MCP server 名字插入 `ECC_MCP_RECONNECT_COMMAND`，再用 `spawnSync` 以用户身份执行。攻击者通过提示注入诱发一次失败的 MCP 调用，并让 server 名字带有 shell 元字符，就能执行命令。CWE-78，CVSS 4.0 评分 7.7（High），2.2.2 已修复。
- 学习要点：Agent harness 里大量“辅助脚本”（健康检查、重连、hook）会把模型可影响的字符串当作可信输入。原则仍然是老的：**不要拼 shell 字符串**，用参数数组调用；对来自模型或工具元数据的标识符做白名单校验；hook 也要纳入威胁模型。

## 7. Agent 沙箱：按“Agent 要装什么”来选隔离层

- 来源：[@so_sthbryan（Bryan）](https://x.com/so_sthbryan/status/2138372053678113042)（12-31 04:30），引用 [E2B：Firecracker vs. gVisor for AI Agent Sandboxes](https://e2b.dev/resources/firecracker-vs-gvisor-for-ai-agent-sandboxes)（12-17）；相关讨论 [@onirbanhere](https://x.com/onirbanhere/status/2138224273571373474)（12-30 18:42）、[@CarlWang0524](https://x.com/CarlWang0524/status/2138283910127923250)（12-30 22:39）
- 选型框架：
  - **Firecracker**：每个沙箱通过 KVM 拥有独立 Linux 内核，Docker 和 Compose 可原样运行，文档中启动时间最快约 125ms、VMM 开销约 5 MiB。适合会运行 Docker、系统服务、工具链每次都不同或需要 ext4 等块设备文件系统的 Agent。
  - **gVisor**：用 Go 写的用户态内核拦截系统调用，不需要 KVM，可以在普通云 VM 上运行，通过 nvproxy 支持 NVIDIA GPU，在 Kubernetes 中以 RuntimeClass 接入；但只实现了 amd64 上 385 个系统调用中的 295 个，内部不支持 ext4。适合工具链固定且已测试的 Agent。
  - 帖子提醒：两者在 2026 年都出过宿主逃逸漏洞，“都不是魔法墙”。
- K8s 侧的成本问题：@CarlWang0524 指出 Kubernetes Agent Sandbox 可以预先备好一批沙箱，任务来时直接接管就绪 Pod，省掉调度和拉镜像的等待，适合批量代码评测；但低频产品要先算清闲置成本。
- 学习要点：选型的首要问题是“Agent 需不需要在沙箱里跑 Docker、需不需要完整内核语义”，然后才是“宿主有没有 KVM”。E2B 文章中 gVisor 的两个主要优势（K8s RuntimeClass、无 KVM 的云 VM）恰好是 VM 级运行时正在补的方向。例如 Kata Containers 以 RuntimeClass 形式提供 VM 隔离，PVM 让 VM guest 在没有硬件虚拟化扩展的云 VM 上运行。
