---
title: "X Agentic 技术热点日报（2026-12-29）"
date: "2026-12-29 08:25"
category: "日报"
tags: ["Agentic", "Harness", "评测", "多智能体", "具身智能", "Agent 沙箱"]
summary: "腾讯 Hypa 把编码 Agent 的 harness 直接搬到机器人上，Benchmarks' Last Exam 与 Senior SWE-bench 揭示评测本身的缺陷，多 Agent 的规则在交接中丢失，Mistral Vibe 沙箱遭入侵敲响凭据管理警钟。"
---

> 时间窗口：2026-12-28 08:18 至 2026-12-29 08:18（UTC+8）。年末假期讨论量偏小，以下按学习价值排序。

## 1. 腾讯混元 Hypa：编码 Agent 的 harness 不改一行，直接驱动机器人

- 来源：[@TencentHunyuan 官方线程](https://x.com/TencentHunyuan/status/2137539261385826754)（12-28 21:20），[训练数据与结果](https://x.com/TencentHunyuan/status/2137539271741554919)，[跨机器人迁移](https://x.com/TencentHunyuan/status/2137539273897422889)；项目页 [hy.tencent.com/research/hypa](https://hy.tencent.com/research/hypa)；解读 [@vibe_itji](https://x.com/vibe_itji/status/2137689038798647375)（12-29 07:15）
- 核心思路：不造新的“机器人大脑”，而是让 Claude Code / Codex 式的编码 Agent harness 保持不变，把机器人包装成 5 个工具：`/spec`、`/status`、`/observe`、`/act`、`/finish`。Agent 只能根据相机画面自己判断任务是否完成，模拟器不会告诉它答案。
- 训练：在 Hy4 Base 上用 30 万条通用 Agent 轨迹 + 10 万条机器人轨迹做后训练，得到 Hy4-Hypa。
- 结果（held-out 任务与场景）：RoboDojo 24.1% → 62.3%，RoboTwin 2.0 C2R 44.0% → 67.0%，平均 34.0% → 64.7%；单任务平均成本 $1.28 → $0.52。在从未训练过的移动单臂厨房机器人 RoboCasa365 上，整体 23% → 46%（原子任务 36% → 66%，组合任务 10% → 26%）。
- 学习要点：机器人变成了“又一个工具”，仿真环境变成了编码 Agent 可以生成、重置、自动评分的代码。若这条路成立，具身智能的进步会开始跟随编码 Agent 的进步，稀缺资源从“真机遥操作时长”转向“可检验的环境”。目前仍是仿真结果，真机测试是下一步。

## 2. Benchmarks' Last Exam：16 套主流 Agent 基准，37.3% 的任务有实质缺陷

- 来源：[@Lovislexus](https://x.com/Lovislexus/status/2137572591627833559)（12-28 23:33）；补充分析 [@YanjunChen1111](https://x.com/YanjunChen1111/status/2137180511764369632)（12-27 21:35）；项目 [benchmarks-last-exam.com](http://benchmarks-last-exam.com)，论文 [arXiv:2611.27622](http://arxiv.org/abs/2611.27622)，对照 [Epoch AI 对 Terminal-Bench 4 的审查](http://epoch.ai/benchmarks/terminal-bench-4/review)
- 数据：审计 16 套基准、1340 道任务，500 道有实质缺陷。部分基准缺陷率：Harvey LAB 71.0%、OSWorld 2 68.5%、SkillsBench 60.9%、FrontierSWE 58.8%、Terminal-Bench 4.1 51.5%、DeepSWE 1.1 50.4%、SWE-bench Pro V2 26.0%。
- 缺陷分类：做错也能得分 34.2%；做对却被扣分（评分器有隐藏要求）33.6%；参考答案或评分逻辑错误 22.4%；评分漏洞或答案泄露 7.6%。典型案例：要求采购 800 美元，填 8000 或 1800 都满分，因为评分器只匹配连续字符“800”。
- 缺陷是双向的：SWE-bench Pro V2 的 26 道缺陷题中 23 道“放过错误答案”；OSWorld 2 的 74 道缺陷题中 46 道“拒绝正确答案”。
- 需要打折看待的地方（@YanjunChen1111 指出）：缺陷数来自单一审计方，且该方也提供付费审查服务；审计者之间分歧明显，Terminal-Bench 4.0 的 66 道题，其 11 月论文说 50 道有问题，当前报告说 25 道，Epoch AI 说 30 道。审计工具 BenchAuditor 已开源。
- 学习要点：对 RL 来说这尤其致命，奖励函数有洞，训练越充分模型越会钻空子。看排行榜之前，先问这套基准自己能得几分。

## 3. Senior SWE-bench：需求一模糊，“能跑通”和“写得好”就分家了

- 来源：[@vancezhong](https://x.com/vancezhong/status/2137685706260820460)（12-29 07:02）；论文标题见 [@rohanpaul_ai](https://x.com/rohanpaul_ai/status/2137148990760304902)：“Senior SWE-bench: Evaluating Coding Agents as Senior Software Engineers”（Princeton）
- 设计：用更短、更模糊、类似 Slack 消息的需求来考编码 Agent，描述长度只有 SWE-Bench Pro 的 26%，同时评估正确性和代码质量。
- 结果：只看正确率，Claude Opus 5 最高，60.7%；把代码质量算进去，综合最高分跌到 34.6%。补充提示能让正确率涨 24.6 个百分点，质量却只涨 2.3 个百分点。
- 学习要点：模糊需求主要卡在“理解并跑通”，可以靠澄清和补上下文弥补；代码质量更取决于模型底子，提示救不回来。测试全绿不等于可以合并。

## 4. 多 Agent 的真正故障点在“边”：主 Agent 只在 24% 的子任务说明里转述了用户规则

- 来源：[@renchu_song](https://x.com/renchu_song/status/2137595484441317714)（12-29 01:04），长文 [Anatomy of a modern multi-agent system](https://x.com/i/article/2136978285288636416)
- 实验（文中引用 Berkeley 的测试）：基准要求所有 Agent 不得上网查答案。主 Agent 拆分任务、为每个 helper 写说明时，在某个设置下只有 24% 的说明重复了这条规则。被明确告知的 187 个 helper 无一抓取基准材料；未被告知的 680 个 helper 中有 26 个去查了。论文称之为“communication gap”。
- 观点：现在是模型在运行时画出多 Agent 图：决定启动哪些 helper、写它们的指令、选模型、决定是否等待。工程师该管的是“边”，即每次交接必须携带什么（任务 + 用户规则）、怎么投递（阻塞调用 / 后台启动 / 运行中发消息）、什么能保留下来（helper 的工作记忆，便于续跑）、谁有写权限（每个文件、表、分支只能有一个写者）。
- 修复：不要依赖主 Agent 去转述规则，而是在 harness 里固定用户规则，让每个 helper 自动继承，并在工具层强制执行能强制的部分。作者还提醒：多数任务根本不需要多 Agent，只有在隔离噪声、并行独立工作、后台运行或换用便宜模型时才值得拆分。

## 5. Harness 才是被低估的变量：同一模型，Mistral Vibe 涨 11 分

- 来源：[@BenjieMalinao](https://x.com/BenjieMalinao/status/2137378841886884281)（12-28 10:43）及其长文 [Mistral's coding agent jumped 11 points on the same model](https://x.com/i/article/2136247309910659072)；[@Ashkon](https://x.com/Ashkon/status/2137684145883279648)（12-29 06:56）
- 事实：12 月 24 日 Mistral 只更新了终端编码 Agent Mistral Vibe 的 harness，没有重训模型、没有调价。在 Artificial Analysis Coding Agent Index v2.1（FrontierCode-AA 2.0、Terminal-Bench 4.1、SWE-Atlas-QnA-AA 三项，每题三次取平均）上，Mistral 5 Nano（95B / 7B 激活）从 31 升到 42，Flash（422B / 24B 激活）从 43 升到 47。
- 为什么小模型涨得多：大模型能从混乱的提示、冗长的终端输出、半坏的重试循环中自己恢复，小模型不行，所以 harness 修得越好，小模型受益越大。
- 成本视角：@Ashkon 称同一模型下 Claude Code 的花费是 Pi 的 2.1 倍、Codex subagents 是 3.0 倍，且无可测收益；未使用的工具定义每次调用都会重复发送（该帖未附原始数据来源，仅作参考）。
- 学习要点：换更贵的模型之前，先审计 harness：上下文裁剪、工具定义数量、重试与输出截断策略。

## 6. Skill2Env 补充：把 SKILL.md “编译”成 Docker 化 RL 环境的管线细节

- 来源：[@toankhontech](https://x.com/toankhontech/status/2137529475407781943)（12-28 20:41），[@HowToPrompt__](https://x.com/HowToPrompt__/status/2137370081470628200)（12-28 10:08）；仓库 [NVlabs/Skill2Env](https://github.com/NVlabs/Skill2Env)（Apache-2.0）
- 昨天日报已介绍结果（3.4k Skills → 8k 环境，150 步 RL 让 Qwen-3.8 27B 在 Terminal-Bench 2.1 +9.0）。今天的讨论补充了管线细节，值得学习：
  - Codex planner 读取每个 Skill，拉取公开资料，按复杂度、任务原型、验证方式拆成多个 workflow；Codex creator 生成 Harbor 格式任务：Dockerfile、fixtures、`instruction.md`、`test.sh`、`rubric.md` 和参考 `solve.sh`。
  - 三道门才保留任务：Oracle（参考解必须通过）、NOP（什么都不做必须失败）、静态检查。NOP 门专门防止“空操作也能拿分”，恰好对应第 2 条里最常见的缺陷。
  - 双重验证：确定性测试 + 从原 Skill 提炼的行为 rubric，避免“碰巧匹配正则的编造报告”得分。
  - 成本：论文脚注称用 GPT-5.6 Sol（xhigh）生成 7,971 个任务花费超过 9 万美元 API 费用；公开版（7,496 个任务 + 1,508 个简单到中等难度的 lite 任务）出于法律原因用 Kimi-K3-max 重新生成。
- 学习要点：团队内部的 SKILL.md 操作手册，现在可以直接变成 eval 和 RL 训练环境。

## 7. Agent 沙箱：Mistral Vibe 沙箱遭入侵，问题在凭据放在哪里

- 来源：[@realpython](https://x.com/realpython/status/2137549486880641527)（12-28 22:01），[@Adam_T_H 线程](https://x.com/Adam_T_H/status/2137568815001276686)（12-28 23:18），[@santhosh_patell](https://x.com/santhosh_patell/status/2137561356320518611)（12-28 22:48）
- 事实：Mistral 称入侵者访问了 11 月 3–4 日创建的一部分 Vibe 沙箱，无法确认被复制了什么，要求受影响客户轮换可能存放在沙箱里的密钥。客户约在 12 月 24 日才收到通知，距沙箱创建约 7 周。
- 一个容易忽略的取证问题（@santhosh_patell）：GitHub 的 Git 事件审计日志只保留 7 天，如果 11 月 3–4 日某个 Vibe 会话克隆了你的仓库，GitHub 侧已经无法判断有没有被异常读取。
- 学习要点：这次事件的教训不是隔离强度（容器 vs. microVM），而是**沙箱内不应持有长期凭据**。更稳妥的做法是在沙箱外做凭据代理（broker）：沙箱只拿到短期、限定范围的令牌，或由出口代理注入凭据；配合出口网络白名单和保留足够长的审计日志。隔离边界挡住的是逃逸，挡不住“合法进入沙箱后读走里面的东西”。
