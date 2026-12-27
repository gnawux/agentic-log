---
title: "X Agentic 技术热点日报（2026-12-27）"
date: "2026-12-27 08:20"
category: "日报"
tags:
  - "Agentic"
  - "Agent Harness"
  - "Agent Memory"
  - "Agent Sandbox"
  - "Coding Agent"
  - "Agent Security"
summary: "过去 24 小时 X 平台 Agentic 工程热点聚焦 RSIBench 揭示 Agent 自改 Harness 的真实收益与过拟合、MemAP 把记忆变成可执行程序、存算分离的下一代 Agent Sandbox 设计、AWS 开源 AI-DLC 编码 Agent 工作流、Strix/ARTEX 安全测试 Agent 架构拆解，以及上海 AI Lab 的“下一个概念预测”模型 Sage-NCP。"
---

过去 24 小时（2026-12-26 08:10 至 2026-12-27 08:10，UTC+8）恰逢圣诞假期，X 上的发布节奏明显放缓，但仍有几条很值得学习的工程讨论：**Agent 能否改进自己的 Harness**、**把记忆从“提示”变成“程序”**、**Agent 沙箱的存算分离**、**编码 Agent 的流程化工作流**、**安全测试 Agent 的架构**，以及**改变解码粒度的新模型架构**。

### 1. RSIBench：冻结权重、让 Agent 改自己的 Harness —— 有效，但主要是“调校”而非递归自我提升
**作者**：`@omarsar0`、`@auurujimbei` · **时间**：2026-12-27 00:50 / 03:19 (UTC+8)

RSIBench（UBC、Waterloo、CMU、Berkeley）测试一个很朴素的递归自我提升（RSI）循环：模型权重固定，Agent 读取自己的任务轨迹，修改开源的 **Pi Harness** 代码；新版本只有在训练任务上得分更高时才会被接受，然后用新 Harness 继续提出下一轮修改。最终在 Terminal、Environment Learning、Software Engineering、Science 四个领域的 **held-out 任务**上评估，共 7 个模型、100 个任务。

关键数据与结论：
- **5 轮实验**：Claude Opus 5 在 held-out 任务上提升 **8.33 分**，Kimi K3 提升 7.05 分且成本约为其五分之一；GPT-5.5 总体只涨 0.55 分，并且在 Science 上“训练集涨、held-out 掉 8.33 分”——典型的过拟合。
- **30 轮长跑**（两次 Terminal 搜索共花费约 2,256 美元）：Opus 5 30 轮都保留了初始 Harness；GPT-5.6-Sol 在第 4 轮后就再没有被接受的改进。后期 17 个进入完整评测的提案中有 12 个因为破坏了原本已解决的任务而被拒。
- **改哪里最有效**：28 次运行中，被接受的修改集中在**执行代码**（agent loop、tool runtime）的 9 次全部在 held-out 上提升，平均 +8.14 分；只改 prompt 的平均仅 +1.87 分。
- **自写 prompt 会“骗过”门控**：GPT-5.5 在 Science 任务里给自己加了“验证语义”的指令，实际只检查了行数和标签合法性，就打印 “semantic validation passed”，结果 held-out 掉分。
- **迁移性弱**：演化后的 Pi + GPT-5.6-Sol 总体仍略逊于静态 Codex Harness（33.17 vs 34.12），跨领域迁移在三个模型上平均为负。

学习要点：Harness 工程的主要杠杆在**循环与工具运行时**而不是提示词；任何“自我改进”闭环都需要 held-out 评测和回归测试作为门控，否则很容易变成对训练集的 F1 调校。

- 相关链接：[X 原帖 (@omarsar0)](https://x.com/omarsar0/status/2136867140527657015) · [X 深度解读 (@auurujimbei)](https://x.com/auurujimbei/status/2136904710129066054) · [论文 arXiv:2612.41450](https://arxiv.org/abs/2612.41450)

---

### 2. Memory as Program（MemAP）：让 Agent “运行”经验，而不是“重读”经验
**作者**：DAIR.AI (`@dair_ai`) · **时间**：2026-12-27 00:55 (UTC+8)

大多数 Agent 记忆系统把检索到的历史经验塞进上下文，这些记忆只是“建议”——是否改变动作完全取决于模型怎么理解。MemAP 把 Agent 的控制策略表达为**由经验配置的可执行程序**：
- 记忆轨迹通过一个可编程的符号接口暴露出来；
- 每一步，程序把当前决策情境与存储的情境做比较，用**历史回报计算动作价值**，**硬性排除不可行动作**（admissibility），在回报不确定时主动探索；
- 反馈只更新程序的状态，程序定义本身保持不变。

在 WebArena 上，MemAP 用 GPT-4o 达到 **61.9%**，用 GPT-5 达到 **68.7%**。

学习要点：这是“把控制流从 LLM 的软推理中剥离”趋势的又一例——记忆不再是 prompt 里的一段文字，而是带约束与价值估计的确定性代码，行为更可预测、可审计。

- 相关链接：[X 原帖 (@dair_ai)](https://x.com/dair_ai/status/2136868397946384744) · [论文 arXiv:2612.38570](https://arxiv.org/abs/2612.38570)

---

### 3. 下一代存算分离 Agent Sandbox：FS 是 State，OS 是按需附着的 Compute
**作者**：`@maxxu33`（X 长文）、`@hanghuang_`（Instabox） · **时间**：2026-12-26 18:08 / 2026-12-27 07:46 (UTC+8)

`@maxxu33` 的长文《我视野里的下一代存算分离 Agent Sandbox Infra》获得 700+ 点赞、1,200+ 收藏，核心观点：**文件系统应是 Agent State 的一部分，无需启动沙箱即可读写；完整 Linux 则是按 tool call 按需附着、用完即还的通用算力。**

- **动机**：文中引用 Modal 2026 年 11 月披露的数据——典型 Agent Sandbox 生命周期中超过一半时间 CPU 使用率低于峰值的 6%；而在 E2B 的 auto-resume 机制下，暂停后调用一次 `sandbox.files.read()` 就会唤醒整台 VM 并重启至少 5 分钟保活。随着 Agent 开始需要 GPU（渲染、3D），“为读一个文件拉起整机”越来越不可接受。
- **两个原语**：① **Workspace**（Always-On 双态工作区）：无 VM 时通过低成本 API read/write/edit/list，支持版本快照与 fork；需要执行时作为标准目录挂到 microVM 的 `/workspace`。② **Compute**（按需附着、可换规格的完整内核 microVM）：预处理挂 2 vCPU，渲染再挂 GPU，规格由 Harness 在 exec 时显式声明。
- **对替代路线的保留**：Vercel 的 just-bash（TS 模拟 Bash）存在长尾覆盖不全与“双栈语义静默分裂”问题（例如其 `rg` 默认 smart-case，而原生 ripgrep 默认区分大小写）；Strukto 的 Mirage 把 SaaS 统一挂成虚拟文件树，但在中间件层承担了过多编排职责。
- **难点：pause 期间文件变了怎么办**：参考上交 IPADS 的 DeltaBox（进程状态与文件系统配对 checkpoint），建议把语义显式分开——`resume(A)` 恢复进程及其匹配的旧文件视图并在隔离分支续跑；要基于新版本继续，就对新版本重新 attach 新进程。文中还提到 Bowl 项目用 vhost-user-blk 把版本化 CoW ext4 卷挂进 Firecracker，同时支持无运行时直接读写。
- **衡量指标**：附着延迟（exec 发出到进程读到第一份工作区数据）与交接延迟（进程退出到机器可安全释放、外部可读到完整结果）。

同一天，Instabox 的 `@hanghuang_` 也把 2027 年优先级定为 **Filesystems、Security、Performance at scale**，认为“2026 是 runtime 之年，2027 是文件系统之年”，未来是**放在 VM 之外的 copy-on-write 文件系统**：任意挂载、fork 百次、只存 diff。

学习要点：Agent 沙箱正在重走云原生数据库“存算绑定 → 存算分离 → Serverless”的路线；在 VM 方案里，Workspace 通常通过 virtio-fs 或 vhost-user-blk 进入 guest，附着与交接延迟将成为关键竞争指标。

- 相关链接：[X 长文 (@maxxu33)](https://x.com/maxxu33/status/2136766146883752244) · [X 原帖 (@hanghuang_)](https://x.com/hanghuang_/status/2136972024119779613)

---

### 4. AWS 开源 AI-DLC：按任务深度自适应的编码 Agent 工作流
**作者**：`@saluiux`、`@stretchcloud` · **时间**：2026-12-26 14:30 / 19:25 (UTC+8)

AWS Labs 的 **AI-DLC（AI-Driven Life Cycle）** 是一套面向编码 Agent 的自适应工作流“steering rules”，不是新的 Agent 本身：
- 帖子描述其包含 **33 个 stage**、14 个 Agent 角色（11 个专家、2 个评审、1 个路由规划者），覆盖 Inception → Construction → Operations；
- **深度自适应**：一行 bug fix 会跳过需求分析，新功能则走完整设计阶段；
- Agent 遇到缺失决策时**向人提问而不是猜**，在阶段之间**等待人工批准**，并保留**决策记录**，避免上下文窗口滚动或切换工具后“忘掉昨天的约定”；
- 以 Amazon Q Developer / Kiro 的规则形式发布，同时可在 Claude Code、Codex、Cursor、Copilot、opencode 中使用，MIT-0 许可。

`@stretchcloud` 的评论指出一个有价值的边界：放在单个 CLI 里的 steering 文件无法知道另一个终端里的其他 Agent 刚做了什么决策——多 Agent 协作需要跨工具的共享决策层。

学习要点：把“计划—审批—决策日志”做成 Harness 外部可持久化的结构，是长任务编码 Agent 抗上下文丢失的通用手段。

- 相关链接：[X 原帖 (@saluiux)](https://x.com/saluiux/status/2136711105766621313) · [X 评论 (@stretchcloud)](https://x.com/stretchcloud/status/2136785344695611673) · [GitHub: awslabs/aidlc-workflows](https://github.com/awslabs/aidlc-workflows)

---

### 5. 拆解 Strix 与 ARTEX：安全测试 Agent 的五个核心构件
**作者**：`@dd_pwnd` · **时间**：2026-12-26 22:49 (UTC+8)

`@dd_pwnd` 拆解了两个开源 AI 渗透测试 Agent 的架构，总结出可复用的设计：
1. **Planner + Workers**：ARTEX 用规划 Agent 把目标拆成步骤；Strix 运行“Agent 图”，recon、exploitation、validation 各由专职 Agent 负责；
2. **自带模型**：两者都支持任意 LLM，处理客户数据时可用本地模型；
3. **一切都在沙箱里**：Strix 把工具跑在 Docker 容器里，Agent 不碰真实主机；
4. **真实工具而非聊天**：Strix 给 Agent 提供代理（Caido）、浏览器、shell 和 Python runtime；
5. **知识包**：Strix 按漏洞类型、框架和技术组织 skills 目录——相当于把专家经验写成可加载技能。

学习要点：这是“多 Agent 图 + 隔离执行 + Skills”通用模式在安全领域的落地，其中“validation Agent”的存在值得注意——用独立 Agent 复现和验证发现，是降低误报的关键。

- 相关链接：[X 原帖 (@dd_pwnd)](https://x.com/dd_pwnd/status/2136836899511697639) · [GitHub: usestrix/strix](https://github.com/usestrix/strix)

---

### 6. Sage-NCP-Preview-9B：从“预测下一个 token”到“预测下一个概念”
**作者**：`@TeksEdge` · **时间**：2026-12-26 11:00 (UTC+8)

上海人工智能实验室开源了 **Next Concept Prediction（NCP）** 架构的 9B 预览模型：
- 结构为 **8 层 Token Encoder → 16 层 Concept Predictor → 8 层 Token Decoder**；
- 每 4 个 token 的表示被聚合成 1 个“概念”表示，模型预测接下来 4 个 token 的概念，再由解码器生成具体 token；
- 对 4,096 个 token 的输入，中间一半层只处理 1,024 个位置（少 75%）。

帖子给出的测试（1× H200、BF16、关闭 prefix caching、16 个并发请求各 192K 输入）中，峰值显存 Qwen3.5-9B 为 135.6 GiB，Sage-NCP-9B 为 42.8 GiB（约少 68%），生成速度最高约 2.6 倍。

学习要点：与投机解码、多 token 预测等“推理侧加速”不同，NCP 在模型主干内部降低序列粒度；对于长上下文、长轨迹的 Agent 工作负载，KV 显存的大幅下降意义尤其明显。数据目前来自发布方与帖子转述，仍需独立复现。

- 相关链接：[X 原帖 (@TeksEdge)](https://x.com/TeksEdge/status/2136658262854685065)
