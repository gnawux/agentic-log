---
title: "从「拼模型」到「拼 Harness 与 Eval」：2026 Agent 工程深度梳理"
date: "2026-12-22 14:50"
category: "深度汇总"
tags: ["Eval", "Harness", "Agentic", "LLM-as-Judge", "Benchmarks", "Engineering"]
summary: "拆解 Wavestone 论文、LangChain 实战复盘、Awesome Evals、Harbor RewardKit 与多套从零搭 Harness 的开源教程，提炼反直觉观点、核心方法论、上手路径与项目清单。"
---

把今天日报里提到的几篇核心文章、论文、课程和开源仓库逐个拆开细读后，最有价值的地方其实不是「Eval 和 Harness 很重要」这类正确废话，而是一批**反直觉的一线工程结论**和**可直接照抄的落地套路**。

## 一、打破「正确废话」的 6 个反直觉观点

1. **换模型之前，先压榨 Harness——推理算力开到最大反而更差**
   - [LangChain 的实战复盘](https://www.langchain.com/blog/improving-deep-agents-with-harness-engineering)里，模型锁死为 `gpt-5.2-codex`，只改 harness（系统提示、工具和中间件），在 Terminal-Bench 2.0（89 个任务）上分数从 **52.8 飙到 66.5**（直接从 30 名开外冲进前 5）。更有意思的是推理档位：全程开 `xhigh` 只拿了 **53.9%**（因为频繁超时），全程 `high` 是 63.6%，最终跑出最高分的是「`xhigh` 规划 → `high` 执行 → `xhigh` 验证」的三明治配置。
   - [learn-harness-engineering](https://github.com/walkinglabs/learn-harness-engineering) 引用的 Anthropic 对照实验也很极端：同一个 Opus 4.5、同一个需求（做一个 2D 复古游戏编辑器），裸跑 20 分钟花 $9 做出来跑不起来；套上 planner + generator + evaluator 的 harness 后跑 6 小时花 $200，做出了真能玩的游戏。

2. **循环写得越复杂，并不代表跑分越高**
   - Wavestone AI Lab 对 11 个主流编码 Agent（含 Claude Code、Codex CLI、Gemini CLI、OpenHands、Aider 等约 400 万行源码）做了源码级研究（[arXiv 2609.00006](https://arxiv.org/abs/2609.00006)）：代码量相差三个数量级，但 **loop 的复杂度与基准分数几乎无关**。[mini-SWE-agent](https://github.com/SWE-agent/mini-swe-agent) 用约 100 行 Python 就实现了全部 7 个子系统，在 SWE-bench Verified 上自报超 74%。生产系统大部分代码其实花在基准不考的东西上（安全、交互、扩展和传输层——比如 OpenCode 约 3/5 的非测试代码都在写客户端）。

3. **生产级 Coding Agent 既不用通用 Agent 框架，也不给代码做向量 RAG**
   - 这 11 个总计约 400 万行的生产系统里，**没有一个**在运行时引入 LangChain、LangGraph、AutoGen 或 CrewAI（连 Gemini CLI 都没用 Google 自家框架），全是用宿主语言的异步原语手写循环。
   - 同样**没有一个**用向量 embedding 检索代码，全靠 `ripgrep`、`tree-sitter`、`glob` 和自动发现的 Markdown 上下文文件（如 `AGENTS.md` / `CLAUDE.md`）。原因很直接：代码有确定性路径和语法树，而且每分钟都在变，embedding 极易过期。

4. **「让 LLM Judge 抓假成功」非常不可靠，Eval 本身也在翻车**
   - [Awesome Evals](https://github.com/benchflow-ai/awesome-evals) 收录的 *False Success* 论文（arXiv 2606.09863）测了 11,755 条轨迹：5 种 LLM judge × 5 种提示策略，在判断 Agent 是否「假装成功」时，tau2-bench 上 AUROC 都不超过 **0.65**，AppWorld 上只有 **0.54**，反而被轻量的 TF-IDF 分类器（约 0.83）吊打。
   - OpenAI 停用 SWE-bench Verified 的重要原因之一，是审计发现约 **59% 的失败来自测试集本身有问题**。评测管线和打分器自己必须被校准，不能盲信。

5. **模型越强，Harness 反而越要「做减法」**
   - [Pi 的设计笔记](https://mariozechner.at/posts/2025-11-30-pi-coding-agent/) 把极简推到极致：系统提示加 4 个工具（`read` / `write` / `edit` / `bash`）合计不到 1,000 tokens，**刻意不做 MCP**（因为一个 Playwright MCP 就有 21 个工具、吃掉 13.7k tokens，Chrome DevTools MCP 吃 18k tokens），改用带 README 的 CLI 工具按需加载。Wavestone 论文也观察到，新版 Codex 的提示词正在不断删掉旧款模型才需要的约束规则。

6. **下一阶段的真瓶颈不是算力，而是「人类注意力」**
   - MiniMax Code 负责人世杰在 [X 帖子](https://x.com/Shijie_MiniMax/status/2134825301356208442) 里一针见血：现在大家都在堆并行 Agent，但同时开十几个的结果是十几个都在等你点「确定 / Yes」。团队为此做的 [Bunny](https://code.minimax.io/docs/bunny/overview) 把角色拆成「助手模型（约 20% 额度，负责拆解、派发和按要求验收）」和「任务模型（80%+，最多并行 20 个独立任务）」，只在合并代码、删数据、登录支付三类高危动作前停下来找人确认。

## 二、核心方法论：Harness 怎么搭，Eval 怎么闭环

### 1. Harness 的 7 个子系统与演化路线（Wavestone 论文）

| 子系统 | 最小可用形态（mini-SWE-agent） | 生产级上限（Claude Code / Codex / OpenHands） |
|---|---|---|
| **Agent Loop** | 单个 bash 工具上的线性 `while` 循环 | 事件溯源日志（OpenHands），支持回放、崩溃恢复、并行批次 |
| **LLM 集成** | 一次 LiteLLM 调用 + Jinja 模板 | 多传输层、缓存控制、按阶段路由推理档位 |
| **工具与动作** | 只有 `bash` | 40+ 类型化工具（超 15 个后延迟加载，Claude Code 省约 40% 初始 token） |
| **记忆与上下文** | 无上限线性历史 | 阈值压缩（如距上限留 13K 缓冲）+ 跨会话持久记忆（取代纯压缩） |
| **安全与权限** | 步数与费用硬上限 | 策略规则 + 审批模型 + 三平台 OS 沙箱（高危规则在 YOLO 下也生效） |
| **多 Agent 编排** | 单 Agent（无编排） | 递归子 Agent（注意：多 Agent token 消耗约为单对话的 15 倍，非广度探索别轻易上） |
| **扩展性** | 简单接口协议 | `SKILL.md`（9/11 系统采用，8 个延迟加载）+ MCP（8/11）+ ACP 协议 |

**几条直接能抄的工程法则：**
- **验证拦截（Verify-on-Stop）**：Agent 最常见的死法是写完代码看一眼就觉得大功告成。LangChain 的 `PreCompletionChecklistMiddleware`、Hermes 的 verify-on-stop guard 和 `learn-claude-code` 的 Goal Loop 都在做同一件事——**在 Agent 准备退出时强制拦截，要求拿出新的测试/验证证据才放行**。
- **防死循环（Doom-Loop Check）**：不用搞复杂算法。LangChain 统计同一文件被编辑超 N 次就提示「换方案」，OpenCode 更简单，只做「连续 3 次相同调用」的计数器。
- **工具按痛点渐进加**：从单个 `bash` 起步，输出常被截断再加 `read`/`write`，搜索费劲再加 `grep`/`glob`，整文件重写费 token 再加 `search_replace`（前沿模型用精确子串替换，弱模型用模糊匹配兜底，绝不依赖行号）。
- **Trace 驱动的 Boosting 改进**（LangChain 做法）：跑完一批任务 → 并行派错误分析 Agent 读失败 trace → 汇总高频根因 → 人工复核（防止对单题过拟合）→ 定向改 prompt 或 middleware → 复跑验证。

### 2. Eval 工程的实操方法论（Awesome Evals + PATTERNS.md + Harbor）

结合 [Awesome Evals PATTERNS.md](https://github.com/benchflow-ai/awesome-evals/blob/main/PATTERNS.md) 和 [Kaggle × Google 5 天评测课](https://www.kaggle.com/5-day-ai-evaluation-intensive-course-with-google)，一套靠谱的 Eval 体系长这样：

1. **错误分析优先（先看坏案例，再定指标）**：抽 20–100 条真实轨迹，由**一位**领域专家只标每条轨迹「最上游的第一个错误」（自由文本）→ 用 LLM 归成 4–8 类 → 人工修订 → 按「频率 × 严重度」排序，为最高频的失败写专项二值（pass/fail）评测。
2. **能硬判绝不软判，软判必须校准**：
   - 确定性检查优先：编译、单测（`FAIL_TO_PASS`）、最终环境/数据库状态哈希比对（如 [τ-bench](https://github.com/sierra-research/tau-bench)）。
   - 必须用 LLM Judge 时：**只用二值判断，不用 1–5 分制**；把专家批注做成 few-shot 样例（critique shadowing）；在留出的人工标注集上算 **TPR 和 TNR**（双双 ≥ 0.9 左右再上线），而不是只看笼统一致率。
3. **结果与轨迹双维度 + 可靠性指标**：
   - 「结果对」不等于「过程安全」（Basis 会计 Agent 案例），需要用轨迹匹配（[agentevals](https://github.com/langchain-ai/agentevals)）或 [OpenTelemetry GenAI 规范](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-agent-spans/) 记录全链路 span 定位首错轮次。
   - 区分 `pass@k`（k 次里成功 1 次，看上限能力）和 `pass^k`（k 次全成功，看生产可靠性）。
4. **防 Reward Hacking**：[Harbor RewardKit](https://docs.harborframework.com/rewardkit/judge-criteria) 用独立 verifier 沙箱让 Agent 碰不到测试脚本，用 `guard = penalize` 防被测输出里夹带针对 judge 的提示注入，并用 `samples = 5` 取中位数降低打分方差。

## 三、可以直接上手的入手点（按投入时间排序）

### 1 小时内：把极简循环跑起来
- 读 Thorsten Ball 的 [How to Build an Agent](https://ampcode.com/notes/how-to-build-an-agent)（不到 400 行 Go，90 行就有对话循环，300 行带 3 个工具）。
- 跟 SWE-bench 团队的 [minimal-agent.com](https://minimal-agent.com/)（约 50 行 Python 起步）并直接读 [mini-SWE-agent 的 `default.py`](https://github.com/SWE-agent/mini-swe-agent)（约 100 行，每步用独立 `subprocess.run` 执行，极易沙箱化）。

### 一个周末：亲手搭带安全、压缩与验证的完整 Harness
- 跟 [Tejas Kumar 的 9 步 TypeScript 教程](https://tej.as/blog/how-to-build-a-coding-agent-harness)（约 200 行，包含步数/token 上限、90k 阈值压缩、超长输出截断和分阶段重试——文中测算单步 99% 成功率跑 122 步整体只剩 29%，分阶段加单次重试后拉到约 85%）。
- 或跟 [Lex Toumbourou 的 Python 实战](https://notesbylex.com/building-an-agent-harness-from-scratch)（不到 500 行 `harness.py`，完整对照 Wavestone 的 7 个子系统并配 Docker 沙箱）。
- 直接在自己常用仓库放上 `AGENTS.md`、初始化脚本和进度文件，照 [learn-harness-engineering](https://github.com/walkinglabs/learn-harness-engineering) 的 P01 跑一次「裸 prompt vs 规则优先」对照。

### 给自己的 Agent 搭第一套 Eval（今天就能开工的 6 步）
1. 导出最近 20–50 条真实运行轨迹。
2. 自己从头看一遍，每条只记「最先出错的那一步」。
3. 把错误归成 4–6 类，挑最痛的 2 类先下手。
4. 能写成脚本/断言的直接进代码检查（编译、测试、JSON/DB 状态）。
5. 剩下的写成二值 LLM Judge，拿 20 条人工标注验证 TPR/TNR。
6. 接进 CI（[PATTERNS.md](https://github.com/benchflow-ai/awesome-evals/blob/main/PATTERNS.md) 里有现成的 [promptfoo](https://github.com/promptfoo/promptfoo) + GitHub Actions 模板），以后改 prompt 或换模型先跑门禁。

## 四、精选项目、仓库与案例清单

**系统课程与资料库**
- [Awesome Evals](https://github.com/benchflow-ai/awesome-evals) & [PATTERNS.md](https://github.com/benchflow-ai/awesome-evals/blob/main/PATTERNS.md)：540+ 精选链接、143 篇深度笔记 + 10 个可直接抄的 Eval 工程模式。
- [learn-claude-code](https://github.com/shareAI-lab/learn-claude-code)：17 节递进课，从最简 loop 一路搭到权限、hooks、压缩、团队协作和 s17 Goal Loop。
- [learn-harness-engineering](https://github.com/walkinglabs/learn-harness-engineering)：14 讲 + 8 个项目（含简体中文），围绕同一个 Electron 应用完整演进到 loop 与 graph 工程。
- [Decoding AI 编码 Agent 课程](https://building-a-coding-agent-from-scratch-course.decodingai.com/)：8 节课，涵盖 80% 自动压缩、LSP 诊断、Opik 回归评测和 Kitaru 失败聚类回放。
- [Vercel Academy Harness 课](https://vercel.com/academy/build-ai-agent-harness)：11 个 TypeScript 模块，含双后端 Sandbox 抽象、子 Agent 隔离与状态快照。
- [Kaggle × Google 5 天 AI 评测训练营](https://www.kaggle.com/5-day-ai-evaluation-intensive-course-with-google)（2027 年 1 月 25–29 日，免费）：从 pass/fail 规则、OpenTelemetry trace 调试一路讲到用 Harbor RewardKit 发布基准。

**核心工具与框架**
- [Harbor](https://github.com/harbor-framework/harbor) & [Terminal-Bench](https://github.com/harbor-framework/terminal-bench)：沙箱调度 + 评测基准基础设施，搭配 [RewardKit](https://docs.harborframework.com/rewardkit/judge-criteria) 写抗作弊打分规则。
- [Inspect AI](https://github.com/UKGovernmentBEIS/inspect_ai)、[promptfoo](https://github.com/promptfoo/promptfoo)、[agentevals](https://github.com/langchain-ai/agentevals)：主流离线/CI 评测与轨迹比对框架。
- [Phoenix](https://github.com/Arize-ai/phoenix) & [Langfuse](https://github.com/langfuse/langfuse)：开源 Tracing 与可观测性平台。
- [Prime Intellect verifiers](https://github.com/PrimeIntellect-ai/verifiers)：把 dataset + harness + rubric 统一成环境，同一套东西既做 Eval 又做 RL 训练。

**代表实战案例**
- [Cline Hill Climbing 指南](https://cline.bot/blog/a-practical-guide-to-hill-climbing)：用 Harbor 跑 Terminal-Bench 做失败聚类和 A/B 爬山，通过率从 47% 提到 57%。
- [Replit 大规模 Agent 评测](https://replit.com/blog/evaluating-and-improving-agent-at-scale)：ViBench 离线基准 + 线上 A/B + Telescope 轨迹聚类三层体系。
- [Pi Roam / Pi Durable](https://earendil.com/posts/pi-roam/)：主打「抗崩溃的持久 Agent 运行时」。
- [micro1 收购 OpenHands](https://www.micro1.ai/blog/micro1-acquires-openhands)：将 OpenHands 真实执行数据接入 Cortex 评测平台，探索「部署 → 评测 → 反哺训练」自进化闭环。
