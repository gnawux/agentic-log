---
title: "从「多 Bot 狂热」到「主 Agent 收敛」：2025–2026 Agent 架构收敛路线深度调研"
date: "2026-12-24 10:48"
category: "深度汇总"
tags:
  - "Agentic"
  - "LangChain"
  - "Multi-Agent"
  - "Architecture"
  - "Skills"
  - "Context Engineering"
summary: "从 LangChain 内部将大量小 Bot 收敛为约 3 个综合 Agent 出发，结合 Cognition、Google Research、UC Berkeley MAST、Anthropic、OpenAI、Manus 与 Factory 的一线案例与定量数据，系统梳理 Agent 架构为何走向「前台主 Agent 收敛 + 后台 Skills/Subagents 弹性编排」，以及不可收敛的四条硬边界。"
---

2026 年 12 月下旬，Agent 工程界出现了一个颇具戏剧性的转折信号：过去两年最积极布道多 Agent 图编排的 **LangChain**，其 CEO Harrison Chase 公开透露，**LangChain 内部已经从大量零散的小 Bot 收敛为大约 3 个大型综合 Agent**，并将内部使用频率最高的模板 **AI Teammate** 开放至 LangSmith Managed Agents。

更具对照意味的是，同一天内社区还同时抛出了两个看似相反的样本：一边是 Claude Code 创始人 Boris Cherny 宣布自己已从本地多终端/多 worktrees 收敛到 **95% 云端 Projects + 5% Slack Tag**，并呼吁开发者「先删掉旧的 `CLAUDE.md` 和多余脚手架」；另一边则是 Factory 联合创始人 Eno Reyes 晒出公司级 Harness 过去 30 天的生产数据——**1,865 个结果导向 workstreams、58,761 个 Agent、人均约 200 个 Agent**，以及 Anthropic 公布的四角色严格隔离 Lean 形式化验证体系。

「少而全的主 Agent」与「大规模多 Agent 集群」究竟是谁否定了谁？把 2025–2026 年业界最具代表性的论文、工程复盘与生产案例放在同一张坐标图里拆解，答案其实非常清晰：**行业正在告别「面向用户的多 Bot 动物园」，收敛为「前台极简主 Agent + 模块化 Skills + 后台按需隔离 Subagents」的分层架构**。

---

## 一、现象缘起：2026 年末的「收敛宣言」与两极对照

过去两年，许多团队在落地 AI Agent 时走过几乎一模一样的弯路：给产品写一个调研 Bot、给客服写一个工单 Bot、给研发写一个 PR Bot、给运营写一个周报 Bot……最终在 Slack 或飞书里养出一套「十几个小机器人互相不知道对方在干嘛」的群聊动物园。

2026 年 12 月 23–24 日，几条高热度一线发声把这种反思推向了台前：

1. **LangChain 的自我收敛**：Harrison Chase（[`@hwchase17`](https://x.com/hwchase17/status/2135800887230726202)）转发了 Notion AI 产品负责人 Nicholas Charriere（[`@nichochar`](https://x.com/nichochar/status/2135422710687912266)）的观点并给出内部印证——LangChain 内部已把大量小 Bot 收缩为 **~3 个更大的综合 Agent**，并把最常用的一个抽象为 [AI Teammate 模板](https://x.com/hwchase17/status/2135799681909457259)（集成全部工作工具、支持 Slack 多人协作、具备用户级作用域记忆）。
2. **「多 Bot 是错误的抽象」**：Nicholas Charriere 直言「multiple bots was the wrong abstraction, it's a gimmick」——多 Bot 唯一的阶段性价值，是利用拟人化帮人类打破心理障碍、开始把 AI 当作队友去分配更宏大的任务；但作为长期产品形态必然消亡，终局会收敛为**「一个主 Agent + Projects」**。
3. **Claude Code 的入口收敛与去脚手架化**：Boris Cherny（[`@bcherny`](https://x.com/bcherny/status/2135821781680509089)）分享的 2026 年末工作流也指向同一方向：不再靠人肉切换多个本地终端和 git worktrees，而是把 95% 的任务交给云端 Projects，由主模型按需自动编排 subagents；并建议开发者[先删掉过时的 `CLAUDE.md` 与图谱 MCP](https://x.com/bcherny/status/2135852965693190250)，因为新一代基础模型已经能够吃掉大量过去靠人为拆角色、堆脚手架才能勉强补齐的能力。
4. **另一极的「后台高密度并发」**：Factory（[`@EnoReyes`](https://x.com/EnoReyes/status/2135783775871349133)）披露的 30 天运行数据（1,865 个 outcome-based workstreams、58,761 个 Agent、528,549 条 Agent 间消息）与 Anthropic 的[四角色 Lean 形式化套件](https://www.anthropic.com/research/tools-for-a-golden-library)提醒我们：收敛并不是「永远只跑一个 LLM 循环」，而是**把「人面对的交互入口」与「机器后台的并发/隔离执行」彻底解耦**。

---

## 二、为什么「堆砌小 Bot / 朴素多 Agent」在生产中屡屡撞墙？

如果把 2025 至 2026 年的理论复盘与实证研究串起来，可以发现「多 Bot / 朴素多 Agent 泛滥」撞上的不是单点 Bug，而是**上下文、协调税、错误放大、经济学与组织交互**五重结构性天花板。

### 1. 上下文工程的两条第一性原理（Cognition）

2025 年 6 月，Devin 团队（Cognition）联合创始人 Walden Yan 发表了极具影响力的长文 [《Don't Build Multi-Agents》](https://cognition.ai/blog/dont-build-multi-agents)，直接点名批评早期以「多角色并行拆任务再汇总」为核心的框架范式，并提出两条至今仍在指导一线工程的原则：

- **原则一：共享完整上下文与执行轨迹（Share context & full traces）**，而不仅仅传递压缩后的单条消息；
- **原则二：每个动作都隐含决策（Actions carry implicit decisions）**。

文章举了一个直击痛点的例子：把「做一个 Flappy Bird 克隆」拆给子 Agent A（做带绿色管道的滚动背景）和子 Agent B（做上下移动的小鸟），两个子 Agent 彼此看不到对方的工具调用与隐含假设，结果 A 做成了超级马里奥画风、B 的小鸟物理手感完全不匹配，最终留给汇总 Agent 的是一堆互相冲突的烂摊子。Cognition 给出的解法是**单线程主 Agent + 专用上下文压缩模型**（他们甚至为此微调了小模型来提炼历史关键决策），而不是把强耦合任务硬拆给多个并行 Agent。

### 2. Google Research 180 组对照实验：多 Agent 的定量扩展律

2026 年 1 月，Google Research 与 DeepMind 等合作者在 [《Towards a Science of Scaling Agent Systems》](https://research.google/blog/towards-a-science-of-scaling-agent-systems-when-and-why-agent-systems-work/)（[arXiv:2512.08296](https://arxiv.org/abs/2512.08296)）中，跨 OpenAI GPT、Google Gemini、Anthropic Claude 三大模型家族，在 Finance-Agent、BrowseComp-Plus、PlanCraft、Workbench 四大基准上评测了 **180 组 Agent 配置**（覆盖 Single-Agent、Independent、Centralized、Decentralized、Hybrid 五种架构），第一次用硬数据打破了「Agent 越多越强」的迷思：

| 发现维度 | 定量结论 | 工程含义 |
| --- | --- | --- |
| **并行收益（Alignment Principle）** | 可并行拆解任务（Finance-Agent）上，Centralized 架构比单 Agent 提升 **+80.9%** | 只有真正可独立分解的广度任务才吃得到多 Agent 红利 |
| **串行惩罚（Sequential Penalty）** | 强前后依赖规划任务（PlanCraft）上，**所有多 Agent 变体性能下降 39%–70%** | 通信与交接开销切碎了推理上下文，「认知预算」被严重挤占 |
| **工具协调税（Tool-use Bottleneck）** | 当任务需要 **16+ 工具**时，多 Agent 协调税不成比例暴涨 | 工具越复杂、状态耦合越强，拆分多 Agent 越得不偿失 |
| **错误放大（Error Amplification）** | 无通信的 Independent 多 Agent 将错误放大 **17.2×**；Centralized 架构压制到 **4.4×** | 缺少中心协调者校验的「散装多 Agent」极易触发级联雪崩 |
| **架构可预测性** | 基于任务可分解性与工具密度的预测模型（$R^2=0.513$）对未见任务的最优架构命中率达 **87%** | 单 Agent 还是多 Agent 不该凭直觉拍脑袋，而取决于任务结构 |

### 3. UC Berkeley MAST 失效分类学：1,600+ 轨迹揭示的结构性故障

UC Berkeley（Ion Stoica、Matei Zaharia、Joseph Gonzalez 等团队）在 [《Why Do Multi-Agent LLM Systems Fail?》](https://arxiv.org/abs/2503.13657)（MAST-Data）中系统分析了 7 个主流多 Agent 框架上的 **1,600+ 条执行轨迹**（其中 150 条经专家深度标注，标注一致性 $kappa = 0.88$），总结出 **3 大类、14 种失效模式**：
1. **系统设计缺陷（System design issues）**；
2. **Agent 间对齐失效（Inter-agent misalignment）**；
3. **任务校验缺失（Task verification）**。

核心结论非常冷峻：大量多 Agent 系统在真实基准上相对单 Agent 提升微乎其微，因为工程师往往把「角色扮演提示词」当成了「系统架构」，却没有解决跨 Agent 的状态同步与机械验证问题。

### 4. 经济账与 KV-Cache 账（Anthropic & Manus）

即便不谈准确率，生产环境的 Token 账单和延迟也在强力推动收敛：

- **15× Token 账单**：Anthropic 在 [《How we built our multi-agent research system》](https://www.anthropic.com/research/multi-agent-research-system) 中坦承，虽然 Opus 4 主控 + Sonnet 4 子 Agent 在内部广度研究评测上领先单 Agent Opus 4 达 **90.2%**，但普通单 Agent 已消耗约 **4×** 普通对话 Token，而**多 Agent 系统消耗高达 15× 对话 Token**。Anthropic 明确指出，只有高价值、重并行、超出单上下文窗口的任务才扛得住这笔账；像**大多数编码任务**那样强共享上下文、少真正并行的领域，目前并不适合多 Agent。
- **KV-Cache 命中率**：Manus 团队在 [《Context Engineering for AI Agents》](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus) 中提出，**KV-Cache 命中率是生产级 Agent 最关键的单一指标**（直接决定推理成本与首字延迟）。如果系统动辄在十几个拥有不同 System Prompt 的小 Bot 之间来回切换，前缀缓存会被不断击穿；而保持单一稳定主 Agent 前缀、通过工具与文件系统动态加载状态，则能最大化前缀复用。

### 5. 组织与治理成本：「Slack 里的微服务地狱」与 Agent Sprawl

在 Harrison Chase 的原帖评论区，一线工程团队的反馈高度一致：
- **交互心智负担**：十几个单用途小 Bot 本质上是把「微服务地狱」搬进了 Slack——员工记不住哪个 Bot 管什么、交接一次丢一次上下文，最后大部分小 Bot 无人维护、悄悄腐烂；
- **企业级 Agent Sprawl（代理蔓延）**：据 Elastic 援引 Gartner 预测，到 2028 年大型 Fortune 500 企业平均可能运行超 15 万个 Agent（从 2025 年不足 15 个激增），但目前仅 13% 的组织认为自己具备合适的 Agent 治理体系。对企业而言，先收敛入口和控制面，已不是审美偏好，而是治理刚需。

---

## 三、收敛之后的共识架构：到底收敛成了什么？

对比 LangChain、Anthropic、OpenAI、Claude Code 与 Manus 在 2025–2026 年的演进路线，业界并没有退回到「一个光杆 Prompt 解决一切」，而是高度收敛到了一套**三层解耦的标准架构**：

### 第一层：极少数「重型主 Agent」（Unified Orchestrator / AI Teammate）

- **产品形态**：对外只暴露 1 个主 Agent + Projects（如 Notion / Claude Code 的演进方向），或按核心工作域收口为 2–3 个大 Agent（如 LangChain 内部收敛至 ~3 个）。
- **核心职责**：承接端到端目标、持有连续上下文与用户/项目级作用域记忆，并在编排层扮演 Google 论文中所说的 **Centralized Validation Bottleneck（中心校验瓶颈）**，把错误放大倍数压低在可控范围内。

### 第二层：用「Skills」替代「定制小 Bot」（渐进式能力披露）

这是过去一年推动 Agent 收敛最关键的工程原语创新：

- **Anthropic Agent Skills**（2025 年 10 月发布，后捐赠至 Agentic AI Foundation）：在 [《Equipping agents for the real world with Agent Skills》](https://www.anthropic.com/research/equipping-agents-for-the-real-world-with-agent-skills) 中，Anthropic 明确提出**「不再为每个用例打造碎片化的定制 Agent，而是用可组合的 Skills 将通用 Agent 动态专业化」**。每个 Skill 是一个包含 `SKILL.md`、脚本与参考资料的目录，采用**三级渐进式披露（Progressive Disclosure）**：启动时仅把极轻量的 `name` 与 `description` 注入系统提示；命中任务时读取 `SKILL.md` 正文；需要细节时再按需读取目录内附带文档。
- **LangChain Deep Agents**：LangChain 在 2026 年 1 月发布的 [《Building Multi-Agent Applications with Deep Agents》](https://blog.langchain.com/building-multi-agent-applications-with-deep-agents/) 与 [《Using skills with Deep Agents》](https://blog.langchain.com/using-skills-with-deep-agents/) 中，同样把 **Skills** 与 **Subagents** 并列为两大一等原语——过去需要单独新建一个小 Bot 的场景（写特定格式文档、跑特定数据分析、走固定运维 SOP），现在全部下沉为挂载在主 Agent 上的一个 Skill。

### 第三层：后台按需拉起的「隐形 Subagents / Workstreams」

收敛并不消灭子 Agent，而是**把子 Agent 从「用户可见的聊天对象」降维为「主 Agent 的上下文隔离工具」**：

- **上下文防污染（防进入 Dumb Zone）**：LangChain Deep Agents 甚至内置了一个与主 Agent 提示、工具、模型完全一致的 `general-purpose` subagent——它不是为了「角色分工」，而是纯粹为了**隔离探索噪声**：让子 Agent 在独立窗口里跑完 20 次搜索或读文件，只把精炼结论交回主 Agent，防止主上下文被中间过程塞爆、触发 Chroma/HumanLayer 所指出的 context rot / dumb zone。
- **Manager Pattern 优先于 Peer Handoffs**：OpenAI 在 [《A Practical Guide to Building AI Agents》](https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/) 中明确建议：**先最大化单个 Agent 的能力**（优先用带策略变量的 Prompt Templates 而非拆分多个 Agent）；确需拆分时，优先采用 **Manager Pattern（主控把专家 Agent 当作工具调用）**，而非去中心化的 Peer-to-Peer Handoffs，因为主控能始终握住全局状态与最终输出质量。
- **与 Factory 路线的统一**：回头再看 Factory 的「人均 200 个 Agent」，员工并不是在聊天窗口里同时伺候 200 个 Bot，而是把目标交给统一的 **Workstreams Harness**，由后台自动派生、协作、回收短生命周期执行单元。也就是说，**LangChain 讲的是「前台产品与交互抽象的收敛」，Factory 展示的是「后台自动化流水线的弹性并发」**，二者在同一分层架构中完全兼容。

---

## 四、反方与红线：为什么 LangChain 停在 3 个，而不是合并成 1 个？

在 Harrison Chase 的讨论串里，被追问最多的问题就是：**「既然从几十个收敛到了 3 个，为什么不干脆合并成 1 个？」** 结合业界实践与安全工程视角，存在 **4 条绝对不能盲目收敛的硬边界**：

1. **权限与爆炸半径边界（Least Privilege & Blast Radius）**
   这是生产环境中保留多个独立 Agent 的头号理由。一个既要读取外部不可信输入（陌生人邮件、公网网页、第三方 Issue），又拥有内部写权限（改写 CRM、合并代码、触发生产发布）的超级大 Agent，只需要一次 Prompt Injection 就能造成严重事故。把「读不可信输入/草拟方案」与「高危写入/对外发布」切分在权限隔离的不同 Agent 或审批边界中，是不可妥协的安全底线。
2. **对抗性校验与防作弊隔离（Adversarial Verification）**
   Anthropic 与数学家 David Jordan 公布的 [Lean 形式化工程套件](https://www.anthropic.com/research/tools-for-a-golden-library) 提供了教科书级范例：为了防止模型在证明写不出来时悄悄弱化定理条件「偷改命题」，系统强制拆分为四个信息隔离的角色——Cataloger 持有对 Author 不可见的 held-back tests，Author 进入证明阶段即锁定命题，Referee 主动植入错误（planted errors）反测测试集，Auditor 独立扫描内核逃逸与隐蔽缺陷。**凡是需要「出题人、答题人、阅卷人」信息隔离的场景，绝不能合并到同一个上下文里。**
3. **广度并行与超窗信息压缩（Breadth-First Exploration）**
   Anthropic Research（+90.2%）与 Google Finance-Agent（+80.9%）均已证实：当任务可以自然拆分为多个互不依赖的子方向、且总信息量远超单一上下文窗口时，采用「Lead Orchestrator + 并行 Subagents」做并发检索与信息压缩，是单 Agent 串行循环无法替代的。
4. **数据域、记忆作用域与独立 Eval 集（Data Boundary & Eval Isolation）**
   不同业务域如果有着截然不同的数据访问边界、用户群与评估集（Eval Set），强行塞进一个巨型 System Prompt 只会把「多 Bot 混乱」搬家成「单 Prompt 巨石混乱」——改一条指令导致另一条业务线回归，且无法独立回归评测。

---

## 五、给工程团队的 5 条可执行收敛准则

综合上述案例与定量规律，团队在 2026–2027 年规划或重构 Agent 系统时，可直接对照以下决策矩阵与落地步骤：

| 场景特征 | 推荐架构 | 代表参考 |
| --- | --- | --- |
| 日常知识协作、研发编码、强上下文连续、工具边界清晰 | **单主 Agent + Skills（渐进式披露）+ 记忆作用域** | Claude Code Projects、LangChain AI Teammate、Manus |
| 需大量检索/读码/试错但最终仍需统一决策收口 | **主 Agent + 按需拉起的隐形 Subagents（Manager Pattern）** | LangChain Deep Agents、OpenAI Manager Pattern |
| 广度并行调研、多源信息聚合、明显超出单上下文窗口 | **Centralized Orchestrator + 并行 Subagents** | Anthropic Multi-Agent Research（注意 15× Token 成本） |
| 存在不可信输入 vs 高危写操作、或需防作弊对抗校验 | **按权限/信息隔离边界硬拆为独立 Agent** | Anthropic Lean 四角色套件、安全隔离双 Agent |

**落地五步法：**

1. **默认从 1 个主 Agent 起步**：先榨干最新基础模型原生能力 + 清晰的仓库/组织文档，遵循 Boris Cherny 的「先删后加」原则，移除为旧模型打补丁的冗余脚手架与零散小 Bot。
2. **用 Skill 替代「功能型小 Bot」**：凡是「同一套权限边界、只是流程/规范不同」的需求，一律写成按需加载的 `SKILL.md`，不要为每个 SOP 单独新建一个 Bot。
3. **用隐形 Subagent 解决上下文膨胀，而不是给用户增加入口**：只在需要隔离中间工具噪声或真正可并行的广度搜索时，由主 Agent 后台派生 Subagent，并坚持中心汇总校验。
4. **只按「权限边界、对抗隔离、数据/Eval 域」决定保留几个独立 Agent**：这也是绝大多数中型团队最终自然收敛到 **1–3 个核心 Agent** 的根本原因。
5. **用三项硬指标守住收敛质量**：监控 **端到端 Eval 通过率**、**KV-Cache 命中率** 与 **单位任务 Token 成本**；任何一次「打算再拆一个新 Agent」的提案，都应先用这三项指标证明它确实跑赢「给现有主 Agent 加一个 Skill」。

---

## 参考资料

- Harrison Chase（`@hwchase17`）：[LangChain 内部从大量小 Bot 收敛为 ~3 个大型 Agent](https://x.com/hwchase17/status/2135800887230726202)、[LangSmith Managed Agents — AI Teammate 模板发布](https://x.com/hwchase17/status/2135799681909457259)
- Nicholas Charriere（`@nichochar`）：[Multiple bots was the wrong abstraction](https://x.com/nichochar/status/2135422710687912266)
- Boris Cherny（`@bcherny`）：[Claude Code 2026 年末工作流长串](https://x.com/bcherny/status/2135821781680509089)、[关于删减旧 CLAUDE.md 与脚手架的回复](https://x.com/bcherny/status/2135852965693190250)
- Eno Reyes（`@EnoReyes`）：[Factory 过去 30 天公司级 Harness 运行数据](https://x.com/EnoReyes/status/2135783775871349133)
- Walden Yan（Cognition）：[Don't Build Multi-Agents](https://cognition.ai/blog/dont-build-multi-agents)（2025-06-12）
- Yubin Kim & Xin Liu（Google Research）：[Towards a science of scaling agent systems: When and why agent systems work](https://research.google/blog/towards-a-science-of-scaling-agent-systems-when-and-why-agent-systems-work/)（[arXiv:2512.08296](https://arxiv.org/abs/2512.08296)，2026-01-28）
- Mert Cemri et al.（UC Berkeley）：[Why Do Multi-Agent LLM Systems Fail? (MAST)](https://arxiv.org/abs/2503.13657)（2025）
- Anthropic：[How we built our multi-agent research system](https://www.anthropic.com/research/multi-agent-research-system)（2025-06-13）、[Equipping agents for the real world with Agent Skills](https://www.anthropic.com/research/equipping-agents-for-the-real-world-with-agent-skills)（2025-10-16）、[Tools for building a golden library for all of mathematics](https://www.anthropic.com/research/tools-for-a-golden-library)（2026-12-24）
- LangChain：[Building Multi-Agent Applications with Deep Agents](https://blog.langchain.com/building-multi-agent-applications-with-deep-agents/)（2026-01-21）、[Using skills with Deep Agents](https://blog.langchain.com/using-skills-with-deep-agents/)
- OpenAI：[A Practical Guide to Building AI Agents](https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/)
- Manus：[Context Engineering for AI Agents: Lessons from Building Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)

## 延伸讨论

- [Issue #26：agent 架构延伸讨论](https://github.com/gnawux/agentic-log/issues/26)

### Issue #26：agent 架构延伸讨论 讨论整理

- **提问**（[issue 正文](https://github.com/gnawux/agentic-log/issues/26)）：是否存在这样的趋势——Agent 先与个人电脑解耦跑到云端，再与人解耦，多 Agent 组成对应人类团队的「服务平台」，与前几年的 Platform Engineering 呼应？社区有无类似讨论？
- **回答一**（[评论](https://github.com/gnawux/agentic-log/issues/26#issuecomment-8059248249)）：这是 2026 年社区的一条明确主线。
  - **本机 → 云端后台 Agent**：[Ona](https://ona.com/guides/background-agents) 把演进划为 Code assistants → Background agents → Software factory；[Stripe Minions](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents) 每周合并 1,000+ 个由 Minion 编写、人工 review 的 PR。
  - **与个人 1:1 解耦**：[PlatformEngineering.org 的四级成熟度](https://platformengineering.org/blog/from-idp-to-aep)为 Human in the loop → on the loop → as orchestrator → fully autonomous；[Martin Fowler 站点 Kief Morris](https://martinfowler.com/articles/exploring-gen-ai/humans-and-agents.html) 讨论 why/how loop 与 Harness。
  - **与平台工程汇流为「From IDP to AEP」**：调研中规模化的第一瓶颈是平台就绪度 27%，而非模型能力（[Why platform teams are building AEPs now](https://platformengineering.org/blog/why-platform-teams-are-building-agentic-engineering-platforms-now)）；原文引述 “Buying a model is a procurement task. Making agents usable at scale is platform engineering.” 并呼应 [Team Topologies](https://handsonarchitects.com/blog/2026/team-topologies-ai-harness-cognitive-load/)。
  - 与原文「多 Agent 架构收敛」是同一趋势的上下两半：交互层向少数统一编排面收敛，底座层向平台工程托管的共享运行时下沉。
  - **三条现实约束**：Agent 独立身份与追责（25% 借用人类凭证、12% 共用 service account、18% 说不清如何管 Agent 身份，见 [Agent-first IDP](https://platformengineering.org/blog/agent-first-idp-how-big-tech-and-the-clouds-are-preparing-platforms-for-agents)）；Validation Loop（35% 仍逐行人工审 diff）；没有成熟 IDP 就建不出 AEP。
- **追问**（[评论](https://github.com/gnawux/agentic-log/issues/26#issuecomment-8059450743)）：有没有类似 OOP、Actor、Event-driven 那样的「多 Agent 架构范式」？
- **回答二**（[评论](https://github.com/gnawux/agentic-log/issues/26#issuecomment-8059508318)）：
  - **底层运行时**对应四类经典模型：事件驱动 Actor（[AutoGen v0.4 Core](https://www.microsoft.com/en-us/research/blog/autogen-v0-4-reimagining-the-foundation-of-agentic-ai-for-scale-extensibility-and-robustness/)）、BSP/Pregel 图状态机（[LangGraph Runtime](https://docs.langchain.com/oss/python/langgraph/pregel)）、Durable Execution（[Temporal](https://temporal.io/blog/the-durable-execution-behind-always-on-agents) / Restate / DBOS）、Blackboard/Tuple Space（[arXiv:2510.01285](https://arxiv.org/abs/2510.01285)）。
  - **上层协作拓扑**收敛为五种模式：Sequential/Pipeline、Concurrent Fan-out/Fan-in、Orchestrator-Workers/Hierarchical、Handoff/Swarm、Group Chat/Evaluator-Optimizer（[Azure](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns) 与 [Google Cloud](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system) 架构中心的模式词表）。
  - **与传统分布式范式的三个分水岭**：IPC 是有损上下文压缩；「确定性骨架 + 概率性节点」；容错从防宕机扩展到防幻觉与防越权。
