---
title: "代码图谱引擎真能帮 Coding Agent 省 Token 吗？论文证据、基准真相与 Working Copy 工程实践深度调研"
date: "2026-12-25 11:08"
category: "深度汇总"
tags:
  - "Agentic"
  - "Code Graph"
  - "MCP"
  - "LSP"
  - "SpannerCG"
  - "Context Engineering"
summary: "从 Google Cloud 开源代码图谱 MCP 服务器 SpannerCG 出发，结合 RepoGraph、LocAgent、CodexGraph 等顶会论文与 2025–2026 年多项受控基准（Cursor、Rodion Kazennov 664 次运行、Nikita Rybalchenko 936 次运行、Blackwell Systems LSP 实测、Asim Hussain 30 次回放），系统回答代码图谱与工作区结构理解究竟在什么条件下省 Token、何时反而更贵，以及静态图谱、本地增量图、LSP 与混合检索的工程选型边界。"
---

2026 年 12 月下旬，Google Cloud 在 MIT 协议下开源了基于 Cloud Spanner 的共享代码图谱 MCP 服务器 **SpannerCG**，官方 A/B 测试称在大规模多文件仓库中可帮助 Coding Agent 减少最高 **50% Token 消耗**与 **65% 工具调用**。这引发了一个非常自然、也极具工程价值的追问（来自 [Issue #22](https://github.com/gnawux/agentic-log/issues/22)）：

> 直觉上说，Coding Agent 缺乏对代码全局的掌握会导致大量 `grep` / `sed` 盲扫浪费；如果能高效理解代码结构与本地 working copy，理应显著提升 Token 效率——真实情况真是如此吗？学术界论文和一线工程实践给出了什么结论？

结合 2024–2026 年的顶会论文与多组公开受控基准，答案并非简单的“是”或“否”，而是**直觉只对了一半**：

- **在“多跳调用链、影响半径（blast radius）、同名符号消歧、跨文件重构”等结构型任务上，代码图谱与 LSP 确实能带来数量级的 Token 节省与显著的准确率跃升**；
- **但在“小仓库、单点精确查找、强模型常规开发”以及“工具设计不当或缺乏强制路由”的场景下，代码图谱往往省不到钱，甚至因为固定 schema 开销、冗余子图返回或查询重试而更贵**；
- **更重要的是，静态代码图谱天然面临 working copy（本地未提交改动）新鲜度撕裂问题**——一旦图谱给出过期行号或漏掉刚写的新函数，Agent 就会失去信任并退回 `grep`。

下面从**学术论文结论**、**2025–2026 一线受控基准**、**Working Copy 与四大技术路线对比**以及**工程落地决策矩阵**四个维度展开系统梳理。

---

## 一、先看学术界怎么说：图结构提升准确率，但未必自动省 Token

过去两年，软件工程与 LLM Agent 顶会（ICLR、ACL 等）围绕“仓库级代码图谱（Repository-level Code Graph）”产出了多篇代表性工作。把它们的实验数据放在一起看，会发现一个常被营销文案忽略的事实：**学术界最稳健的结论是“图谱提升定位与修复准确率”，但在 Token 成本上出现了明显分化**。

### 1. RepoGraph（ICLR 2025）：一致涨点，但平均 Token 消耗小幅上升

UIUC 与腾讯 AI Seattle Lab 提出的 **RepoGraph**（[arXiv:2410.14684](https://arxiv.org/abs/2410.14684)）将代码仓库构建为行级（line-level）定义与引用图，作为即插即用模块接入四类开源框架并在 SWE-bench Lite 上评测。结果显示，**所有框架的解决率（resolve rate）均获得一致提升，但平均每条轨迹的 Token 消耗和美元成本反而略有增加**：

| 框架（模型） | 基线解决率 → 接入 RepoGraph | 基线平均 Tokens → 接入 RepoGraph | 平均成本变化 |
| --- | --- | --- | --- |
| RAG（GPT-4） | 2.67% → **5.33%** | 11,736 → 15,439 | $0.13 → $0.17 |
| Agentless（GPT-4o） | 27.33% → **29.67%** | 42,376 → 47,323 | $0.34 → $0.39 |
| AutoCodeRover（GPT-4） | 19.00% → **21.33%** | 38,663 → 45,112 | $0.45 → $0.58 |
| SWE-agent（GPT-4o） | 18.33% → **20.33%** | 498,346 → 518,792 | $2.53 → $2.69 |

这说明 RepoGraph 提供的结构上下文让模型能看到更多关键跨文件依赖、把原来解不出的题解出来，但它本质上是**用略高的上下文投入换取更高的任务成功率**，而不是直接砍掉 Token。

### 2. CodexGraph（NUS & 阿里，2024–2026）：暴露“自由图查询”反增 Token 的机制

**CodexGraph**（[arXiv:2408.03910](https://arxiv.org/abs/2408.03910)）将代码库导入图数据库，让 LLM Agent 直接编写图查询语句（如 Cypher）做结构化检索。论文在第 5 节的成本对比（Table 2，GPT-4o）中非常坦诚地指出了一个反直觉结果——**CodexGraph 显著增加了 Token 消耗**：

| 方法 | CrossCodeEval Lite (Python) | SWE-bench Lite | EvoCodeBench |
| --- | --- | --- | --- |
| BM25 | 1.47k | 14.76k | — |
| AutoCodeRover | 10.74k | 76.01k | 21.41k |
| **CodexGraph** | **22.16k** | **102.25k** | **24.49k** |

论文直接给出了两个根因：
1. **图查询返回长度不可控**：一条宽泛的图查询可能瞬间吐出海量节点与代码片段，污染上下文；
2. **查询语法错误导致重试循环**：模型生成不可执行的图查询时，会陷入多轮纠错死循环。

这为后来的工程实践敲响了警钟：**不要把通用图查询语言直接暴露给 Agent，而应封装成输出有界、语义清晰的高层原语（如 `callers`、`blast_radius`、`explore`）**。

### 3. LocAgent（ACL 2025）：图谱真正的降本红利来自“以图补智”

耶鲁、USC 等团队提出的 **LocAgent**（[arXiv:2503.09089](https://arxiv.org/abs/2503.09089)）将仓库解析为包含文件、类、函数节点及导入、调用、继承边的轻量有向异构图，为 Agent 提供简洁的图搜索与多跳遍历工具。其最核心的发现是：
- 结合有向异构图后，经过微调的 **Qwen-2.5-Coder-Instruct-32B** 在文件级代码定位上达到最高 **92.7%** 准确率，下游 GitHub Issue 解决率（Pass@10）提升 **12%**；
- 凭借更小的模型即可逼近闭源前沿模型的定位效果，整体推理成本下降约 **86%**。

学术界的三篇代表作拼出了第一块关键拼图：**代码图谱并非让强模型“自动少读字”，它的核心价值在于提升结构推理准确率，并让较小/较便宜的模型也能具备原本只有旗舰模型才有的全局导航能力**。

---

## 二、2025–2026 工程实测：决定省钱还是亏钱的四个硬变量

相比偏静态评测集的学术论文，2025–2026 年一线工程师在真实大型仓库与真实 Agent Harness（Claude Code、Copilot、Cursor 等）上跑出了多组高样本量的受控 A/B 实验，把“什么时候真省 Token、什么时候反而更贵”拆解得极为透彻。

### 变量 1：任务类型——简单查找打平，影响半径任务 `grep` 崩盘

Nikita Rybalchenko 在约 40 万行、Python + TypeScript 混合架构的 `apache/superset` 仓库上做了 **936 次受控实验**（固定 Claude Code + 3 档模型 Haiku/Sonnet/Opus × 3 随机种子 × 26 项任务，仅替换上下文 MCP 服务器：[grep vs graph vs LSP, 936 runs](https://dev.to/neko1313_4/how-much-does-context-cost-an-ai-coding-agent-grep-vs-graph-vs-lsp-measured-across-936-runs-33m8)）。结果在两类任务间发生了剧烈反转：

**场景 A：20 项单点精确查找（“X 定义在哪 / X 继承自谁”）**

| 工具路线 | 准确率 | 完成率 | 平均 Tokens | 工具调用次数 | 单任务成本 | 耗时 |
| --- | --- | --- | --- | --- | --- | --- |
| `filesystem`（grep + read） | 0.97 | 100% | 1,780 | 10 | $0.063 | 43s |
| `graphlens`（结构图） | 0.98 | 100% | 690 | 3 | $0.038 | 13s |
| `serena`（LSP） | 0.99 | 100% | 402 | 3 | $0.031 | 20s |
| `codegraph`（代码图） | 0.99 | 100% | 372 | 1 | $0.022 | 10s |

简单查找中，四者准确率在统计学上无显著差异（Friedman χ² = 0.40），结构工具仅胜在约 2–3× 的轮次与成本缩减。

**场景 B：6 项高难度结构任务（“评估修改签名的爆炸半径 / 找出全部覆写 / 同名重载消歧”）**

| 工具路线 | 准确率 | 完成率 | 平均 Tokens | 工具调用次数 | 单任务成本 | 耗时 |
| --- | --- | --- | --- | --- | --- | --- |
| `filesystem`（grep + read） | **0.71** | **83%** | **12,596** | **27** | **$0.424** | **165s** |
| `graphlens`（结构图） | 0.84 | 100% | 748 | 1 | **$0.018** | **9s** |
| `serena`（LSP） | 0.85 | 98% | 1,368 | 5 | $0.065 | 29s |
| `codegraph`（代码图） | **0.93** | 100% | 1,114 | 2 | $0.036 | 16s |

一旦进入影响半径分析或同名符号消歧，`grep` 彻底陷入噪声泥潭：平均需要 **27 次往返**，17% 的运行直接撞上 50 轮上限而失败，准确率跌至 **0.71**，成本比结构化工具高出 **6–24 倍**、耗时慢 **6–18 倍**。由于多轮对话每轮都会重传历史上下文，**减少往返轮次（round-trips）才是结构工具省 Token 的核心物理机制**。

### 变量 2：仓库规模 × 模型能力——弱模型配大仓库赚翻，强模型配小仓库反亏

Rodion Kazennov 在 2026 年 10 月发表了一项极具说服力的 **664 次受控实验**（[Where a code graph pays off: big repositories, small models](https://allkeep.org/en/lab/when-a-code-graph-pays-off)），对比 `codebase-memory-mcp` 与 `grep` 在小（1.6k 节点）、中（25k 节点）、大（Kubernetes 146k 节点、VS Code 219k 节点）三档仓库以及 Haiku 4.5 / Sonnet 5 / Opus 5.5 三档模型下的等价 Token 成本比（`tokenEquiv`，已计入 1.25× 缓存写入与 0.1× 缓存读取；**< 1 表示图谱更省，> 1 表示图谱更贵**）：

| 模型 | 仓库规模 | 结构型问题成本比（图/grep） | 精确查找成本比（图/grep） |
| --- | --- | --- | --- |
| Haiku 4.5 | 小（1.6k 节点） | 0.88（准确率反降：13/24 vs 19/24） | 0.92 |
| Haiku 4.5 | 中（25k 节点） | 0.61 | 0.96 |
| **Haiku 4.5** | **大（146k / 219k）** | **0.29**（47k vs 209k/正确解，p = 0.006） | 1.01 |
| Sonnet 5 | 小 | **1.51（贵 51%）** | **1.42（贵 42%）** |
| Sonnet 5 | 中 | 0.94 | 1.14 |
| Sonnet 5 | 大 | **0.74**（准确率 32/32 vs 28/32） | 1.13 |
| Opus 5.5 | 大 | **0.97**（准确率 12/12 vs 12/12） | — |

这组数据揭示了一个极其锋利的真相：
1. **固定工具税（Fixed Schema Tax）**：代码图谱 MCP 的工具定义与路由规则会给**每一次模型调用**叠加 `1.56k`（Haiku）至 `2.07k`（Sonnet / Opus）的固定 prompt Token 开销；
2. **小仓库永不回本**：在小仓库里 `grep` 本身就只需几轮，固定工具税直接把图谱拖进负收益区（Sonnet 贵 42%–51%）；
3. **强模型边际收益骤减**：在 Kubernetes / VS Code 上，Haiku 用 `grep` 中位数需要 20–22 轮（最差一道影响面题跑了 114 轮、烧掉 471k `tokenEquiv`），接图谱后压到 4–5 轮、耗时从 157s 降到 71s；而 Opus 5.5 即使只用 `grep` 也只需要 4–5 轮，图谱省不出多余轮次，最终几乎打平（`0.97`）。

### 变量 3：Agent 的“Bash/grep 肌肉记忆”与真实回放噪声

2026 年 12 月 16 日，Asim Hussain 用真实多代理开发流水线做了 **30 次完整 A/B 回放实验**（花费约 $81，测试代码图谱工具 Gortex 在 1,350 文件、39.7 万条边仓库上的实际账单：[Does a code graph save tokens?](https://asim.dev/wire/does-a-code-graph-make-my-agents-cheaper/)），泼了一盆非常清醒的冷水：
- **Prompt 几乎叫不动图谱**：仅在提示词中说明“代码图谱可用”时，41 次本应查图谱的符号查询里，**0% 调用了图谱**，41 次全走了 `grep`；即使升级为强硬指令，图谱使用率也仅升至 **17%**（6/36）。
- **绝大多数工具调用藏在 `Bash` 里**：全量约 1,200 次工具调用中，**1,025 次都是 `Bash`**（`sed` + `git diff` + `grep` 串在一行命令里），专用的 `Grep`/`Glob` 工具调用次数为 0——因此只拦截 `Grep` 工具的 Pre-tool Hook 根本拦不住。
- **强行解析 Bash 拦截后，收益仍淹没在方差里**：在花费精力用 `unbash` 解析器强行把 `grep` 改道到图谱后，Planning 阶段前两次对比便宜了 24%，后两次却贵了 50%，**4 次平均反而贵了 7%**。原因在于每次拒绝 `grep` 本身消耗一轮，而 Explore 子代理“决定多读几个文件”的随机方差（$3.79 到 $7.65，90 次到 148 次调用）远大于图谱带来的局部节省。

### 变量 4：索引构建的隐藏成本与超线性膨胀

Kothari 在 2026 年 9 月对小仓（571 文件）与大仓（28,107 文件）实测了多种本地代码图谱工具的冷构建成本（[Grep vs CodeGraph vs graphify vs codebase-memory](https://kotharitechnotrick.com/grep-vs-codegraph-vs-graphify-vs-codebase-memory-mcp-a-real-token-cost-benchmark-for-ai-coding-agents/)）：

| 工具 | Repo A（571 文件） | Repo B（28,107 文件） | 扩展特性与踩坑 |
| --- | --- | --- | --- |
| `grep` | 0s | 0s | 零索引，恒定可用 |
| CodeGraph | 51.5s · 33.2 MB | **2h 56m · 1.7 GB** | 文件数增 49×、耗时增 ~205×（超线性），首跑静默崩溃遗留锁文件 |
| graphify | 46.8s · 12 MB | 36m 59s · 1.5 GB | 接近线性，但生成的 587MB 索引超出自身 512MB 默认安全上限导致查询全挂 |
| codebase-memory-mcp | 52.2s · ~223 MB | 8m 33s · 2.3 GB | 首跑卡死 15m 21s 报 worker 错误，重试才成功 |

这也是为什么 Google Cloud 推出 **SpannerCG** 时把核心卖点定在**“平台团队在 CI/CD 集中索引一次，全团队开发者共享只读图谱、免本地构建”**——因为让每个开发者笔记本本地扛起数万文件仓库的全量图谱索引，在工程上非常脆弱。

---

## 三、Working Copy 的硬骨头：四大代码理解路线全景对比

你提到一个非常精准的痛点：**不仅要理解代码结构，还要高效理解 working copy（本地工作区未提交的实时改动）**。这恰恰是当前代码图谱生态最容易翻车的地方——Agent 正在高频改代码，静态图谱却停留在上一次 `git commit` 或上一次 CI 同步。

正如社区工程师（如 `@zzetorg`）对 SpannerCG 的批评以及本地图谱工具（如 CodeGraph 的文件锁竞争、旧 DB 句柄不同步、切分支后索引滞后等真实 Issue）所反映的：**一旦图谱返回过期的行号、漏掉刚新增的方法，模型只需踩坑一两次，就会对图谱彻底丧失信任并退回 `grep`**。

目前业界围绕“代码结构 + Working Copy 理解”已经分化出四条成熟路线，它们对 working copy 的处理能力截然不同：

| 技术路线 | 代表项目 | Working Copy 实时性 | 核心优势 | 核心短板 |
| --- | --- | --- | --- | --- |
| **1. 中心化共享静态图谱（CI/CD + SCIP）** | **SpannerCG**（Google Cloud，MIT） | **弱**（反映最近一次同步提交，不含未提交改动） | 团队级一次索引、跨仓库零检出影响半径分析、支持 `--scip` 编译器级精确引用；官方 A/B 最高省 50% Token / 65% 工具调用 | 无法感知本地脏工作区；需要云数据库或本地 Docker Spanner Omni |
| **2. 本地增量图谱 / 仓库地图（Tree-sitter + Watcher）** | **Aider RepoMap**、**CodeGraph**、**XERJ**（Rust 单二进制） | **中强**（文件 watcher 约 1 秒延迟增量重算，或按需 Tree-sitter 解析） | 无需云端依赖；Aider 用 Tree-sitter + PageRank 按 Token 预算动态裁剪全局骨架；CodeGraph 在返回源码前校验文件 mtime/字节避免错行；XERJ 主打亚毫秒级本地混合检索 | Tree-sitter 偏语法级，跨文件动态分派/泛型引用精度弱于编译器；超大仓首次全量索引重，守护进程偶发锁/同步 Bug |
| **3. 实时 LSP（Language Server Protocol）** | **Serena MCP**、**Claude Code LSP**、**Blackwell `agent-lsp`** | **极强（原生实时）**——直接挂载编译器/语言服务器内存态，编辑后立即感知未提交改动与诊断错误 | 编译器级精确定义/引用/调用层次 + 结构化重命名；Blackwell Systems 实测 4 个代码库（15K–319K 行）节省 **5×–34×** 上下文输入（319K 行 Consul 达 34×；24 文件函数重命名 `rename_symbol` 仅 342 字节 vs `grep` 492,954 字节，差 **1,441×**） | 强依赖每种语言的独立 Language Server 启动与内存占用，跨语言边界（如 Python API ↔ TS 前端）和未检出仓库无能为力 |
| **4. Agentic `grep` + 自研语义向量检索** | **Cursor**（自研嵌入模型）、早期 **Claude Code** | **强**（`grep` 绝对实时，Cursor 增量索引同步工作区） | 零语法/语言限制；Cursor（2025-11）基于 Agent 真实搜索轨迹训练嵌入模型，离线问答准确率平均提升 **12.5%**（6.5%–23.5%），千文件以上大仓线上代码留存率 **+2.6%**、不满意追问 **-2.2%** | 语义检索擅长“从自然语言找入口（如鉴权逻辑在哪）”，不保证 100% 穷尽所有调用点 |

可以看到，**“理解全局静态拓扑”与“理解本地 working copy 实时改动”本质上是两个不同时间尺度的需求**：
- **SpannerCG / SCIP 共享图谱**解决的是**宏观、跨仓、历史稳定拓扑**（“改这个底层接口会影响公司哪 5 个微服务？”）；
- **LSP（如 Serena / Claude Code LSP）**与 **Tree-sitter 增量 RepoMap**解决的是**微观、当前仓库、正在编辑的 working copy**（“我刚改完这个函数签名，当前工作区还有哪些调用点报错？”）；
- **`grep` / `rg`** 依然是**精确字面量、日志文本、配置项、动态反射与兜底验证**不可替代的底层基石。

---

## 四、放到整体 Token 账单里看：代码图谱应该排在第几位？

回到触发本次调研的另一半新闻——Paweł J Lisowski 对 **7 天、17,000+ 轮**真实 Coding Agent 日志的审计与改造（2026-12-25 日报）：他在接入 SpannerCG 的同时，实施了另外四项 Harness 级上下文工程改造：
1. 设置 **300k 上下文硬上限**，并在会话空闲 4 分钟、Prompt 缓存仍热时通过 PTY 包装自动注入 `/compact`；
2. Pre-tool Hook 将只读审查/调研子代理**自动降级为只读 Medium 模型**，并禁止重复跑已通过的构建；
3. 重型构建与大 diff 放进隔离 worktree worker，原始日志落盘，**主上下文只回传 ≤25 行摘要**；
4. 接入 SpannerCG 并将全局规则文件压缩至 **3.6KB**；
5. Hook 拦截 `sleep` / 轮询循环与二进制 dump。

最终结果是：峰值上下文从 512k 压到 300k、冷缓存未命中消耗下降 **41%**、单轮平均 Token 下降 **17%**，同时 Prompt 缓存命中率稳在 **96.5%**。

这个案例非常有启发性：**在生产级 Coding Agent 账单里，盲目 `grep` 只是 Token 泄漏的冰山一角，真正烧钱的大头还包括长对话历史滚雪球（缓存失效）、构建/测试原始日志灌进主上下文、用旗舰模型做只读探索以及反复重跑**。代码图谱放进这套上下文工程组合拳里才能发挥最大杠杆，单靠挂一个 MCP 插件很难凭空把总账单腰斩。

---

## 五、给工程团队的务实选型建议

基于以上论文与实证数据，可以总结出四条可直接落地的选型原则：

1. **中小仓库（< 1,000 文件）或主要使用旗舰模型（Opus / 顶配推理模型）时：默认不要急着上重型代码图谱**。保留 `rg`/`grep` + 轻量 LSP（拿到编译诊断和精确跳转）通常更快、更准、且省掉每轮 1.5k–2k 的 MCP schema 固定税。
2. **中大型单仓（数万行至数百万行）高频编码与重构：优先上实时 LSP（如 Claude Code LSP / Serena）或 Tree-sitter 增量图**。LSP 天生吃透 working copy 未提交改动，在“查找全部引用、跨文件重命名、即时类型报错”上几乎没有陈旧风险，Token 压缩比最稳健（5×–34×）。
3. **企业级多仓 / 微服务架构，或大量使用中小模型（Haiku / 开源 32B 级）做调研、代码审查与爆炸半径评估：共享代码图谱（SpannerCG + SCIP 等）极具性价比**。由 CI/CD 集中维护索引，把弱模型 20+ 轮盲扫压缩到 4–5 轮，既省 Token 又大幅压低延迟；但务必在 Prompt/Harness 中明确划分边界——**跨仓拓扑问图谱，当前 working copy 改动问 LSP / `git diff` / `rg`**。
4. **任何代码图谱接入前，先做两件防翻车的事**：
   - **压缩工具面与返回体积**：优先选择把“符号定位 + 调用链 + 源码片段”打包成单次有界返回的工具（减少 round-trips），不要给 Agent 暴露无界的通用图查询语言；
   - **用真实轨迹做多轮 A/B 回放**：不要迷信单次演示或“最高省 50×”的宣传数字，确认 Agent 在你的 Harness 里确实在调用图谱（而不是全走 `Bash` 绕过），并关注缓存命中率与端到端总费用。

---

## 参考资料

- Google Cloud Blog（Charlie Qian & Piyush Mathur，2026-12-18）：[Cut AI coding agent token costs with code graphs on Spanner](https://cloud.google.com/blog/products/databases/cut-ai-coding-agent-token-costs-with-code-graphs-on-spanner) · [SpannerCG GitHub 仓库](https://github.com/cloudspannerecosystem/spannercg)
- Siru Ouyang et al.（ICLR 2025）：[RepoGraph: Enhancing AI Software Engineering with Repository-level Code Graph](https://arxiv.org/abs/2410.14684)
- Zhaoling Chen et al.（ACL 2025）：[LocAgent: Graph-Guided LLM Agents for Code Localization](https://arxiv.org/abs/2503.09089)
- Xiangyan Liu et al.（arXiv:2408.03910）：[CodexGraph: Bridging Large Language Models and Code Repositories via Code Graph Databases](https://arxiv.org/abs/2408.03910)
- Rodion Kazennov（2026-10-01，664 次受控实验）：[Where a code graph pays off: big repositories, small models](https://allkeep.org/en/lab/when-a-code-graph-pays-off)
- Nikita Rybalchenko（936 次受控实验）：[How much does context cost an AI coding agent? grep vs graph vs LSP, measured across 936 runs](https://dev.to/neko1313_4/how-much-does-context-cost-an-ai-coding-agent-grep-vs-graph-vs-lsp-measured-across-936-runs-33m8)
- Blackwell Systems（2026-05）：[We Measured It: LSP Saves AI Agents 5-34x Tokens vs Grep](https://blog.blackwell-systems.com/posts/agent-lsp-token-savings/)
- Cursor Research（Stefan Heule, Emily Jia & Naman Jain，2025-11-06）：[Improving agent with semantic search](https://cursor.com/blog/semsearch)
- Asim Hussain（2026-12-16，30 次 A/B 回放实验）：[Does a code graph save tokens?](https://asim.dev/wire/does-a-code-graph-make-my-agents-cheaper/)
- Kothari（2026-09-22，索引扩展实测）：[Grep vs CodeGraph vs graphify vs codebase-memory AI agent benchmark](https://kotharitechnotrick.com/grep-vs-codegraph-vs-graphify-vs-codebase-memory-mcp-a-real-token-cost-benchmark-for-ai-coding-agents/)
- CodeGraph 文档（Working Copy 监听与防错行机制）：[Keeping the index current](https://firlab.app/codegraph/en/guide/keeping-current)
- XERJ（本地 Rust 替代方案）：[xerj-org/xerj](https://github.com/xerj-org/xerj)
- 本站关联日报：[X Agentic 技术热点日报（2026-12-25）](/posts/2026-12-25-x-agentic-daily)
