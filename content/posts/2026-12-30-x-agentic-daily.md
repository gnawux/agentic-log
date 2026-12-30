---
title: "X Agentic 技术热点日报（2026-12-30）"
date: "2026-12-30 08:21"
category: "日报"
tags: ["Agentic", "评测", "Harness", "多智能体", "Agent 沙箱", "代码审查"]
summary: "量化小模型在 Agent 编码评测中暴露“基准保持率”的盲区，多 Agent harness 成为 2027 年值得重测的扩展维度，子 Agent 被用来模拟真实用户做可用性测试，沙箱基础设施的真正瓶颈在空闲、存储与快照而非冷启动。"
---

> 时间窗口：2026-12-29 08:15 至 2026-12-30 08:15（UTC+8）。年末假期讨论量依然偏小，今天只选 5 个有实质内容的话题，按学习价值排序。

## 1. “保留 98.8% 基准精度”的 4.8GB 模型，做编码 Agent 时 DeepSWE 0/51

- 来源：[@TeksEdge（David Hendrickson）](https://x.com/TeksEdge/status/2137926620811845692)（12-29 23:00）；榜单 [Local LLM Leaderboard（Hugging Face OpenEvals）](https://huggingface.co/spaces/OpenEvals/local-llm-leaderboard)；维护者 [@NielsRogge 的最新更新](https://x.com/NielsRogge/status/2137966646778073178)（12-30 01:39）与 [AutomationBench 预览说明](https://x.com/NielsRogge/status/2137485059288367138)（12-28 17:45）
- 事实：Fermion Research 的 Neutrino-2（26.4B 参数、4.8GB 权重、无风扇 M5 MacBook Air 上 102.1 tok/s、128K 上下文仅占 6.3GB 内存）自报在九项基准上平均保留 98.8% 精度（MATH-500 98.40%、HumanEval+ 93.29%、BFCL 78.06%、GPQA Diamond 78.79%）。但 Local LLM Leaderboard 用 Fermion 自家推理引擎 + Pi 编码 Agent 做独立的 Agent 编码评测：Terminal-Bench 2.1 只有 12.8%，DeepSWE 51 题 0 通过，Local LLM Index 6.4，暂列 97 个模型中的第 91。评测者观察到模型**反复调用同一个工具直到超时**，DeepSWE 被提前终止。
- 量化与能力的关系并不单调：Muse Glimmer 1.5 的 5-bit 量化（UD-Q5_K_XL）在 Terminal-Bench 4.1 上得 34.0，IQ2_XS 只有 14.0，相差 2.4 倍；但 Ora Computing 的 2.5 bpw（8.9GB）与 3.1 bpw（10.7GB）两个量化版本的综合指数几乎相同（73.40 vs 73.35）。
- 榜单 v0.2 的方法改进：每个模型使用其支持的最高推理强度，前 30 名多次评测并给出 95% 置信区间，新增 AutomationBench 预览（62 个模型、300 个真实业务任务，DeepSeek-V4.1-Flash UD-Q2_K_XL 以 65% 领先）。
- 学习要点：单轮问答式基准（数学、HumanEval、函数调用格式）测的是“一步答对”，而 Agent 任务考验的是长程循环里的状态跟踪、识别工具结果并停止重复。作者也提醒，这不等于否定原基准，问题可能出在模型、量化、推理引擎或 harness 集成中的任何一环。他提出的更实用指标值得借鉴：**每个成功任务的耗时、token、无效工具调用次数与能耗**，而不是 tok/s。

## 2. agent = model + harness，那么 multi-agent = agents + 多 Agent harness

- 来源：[@Vtrivedy10（Viv）](https://x.com/Vtrivedy10/status/2138024883179422204)（12-30 05:30）及其回复讨论
- 观点：Bash + 文件系统 + Opus 4.5 这样一个极简 harness 曾让大量任务“突然就能做了”。作者认为 2027 年应该用一个**同样极简的多 Agent harness**把所有评测重跑一遍，例如让 agy、Codex、Claude Code 三个异构 Agent 共享一个 MessageBoard。他预期在受益于搜索和多样性（entropy）的任务上会有收益，而且这条扩展轴一旦被原生 RL 进模型，收益会更大。
- 回复里几条有价值的方法论补充：
  - 必须加**等 token 预算的单 Agent 基线**，否则多 Agent 的收益可能只是花了更多算力（[@Steven_XiangBo](https://x.com/Steven_XiangBo/status/2138055872110825729)、[@snitilf](https://x.com/snitilf/status/2138050572036997224)）。
  - 共享看板可能**降低多样性**：第一个说得过去的方案贴出来后，其他 Agent 会跟风。建议先来一轮互不可见的“盲做”，或者只共享死胡同（[@BIO99_BIO99](https://x.com/BIO99_BIO99/status/2138045559579799910)、[@skigzee](https://x.com/skigzee/status/2138050242490855853)）。
  - 单 Agent 评测永远测不到**交接**：下一个 Agent 继承的是摘要而不是状态，分不清工具错误和计划错误；可以记录每条看板消息的写者和读者，用来定位失败是出在某个 Agent 还是出在交接上（[@atakantech](https://x.com/atakantech/status/2138043521483358548)、[@Brendon_Arch](https://x.com/Brendon_Arch/status/2138064634296848623)）。
- 学习要点：这与昨天“多 Agent 故障出在边上”的讨论呼应。如果要评估多 Agent，至少需要三组对照：单 Agent 同预算、多 Agent 无共享、多 Agent 有共享，并且把交接本身当作可评测的单元。

## 3. 用子 Agent 当“随叫随到的 UAT 小组”：persona study skill

- 来源：[@justalexoki（taoki）](https://x.com/justalexoki/status/2137954436827791531)（12-30 00:50）
- 做法：写了一个 “persona study” skill。主 Agent 生成多个不同的用户画像，派出**对应用一无所知**的子 Agent 像真人一样使用应用，全程记录操作，并回答一组预设问题；最后由主 Agent 汇总审阅全部记录，还会去找子 Agent 自己没提到、但在记录里暴露出来的问题。作者称效果很好，“像随时有一个真实的 UAT（用户验收测试）小组待命”。
- 为什么有效：子 Agent 的**上下文隔离**在这里是优点，不是缺点。它们没有读过代码和设计文档，因此不会带着开发者的“知识诅咒”去用产品，更接近真实新用户；主 Agent 读的是原始操作记录而不只是子 Agent 的结论，可以发现“用户卡住了但自己没意识到”的问题。
- 学习要点：子 Agent 最适合的场景之一，是需要**刻意不共享上下文**的任务，比如可用性测试、文档可读性检查、独立复审。设计时要把“观察记录”和“主观回答”分开收集。

## 4. Agent 沙箱：慢 token 掩盖了糟糕的基础设施，瓶颈在空闲、存储和快照

- 来源：[@rcdexta](https://x.com/rcdexta/status/2138001124267585705)（12-30 03:56），长文 [Not all sandboxes are built equal](https://x.com/i/article/2137992863212609536)（作者在构建 Amber 沙箱平台）
- 核心类比：LLM 生成 token 就像当年的 56k 拨号调制解调器，掩盖了底层机器的种种低效。推理一旦从 50 tok/s 提速到 1000 tok/s 以上，模型 250 毫秒就吐出一条 bash 命令，2 秒的沙箱唤醒或缓慢的文件系统就会占到总耗时的大头。文中也引用了 k3s 作者 Darren Shepherd（@ibuildthecloud）的观点：别迷信冷启动图表，Agent 负载约 99% 时间在空闲。
- 实测数据：在真实仓库修 bug 的编码 Agent 轨迹中，沙箱内实际执行命令只占会话时间的 **3.2%–7.1%**，其余时间都在等模型或等人。按 8 GiB 一个沙箱朴素分配内存，16 个空闲沙箱就能塞满一台 128 GiB 的物理机，而 CPU 负载只有 2%。
- 引用的 ComputeSDK 公开基准（截至 12-29，40 个有完整评分的平台）：突发冷启动类测试中 34 个平台得分 ≥90，看起来差别不大；但一旦克隆真实仓库、装依赖、挂卷、过夜运行，综合得分中位数只有 62.5，只有 8 个平台达到 80。持久卷一项中位数为 0（23 个平台得 0），24 小时稳定运行有 14 个平台得 0，快照保真度（进程、内存、socket、已 unlink 但仍打开的文件能否恢复）有 16 个平台低于 60。
- 文中提到的工程手段：
  - 基于 Firecracker 的常驻暂停小于 1 毫秒、恢复小于 30 毫秒，进程从原指令指针继续执行。
  - 模型思考期间，用 virtio-balloon 的 free-page reporting 把空闲的 guest 内存还给宿主，用 FITRIM 回收镜像里已删除的构建产物（不需要在宿主上挂载不可信的 guest 磁盘）。
  - 用写时复制分叉热状态，并行尝试多个补丁或 RL rollout，速度约为从头启动的 10 倍。
  - 存储方面避开 virtiofs 共享目录：同一硬件上解压 2 万个小文件，块设备后端的 Firecracker 用 2.60 秒，三种 virtiofs 方案要 12.70–41.50 秒。原因是每次元数据查询都要跨一次 guest/host 边界；改用 ext4 on 块设备（宿主侧 XFS reflink + 本地 NVMe），guest 内核可以直接用自己的页缓存回答目录查询。
  - 共享内核的容器沙箱跑 Docker Compose 等嵌套容器会出问题：ComputeSDK 中有 12 个平台的 OCI Boot 得分为 0。
- 学习要点：评估沙箱时，与其看“echo hello 冷启动”，不如看空闲期的内存回收、暂停/快照/分叉的保真度、小文件元数据 I/O、持久卷和嵌套容器能力。这些都是 VMM 与存储栈层面的问题，也是 microVM 路线（Firecracker、Cloud Hypervisor、Dragonball 等）真正的竞争点。文中数据来自作者及其引用的第三方基准，不同平台的结果建议以 ComputeSDK 原始页面为准。

## 5. 代码审查 Agent 的 harness 化与供应链防护：CodeRabbit 假期更新

- 来源：[@krackedEngineer（Hendrik Krack）](https://x.com/krackedEngineer/status/2137959043188556145)（12-30 01:08）
- 要点：CodeRabbit 发布新的 Code Review Harness，称跨文件 bug 检出率提升 70%；CodeRabbit Secure 在 PolinRider 恶意软件活动中标记了 60 多个 PR；新的 Supply Chain Protection 功能监控 2 万多个 npm 和 PyPI 包的安全事件；CodeRabbit Verify 只需一条设置提示就能接入编码 Agent。
- 学习要点：审查 Agent 的提升同样来自 harness，而不只是换模型。跨文件 bug 需要 harness 主动拉取调用方、被调用方和相关测试作为上下文，而不是只看 diff。另一方面，编码 Agent 会大量自动引入依赖，“Agent 写代码，另一个 Agent 在 PR 层检查依赖与恶意代码”正在成为默认组合。以上数字均为厂商自述，帖子未附详细评测方法。
