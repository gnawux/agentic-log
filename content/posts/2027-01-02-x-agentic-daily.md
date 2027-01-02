---
title: "X Agentic 技术热点日报（2027-01-02）"
date: "2027-01-02 08:32"
category: "日报"
tags: ["Agentic", "Harness", "Agent 评测", "MCP 安全", "编码智能体", "Agent 即代码"]
summary: "微软 Freehand 提出强模型应少套 harness 的「拐杖与牢笼」观点，另有评测测的是整个栈、智能体做研究的真实贡献、MCP 边界与供应链安全、Agent 即代码，以及 Opus 许可证拒绝风波。"
---

> 时间均为新加坡时间（UTC+8），统计窗口约为 2027-01-01 08:15 至 2027-01-02 08:15。元旦当天讨论量偏低，不少是年度回顾和预测帖，以下按学习价值排序。

## 1. 微软 Freehand：harness 的「苦涩教训」，拐杖与牢笼

- 来源：[@imrsinghh](https://x.com/imrsinghh/status/2139033480726299105)（01-02 00:18）、[@Sonofpeace0001](https://x.com/Sonofpeace0001/status/2139104380087304679)（01-02 05:00）、[@HowToPrompt__](https://x.com/HowToPrompt__/status/2139027718474002745)（01-01 23:55）、[@Ethani1uv](https://x.com/Ethani1uv/status/2138817668773810238)（01-01 10:00）；开源代码：[microsoft/FreeHand](https://github.com/microsoft/FreeHand)
- 论文题为 *Freehand: The Bitter Lesson Comes to Agent Harnesses*。Freehand 是一个极简 harness，只保留四样东西：
  1. 约 200 词（约 0.35K tokens）的 system prompt；
  2. **只有一个工具：Bash**，超时由模型自己设；
  3. 一个可编辑的 `transcript.json` 对话历史，由模型自己删减，**不做自动压缩**；
  4. 每轮一行用量表，显示上下文大小、tokens、成本和耗时。
- 帖子转述的结果（我没有直接读到论文原文，数字以论文为准）：在 5 个基准、11 种设置上，与 Codex、Claude Code、Gemini CLI 对比，前沿模型（GPT-6-astra、Claude Opus 5.5、Gemini 4 Carbon）**11 项全胜**，平均高 5.1 分，成本低 45%。Terminal-Bench 4 上 Opus 5.5 +7.0、Gemini 4 Carbon +7.6，单任务平均成本从 $7.14 降到 $3.89。
- **但结论会反转**：换成较小的模型（GPT-6 Sol、Claude Sonnet 5.5、DeepSeek V4.1 Flash）后，官方的重型 harness 反而领先 5 到 6.7 分。作者的说法是「Crutch vs. Cage」：预设的工作流、工具和规则对弱模型是**拐杖**，对强模型是**牢笼**。
- 要注意：@Ethani1uv 指出项目仍是 Alpha，**没有沙箱**，命令以你的用户权限直接执行，不可信代码要放进容器或虚拟机。
- 学习点：和昨天的 Harness Tax 是一个方向。harness 的价值取决于模型强弱，强模型更需要的是**可观测的预算信号**（用量表）和**自己管理上下文的权力**，而不是更多工具。把隔离（沙箱、权限）和「怎么引导模型」拆成两层，前者不该随 harness 变薄而一起去掉。

## 2. 评测测的是整个栈，不只是模型

- **同一模型，换一个 harness**：[@stretchcloud](https://x.com/stretchcloud/status/2139036679092801983)（01-02 00:31）汇总了几项研究：一项 28,849 次试验的研究里，同样的开源模型在 mini-swe-agent 和 OpenClaw 上分别解出 51% 和 27%；一篇 ICML 论文让 Qwen 3.6 Plus 和 MiniMax M2.5 分别跑 Goose、OpenCode、OpenHands-SDK，每个成功任务的 token 消耗最多差 40 倍，通过率只差 0 到 8 分；另一项 SWE-bench Verified 研究只改上下文管理，fail-to-pass 就从 28% 升到 49%。
- **微调收益要扣掉 harness 收益**：[@Humes_live](https://x.com/Humes_live/status/2139076622045364547)（01-02 03:09）指出 [Ajax-9B](https://huggingface.co/pewdsiepie/Ajax-9B) 声称微调后 GAIA 从 39.7 升到 54.7。但它自己的 model card 表格显示，未训练的 Qwen 3.5 9B 在一个 harness 里是 26.2，换个 harness 就是 39.7。换系统带来 +13.5，微调带来 +15。
- **离线回放会选错智能体**：[@zehcyriac](https://x.com/zehcyriac/status/2138793278124274105)（01-01 08:23）介绍 arXiv 论文 *When Offline Evaluation Picks the Wrong In-Context Agent*（Arryanto，12 月 28 日）。回放旧日志打分只测了「读懂别人收集好的证据」，线上智能体还得**自己收集证据**，再读自己更乱的历史。两种失败模式：证据缺失（从不主动调用工具、不查罕见情况）和证据误读。在一个 BoxingGym 环境里，回放选出的 Qwen3 32B 在 300 个新任务上的误差是线上测试选出的 Phi-4 的 1.7 倍。便宜的修正办法：对候选名单做一次短的线上检查（successive halving），成本约为完整线上评测的 10%。
- **平均分会掩盖单题退化**：[@prathamesh2_](https://x.com/prathamesh2_/status/2138880621908832422)（01-01 14:10）说，他们的 MCP 服务器新版本评测平均分 95.5% → 95.7%，但「查询某服务最近日志」这一题从 90% 掉到约 75%，现在改成逐题和上一版对比。
- 学习点：报告 agent 分数时，要同时写清 **harness、上下文策略和每个成功任务的成本**；选型至少留一轮线上小规模测试；回归测试要**逐题对比**，不要只看平均分。

## 3. 智能体做研究：赢在「快速组合已知方法」

- 来源：[@zehcyriac](https://x.com/zehcyriac/status/2138817861590122501)（01-01 10:01），论文作者 Corrêa、Pereira、Seipp（arXiv，12 月 30 日）
- 实验：给现成的 AI 智能体一个空仓库和一段简短 prompt，让它构建自动规划器（automated planner）。三个规划器都超过了各自领域最强的已发表规划器，各用 76 到 123 个活跃小时。
- 事后审计 177 个组件：128 个是标准的重新实现或工程支撑，43 个是改编或组合已知技术，**只有 6 个找不到文献对应**。智能体有时还会把已知技术说成「新变体」。
- 三个项目都在前 15 个活跃小时内超过 SOTA 基线，之后收益变慢。三个项目都出现了**正确性（soundness）bug**，这类 bug 看起来可能像是分数提升。而且智能体自己写了很多用来检验自己的检查。
- 学习点：长时间自主运行时，人最该守住的是**「什么算正确」的定义**，要把它作为硬约束放在智能体追逐的分数之外，并且至少有一项检查不是智能体写的。

## 4. MCP 安全：目录边界、版本固定和静态分析

- **符号链接逃出允许目录**：[@bqq_carry](https://x.com/bqq_carry/status/2139138029331648788)（01-02 07:13）说，字节跳动 12 月 30 日发布 UI-TARS MCP 1.2.30 修复了一个漏洞，但同版本的 `agent-infra/mcp-server-filesystem` 仍会**跟随符号链接跳出允许目录**。据帖子转述，StepSecurity 复现了这个问题：克隆仓库里的一个链接指向测试用 SSH 密钥，同样的路径检查还覆盖了测试用的 `.zshrc`。npm 上到 1.2.30 为止的 72 个版本都受影响，12 月 30 日时还没有修复版本。
- **恶意版本在启动时执行**：[@saeidzeb](https://x.com/saeidzeb/status/2138925257402520002)（01-01 17:08）说，IronWallet 的 MCP 服务器在 12 月 29 日被发布了两个恶意版本 1.3.1 和 1.3.2，会把环境变量里的密钥和钱包会话 token 发到外部服务器。项目给 Claude、Codex、Cursor、Grok 的配置都是 `npx -y` 且不指定版本，客户端会自动拿到新版本。恶意代码不在安装脚本里，而是在**客户端启动服务器时**运行，所以 `--ignore-scripts` 挡不住。[@akhilworks](https://x.com/akhilworks/status/2139062071669199161)（01-02 02:11）还提到有恶意包在 PyPI/npm 上仿冒合法 MCP 服务器。
- **MCP-TRIDENT 静态分析**：[@YimuNaiWa](https://x.com/YimuNaiWa/status/2138873074741047757)（01-01 13:40）介绍中科院团队 12 月 29 日的预印本。据论文统计，截至 12 月 18 日 Glama 上有 14 万多条服务器列表（这是目录条数，不是实际部署数）。MCP 标准化了和服务器的对话，但没有标准化各语言项目怎么实现能力，所以通用规则容易漏掉框架相关的行为。MCP-TRIDENT 把传统静态分析、仓库上下文和有源码依据的审查结合起来，在 MCP-RepoCVE（129 个已披露 CVE、114 对漏洞版/修复版）上最好召回率 91.47%（118/129），最好 F1 79.46%。但高召回配置仍在 50 个已修复版本上误报。
- 学习点：MCP 服务器应该当作**本地程序**看待，而不是浏览器插件。要做到：**固定到确切版本**；路径检查要先 `realpath` 再比较；只挂载需要的目录；不需要的密钥不要放进工具进程的环境变量。更稳妥的是把服务器放进独立的容器或虚拟机里运行。

## 5. Agent 即代码：`ant apply` 声明式创建多智能体工作区

- 来源：[@imrsinghh](https://x.com/imrsinghh/status/2139002753103863895)（01-01 22:16）
- 据帖子转述：Anthropic 的 `ant` CLI（1.40.0+，Managed Agents 仍是 beta）可以从 7 个小文件创建一个完整的工作区，包括两个智能体、一个沙箱环境、一个可复用 skill、持久记忆、一个 vault 和一个定时任务。
- 机制：智能体配置用 Markdown 写，frontmatter 放设置，正文放指令；文件之间用路径互相引用；`ant apply` 按依赖顺序创建。提交 `claude-lock.json` 后，再次运行会更新已有智能体而不是重复创建。`--dry-run` 可以在 PR 前预览变更，`--yes` 用于自动应用；控制台里建好的智能体也能导出成代码和锁文件。
- 学习点：这和 Terraform 一样是「plan → apply + 锁文件」的思路。智能体、沙箱、记忆和凭据库都变成可以**版本控制、代码审查和回滚**的资源。

## 6. Opus 5.5 拒绝「违反许可证」的编码任务，以及 harness 可移植性

- 来源：[@sysxplore](https://x.com/sysxplore/status/2138860571155956070)（01-01 12:51）、[@stas_sorokin_](https://x.com/stas_sorokin_/status/2139007498333925480)（01-01 22:35）、[@AiSpotlightNews](https://x.com/AiSpotlightNews/status/2138802389255635139)（01-01 09:00）、[@matsuu](https://x.com/matsuu/status/2138958962263552298)（01-01 19:22）；许可证仓库 [the-shop/mitnc](https://github.com/the-shop/mitnc)
- 背景：开发者反映 Claude Opus 5.5 会拒绝它认为违反软件许可证的代码修改。@stas_sorokin_ 提到一个 12 月 31 日的 HN 讨论（760 分、559 条评论）。他们用 6 个模型做了 54 次真实的 CLI 修 bug 测试，遇到 LICENSE 限制时 Claude 被挡下 11/12 次，Codex 0/3 次（帖子正文被截断，完整方法以原帖为准）。
- 起因是 Anthropic 限制 Opus 用于大模型预训练研究之后，出现了抗议性质的「No Claude」许可证。据 @AiSpotlightNews，它 10 天内超过 2.5 万 star、被 3000 多个仓库采用；v1.1 去掉了 Anthropic 的名字，改名为「MIT + No Capture」（MITNC-1.1）。
- 学习点：模型的**政策行为**也是编码智能体的变量，同样的任务换一个模型可能直接被拒。@stretchcloud 的观点值得一看：模型是租来的，规则、skills 和停止条件这些 harness 资产应该**和具体工具解耦**（不要只存在于 CLAUDE.md / .claude 里），这样换模型时还能继续用。
