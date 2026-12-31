---
title: "Pi 与 Pi Roam 深度调研：从极简 Coding CLI 到自托管多人 Agentic OS"
date: "2026-12-23 14:10"
category: "深度汇总"
tags: ["Pi", "Pi Roam", "Agentic OS", "Harness", "Chord", "Durable", "dsh"]
summary: "围绕 2026 年 12 月 21 日开源公测并获 2500 万美元种子轮的 Pi Roam，系统拆解 Pi 四层产品家族、Chord + Pi Durable + Pi Env + Code Mode 的核心架构、Places/Things/Roles 多人协作模型，并结合古思维（@wey_gu）关于 Pi Roam 与 dsh（DeepSeek Harness）的对比视角，客观核查其分布式 AI Runtime 能力与当前 Alpha 阶段（尤其是无 OS 沙箱）的真实边界。"
---

在 2026 年 12 月 22 日的日报中，我们收录了维也纳公司 **Earendil Inc.** 开源发布 **Pi Roam** 公测版（Public Alpha）并宣布完成 2500 万美元种子轮融资的消息。随后，古思维（[@wey_gu](https://x.com/wey_gu/status/2135545174013235687)）在 X 上给出了一段很有代表性的架构评价：

> Pi roam 是一个站在了 harness 之外（和 dsh 只在 harness 上比起来），一并解决了跨电脑、agents、sandbox 的 ai run time
> roam 提供的可靠的跨 harness、电脑的 durable 工作、通信等基本工作几乎是我想象的分布式 ai OS 需要的一切最小基础
> roam 像 dsh 一样第一公民的插件系统提供了 builder 和用户空间下人 ai 各种架构舒适的互操作的一切可能性

**Pi 到底是什么来头？Pi Roam 凭什么被称为「站在 Harness 之外的 Agentic OS」？它和 DeepSeek 开源的 `dsh`（DeepSeek Harness）究竟有何异同？以及——它目前真的已经解决 Sandbox 了吗？**

本文基于 [`earendil-works/pi`](https://github.com/earendil-works/pi) 源码与官方文档、[Earendil 发布博客](https://earendil.com/posts/pi-roam/)及社区一手反馈，做一次系统拆解。

---

## 一、背景与家族谱系：从 Mario Zechner 的极简 CLI 到 Earendil 的四层体系

**Pi** 最早由知名开源作者 Mario Zechner（`@badlogicgames`）发起，定位是一个**极简、省 Token、可高度自改造的开源 Coding Agent CLI**（早期仓库为 `badlogic/pi-mono`）。它的哲学很鲜明：不内置冗重的 Plan Mode 或固定子 Agent 套路，而是把核心压到最小，让用户通过 extensions、skills、prompt templates 和 themes 把工具改造成自己顺手的形态——OpenClaw 等知名项目正是基于 Pi 构建的。

2026 年 4 月，Mario Zechner 携 Pi 加入由 **Armin Ronacher**（Flask / Sentry 联合核心人物，`@mitsuhiko`）与 CEO **Colin Hanna** 于 2025 年在维也纳创立的公共利益公司 **Earendil Inc.**。2026 年 12 月 21 日，Earendil 正式公测 **Pi Roam**，同时公布完成 **2500 万美元 Series Seed 融资**（由 USV 的 Fred Wilson、Accel 的 Daniel Levine、Balderton 的 Daniel Waterhouse 联合领投，天使投资人包括 OpenClaw 作者 Peter Steinberger、Shopify CEO Tobi Lütke 等；[媒体报道](https://www.watchpreviously.com/news/earendil-pi-roam-25-million-seed-december-21/)）。

目前整个项目统一在 MIT 协议下开源于 [`earendil-works/pi`](https://github.com/earendil-works/pi)，形成清晰的**四层产品家族**：

| 产品 / 核心包 | 定位 | 关键职责 |
|---|---|---|
| **Pi AI** (`@earendil-works/pi-ai`) | 底层模型接入库 | 统一对接多家 LLM 推理提供商的 TypeScript 底层抽象。 |
| **Pi Durable** (`@earendil-works/pi-durable`) | 持久化 Agent Harness 库 | 2026 年 10 月推出。把对话、模型轮次、工具调用与自定义状态在展示前即落盘提交，实现**抗崩溃、可断点续跑**的长时任务引擎。 |
| **Pi CLI** (`@earendil-works/pi-coding-agent`) | 终端 Coding Agent | 面向单人的极简终端编程助手，支持交互模式、JSON/Print 自动化、RPC 与 TypeScript SDK。 |
| **Pi Roam** (`apps/roam`) | 自托管多人 Agentic OS | 基于 **Pi Durable + Chord** 构建的 Web-first Agent 平台，运行在用户自有硬件上，支持多人协作、权限控制、跨机执行与自我插件化扩展。 |

> 官方明确表示：**Pi Roam 并不取代 Pi CLI**。两者目前还不完全兼容（例如 Pi CLI 的扩展和部分 `.pi/` 配置不能直接无缝迁移到 Roam），且 Roam 现阶段还没有成熟的终端 TUI 界面。

---

## 二、核心架构拆解：为什么说 Pi Roam 站在了「Harness 之外」？

绝大多数 Coding Agent（Claude Code、Codex CLI、OpenCode、甚至 Pi CLI 自身）都停留在 **Harness 层**：解决单个进程里「模型 + 上下文 + 工具循环 + 会话管理」的问题。

Pi Roam 则在 `earendil-works/pi` 仓库中引入了四个关键底层原语，把视角抬升到了 **跨进程、跨机器、多用户、多 Agent 的运行时层**：

### 1. Chord（`@earendil-works/chord`）：多进程响应式对象与热重载内核

这是 Pi Roam 最硬核的底座。根据 `packages/chord/README.md`，Chord 将整个应用抽象为分布在**多个进程（Server、Worker、浏览器 Tab）**中的「对象（Objects）」：

- **强契约（Contracts）**：每个对象类型都有基于 JSON Schema（`@earendil-works/pi-schema`）的运行时契约，明确实例参数、宿主位置、状态与方法。
- **活引用（References）与持久化文档（Documents）**：调用方永远只持有活引用，本地与跨进程调用方式一致；对象拥有的状态以事务型 JSON 文档落盘，衍生视图通过 `derives` 响应式计算，长任务通过 `jobs` 脱离单次请求存活。
- **Principal 贯穿每次调用**：身份主体（Principal）被盖章在每次跨链路调用上，对象实例按主体键隔离——**访问控制不是写在前端 UI 里的「防君子不防小人」，而是下沉到了对象总线层**。
- **不中断热重载（Hot Reload）**：插件代码更新时，Chord 按宿主逐层替换代码，尽量保活数据、连接和正在运行的任务。这正是 Agent 能在对话里**直接改写 Roam 自身插件并在线 `apply` 生效**的技术前提。

### 2. Pi Durable + Code Mode：长时可靠性与上下文压缩

- **Pi Durable** 负责单个 Session 内的 Agent 生命周期：每一步模型输出、工具调用和状态变更都先提交存储再渲染。如果进程在模型请求中途崩溃，重启后会自动从存储恢复，并将中断的那次请求计为失败尝试进行有限重试（避免毒丸请求无限重启死循环）。它还原生支持 Compaction、Handoff、Child Tasks 与 Task Graph。
- **Code Mode（`@earendil-works/pi-codemode`）**：Roam 中大多数工具（包括读写 Places/Things、查阅内置文档）都隐藏在 Code Mode 之后。模型写一段 JavaScript，在编译为 **WebAssembly 的 QuickJS 沙箱**中执行，唯一能力就是调用注入的工具函数。**中间嵌套调用的原始数据不会进入 LLM 上下文，只返回脚本输出与最终值**，既大幅节省 Token，又支持批量编排；同时兼容 Node/Bun Worker Thread 与 Cloudflare Durable Objects。

### 3. Pi Env（`@earendil-works/pi-env`）：跨机器远程执行

为了让一个本地运行的 Roam 实例能调度多台电脑上的工作，Earendil 编写了一个轻量 Rust 守护进程 **`pi-env`**：

- `pi-env` 跑在远端机器上，通过 SSH 的 `stdin/stdout` 帧协议执行文件读写与命令；
- **Durable Worker、状态存储与模型凭证全部留在用户自己的控制机上**，远端节点只充当执行环境（支持本机 `This device`、SSH 主机以及 Radius 机器）。社区已有开发者用 Tailscale IPv6 把三台机器直接接入同一个 Roam 实例。

### 4. Places、Things 与 Roles：原生的多人 + 多 Agent 协作模型

Pi Roam 用一套非常克制的抽象统一了数据、配置与权限（详见 `apps/roam/docs/pi-roam.md`）：

- **Places（空间层级）**：顶层是 `Global`，往下是各类 Workspace（例如 Coding App 里的一个项目），最底层是 `Session`。
- **Things（万物皆对象）**：文档、系统指令、SSH 主机、模型 Provider 登录态、工具开关等都是某种插件定义的 `Thing`。配置类 Thing 沿层级向下继承，下级空间可以 `Override here` 或 `Disable here`。
- **Roles（细粒度角色）**：`Viewer` / `Participant` / `Editor` / `Admin` / `None`。关键设计在于：**角色不仅分配给人与群组，也分配给 Session 里的 Agent 本身**。Agent 默认对自己所在的 Session 是 `Editor`，但对上级空间继承来的资源最高只是 `Participant`——从权限模型上约束 Agent 只能看和改人授权给它的内容。
- **Agent-to-Agent 通信**：通过内置插件 `pi.agent-to-agent.messages`，以 Place 为边界划定 Agent 网络，每个 Session 拥有 `open`（同网络可发起会话）或 `replies`（仅限回复）的收件箱策略，支持跨 Session 发消息、提问、协作与中止。

---

## 三、「万物皆插件」与 Spin-up Software

在 `apps/roam/plugins/` 目录下，可以看到 Pi Roam 内置了超过 40 个官方插件：`coding`、`canvas`、`markdown-documents`、`agent-to-agent`、`terminals`、`ssh`、`mcp`、`subagents`、`secrets`、`backup`、`html-widgets` 等。

**连默认的 Coding App 本身也只是一个普通插件**——官方甚至说，你可以禁用所有内置插件，从极小的 Base 内核开始把 Roam 改造成完全不同的系统。

因为 Roam 自身文档全部内置为 Agent 可读的 `pi:<topic>` 索引，且提供了 `pi__control__plugins__new` 与 `pi__control__plugins__apply` 工具，用户可以直接在聊天框里让 Agent 给当前工作区写一个新插件并热加载：

- Armin Ronacher 在[发布演示](https://x.com/mitsuhiko/status/2135064188901028338)中，展示了在 Roam 里用自然语言现场造出一个**看板（Kanban）插件**，并直接从看板卡片派发 Agent 干活；
- Earendil 团队内部还用它做过 3D 打印管理插件、Issue 分诊机器人，以及在一个字体项目里临时拉起一个**多人实时协作的字形编辑器**，改完导出成果就把插件收掉。Armin 把这种形态称为 **「Spin-up Software（用完即弃的临时软件）」**。

此外，Roam 刻意选择了 **Web-first** 路线（桌面客户端只是 Web 的薄壳）：每个人看到的都是实时同步的底层数据，但可以根据角色拥有不同的 UI 视图；分享一个链接，协作者无需装客户端甚至无需注册账号即可通过浏览器（桌面或手机）加入同一个 Session。

---

## 四、对比 `dsh`（DeepSeek Harness）与关键的现实核查：Sandbox 在哪？

回到古思维（`@wey_gu`）的评价，把 **Pi Roam** 与 **`dsh`**（[`deepseek-ai/deepseek-harness`](https://github.com/deepseek-ai/deepseek-harness)）放在一起对照，两者的路线差异非常清晰：

| 维度 | `dsh`（DeepSeek Harness） | Pi Roam（`earendil-works/pi`） |
|---|---|---|
| **核心定位** | 基于 **Cordis** 的高度可重组 Agent Harness | 基于 **Chord + Pi Durable** 的自托管多人 Agentic OS / Runtime |
| **插件化对象** | Agent Loop、模型、工具、沙箱、会话、UI 均可插拔重组 | 极小内核（Server/Worker/Things）之外，App、工具、Provider、跨机环境、Agent 通信全为插件 |
| **协作与多端** | 偏单用户本地开发（Web / 桌面），侧重 Harness 内部定制 | 原生多人协作（Invite + Viewer/Participant/Editor/Admin）、Web-first 多端实时共享 |
| **跨机器与持久化** | 聚焦单机 Harness 执行与扩展 | 原生 **Pi Durable** 崩溃续跑 + **Pi Env**（SSH Rust Daemon）跨机执行 + **Agent-to-Agent** 跨 Session 通信 |
| **OS 级代码执行沙箱** | **已提供** OS 级沙箱与明确的安全模型 | **当前 Alpha 尚未提供！**（仅应用层 Roles + Code Mode QuickJS 沙箱） |

### 一个必须澄清的关键事实：Pi Roam 目前**没有** OS 级 Sandbox

`@wey_gu` 的感叹里提到「一并解决了跨电脑、agents、sandbox 的 ai run time」，这里需要结合官方发布说明做一次**重要核查**：

截至 2026 年 12 月 21 日发布的 Public Alpha，**Pi Roam 尚未内置操作系统级的代码执行沙箱**。Earendil 在[官方博客](https://earendil.com/posts/pi-roam/)中坦承：

> **Sandboxing.** We don't ship sandboxing yet. Agents run with full access to the machines they work on, the same yolo mode you know from the CLI. Roles decide what agents can do with things in Roam, not what they can do in a shell. Sandboxing is coming.

换句话说，现阶段 Pi Roam 里的安全边界是**分层不对称的**：
1. **Roam 应用层（Chord + Places/Roles）**：权限控制很扎实，决定谁和哪个 Agent 能读/写哪些 Thing；
2. **Code Mode 层（QuickJS WASM）**：脚本只能调用被注入的受控工具；
3. **Shell / 文件系统执行层（Coding Tools）**：**目前仍是完全开放的 YOLO 模式**，一旦 Agent 拥有某台机器的 `Work` 权限，它在 Shell 里就能触达该宿主机的全部资源。

这也是发布后 X 社区多位开发者（如 `@NMbuilds`、`@mantonlove`）重点提醒的痛点：**界面里的角色只是承诺，真正的强隔离必须靠底层 Sandbox 执行**。在官方补齐沙箱前，尝鲜 Pi Roam **强烈建议部署在备用机、VPS、虚拟机或隔离容器内**，切勿直接对存有敏感凭据的主力工作机开放多人协作。

### 当前 Alpha 的其他已知局限

- **与 Pi CLI 生态割裂**：现有 Pi CLI 插件不兼容 Roam，`.pi/` 目录配置尚未完全对齐；
- **终端体验缺失**：尚无成熟 TUI，强依赖浏览器或桌面端；
- **平台与基础能力尚在补齐**：Windows 端为实验性且落后于 macOS，Linux 暂无桌面端（走浏览器）；定时任务（Scheduled Tasks）、原生备份与沙箱均在 Roadmap 中。

---

## 五、商业模式与工程判断

在 Claude Opus/Sonnet 5.6 将顶级模型价格压平的同一天，USV、Accel、Balderton 联合向 Earendil 投出 2500 万美元种子轮，背后的商业逻辑很像开源基础设施时代的 **MongoDB 模式**：

- **开源免费层**：Pi AI / Pi Durable / Pi CLI / Pi Roam 全部 MIT 开源，数据与凭证留在用户自有硬件，可完全自托管（也可自行搭配 Tailscale / Cloudflare Tunnel 做远程访问）；
- **商业变现层（Radius）**：Earendil 提供托管的推理路由与远程穿透服务 **Radius**（Light $15 / Pro $35 / Heavy $95 / Max $195 每月，附带额度奖励；Alpha 期间 Roaming 远程穿透免费）。企业愿意为此买单的核心动机不是「锁死在某一家模型」，而是**模型中立、可完全自托管兜底、且能把团队工作流沉淀成可定制的内部 Agent 平台**。

### 给工程团队与个人开发者的实操建议

1. **如果你只要高效的单人终端编程工具**：继续用 **Pi CLI**（或 Claude Code / Codex），现阶段不必为了用而强迁 Pi Roam。
2. **如果你想探索「团队共享 Agent 工作台 / 多人协作 / 跨机长时任务 / 对话即生 Mini-App」**：Pi Roam 是目前开源界完成度最高、架构抽象最干净的样板之一，尤其值得精读它的 `Chord`（多进程对象 + 热重载）与 `Pi Durable`（崩溃可恢复 Harness）设计。
3. **如果你关注单机 Harness 内部的高度可插拔重组与现成 OS 沙箱**：可以同步对照研究 **`dsh`（DeepSeek Harness）** 的 Cordis 插件架构。
4. **立刻尝鲜的安全姿势**：用一台闲置 VPS / Docker / VM 跑 `curl -fsSL https://pi.dev/roam/install.sh | sh`，体验其多人链接分享与「让 Agent 现写一个插件并热重载」的完整闭环，等官方沙箱落地后再考虑接入核心生产环境。

---

## 参考资料

- [Pi Roam 官网](https://pi.dev/roam) & [官方发布博客：Pi Goes Roaming (2026-12-21)](https://earendil.com/posts/pi-roam/)
- [GitHub 仓库：earendil-works/pi（含 apps/roam、packages/chord、packages/durable、packages/env、packages/codemode）](https://github.com/earendil-works/pi)
- [Pi Roam 官方文档（Earendil Docs）](https://docs.earendil.com/pi/latest/roam)
- [古思维（@wey_gu）关于 Pi Roam 与 dsh 的评论](https://x.com/wey_gu/status/2135545174013235687)
- [Armin Ronacher（@mitsuhiko）Pi Roam 看板派发 Agent 演示](https://x.com/mitsuhiko/status/2135064188901028338)
- [Earendil 2500 万美元种子轮与 Radius 定价报道（Previously）](https://www.watchpreviously.com/news/earendil-pi-roam-25-million-seed-december-21/)
- [DeepSeek Harness (dsh) GitHub 仓库](https://github.com/deepseek-ai/deepseek-harness)

## 延伸讨论

- [Issue #14：针对 Pi Roam 的问题](https://github.com/gnawux/agentic-log/issues/14)

### Issue #14：针对 Pi Roam 的问题 讨论整理

[Issue #14](https://github.com/gnawux/agentic-log/issues/14) 从本文对 Pi Durable 的描述出发：每一步模型输出、工具调用和状态变更都先提交存储再渲染；进程在模型请求中途崩溃后，重启会从存储恢复，并把中断的那次请求计为失败尝试做有限重试。讨论围绕两个问题展开：这是否类似 Write-Ahead Log（WAL）？Pi Durable 是否在用语义化、可迁移的任务描述，替代 dump 沙箱内存的 checkpoint？

#### 这是否类似 Write-Ahead Log？

提问原文见 [Issue #14 正文](https://github.com/gnawux/agentic-log/issues/14)。回答见 [这条评论](https://github.com/gnawux/agentic-log/issues/14#issuecomment-7982389679)。

底层思想与 WAL 一脉相承，存储后端里也直接用到了 WAL / 追加日志。从整个架构层次看，它比传统数据库 WAL 更进一步，更准确地说是「底层 WAL/追加日志 + 上层 Durable Execution（持久化状态机）+ Commit-before-Publish（先提交再发布）」的组合。依据是 `earendil-works/pi` 的 [`packages/durable/README.md`](https://github.com/earendil-works/pi/blob/main/packages/durable/README.md) 与 [`packages/durable/docs/spec.md`](https://github.com/earendil-works/pi/blob/main/packages/durable/docs/spec.md)。

**和传统 WAL 最像的地方，是先落盘确认，再对外可见。** 传统数据库 WAL 的核心是「修改生效前先写日志，崩溃后靠日志恢复一致状态」。Pi Durable 的核心不变式（`spec.md` §1）遵循同样原则：所有对话条目（immutable entries）、任务检查点（task checkpoints）与 Chord 文档变更都经过同一条串行化的原子提交线，只有存储提交成功后才对外发布与渲染（`"Only committed state is observable"`）。唯一例外是显式标记的 `deferred commit`，主要用于流式输出/进度展示，允许短暂领先落盘，崩溃时可丢弃。

存储层本身也采用了 WAL / 类 WAL 协议：

- **SQLite 后端**（`openNodeSqliteStorage`）：运行在 SQLite **WAL mode**（`synchronous = NORMAL`），把一次 `Storage.commit()` 内的多批写入打包进单个 SQL 事务，保证进程崩溃后已提交状态不丢失。
- **JSONL 后端**（`openNodeJsonlStorage`，`spec.md` §11.3）：先将变更记录追加到各个 sidecar 文件（`doc-<id>.jsonl`、`task-<id>.jsonl`），再向 `main.jsonl` 追加一条完整的 **commit marker**，只有 marker 写成功后内存才发布；重启打开时会自动截断崩溃留下的半截行（torn lines）和未确认的 sidecar 记录。

**关键差异在于：Agent 面对的是不可回滚的外部副作用。** 传统数据库 WAL 保护的是存储引擎内部的纯状态写入，崩溃后可以安全重放日志里的写操作。Agent 运行时面对的是 LLM API 请求、工具调用、Shell 执行这些外部副作用：外部调用不能放进数据库事务（`spec.md` §1 不变式 4：`External effects do not run inside the Session mutation transaction`）；崩溃后也不能无脑无限重放，否则一旦遇到会导致进程崩溃的请求（poison pill），重启就会陷入死循环或反复扣费。

因此，Pi Durable 在应用层采用 **Effect Sandwich（副作用三明治）+ 持久化状态机**（`spec.md` §5.2），思路更接近 Temporal / Restate 这类 Durable Execution 引擎：

```text
1. commit intent phase      （先原子提交“意图/准备”检查点，如 prepare -> request）
2. perform external effect  （在事务外真正发起模型请求或执行工具）
3. commit outcome / next    （将结果与下一阶段原子提交落盘）
```

**中断的模型请求会计为一次失败尝试**，原因写在 `pi.generation` 状态机（`spec.md` §8.3）里：

- 发起模型调用前，系统会先原子提交进入 `request` 阶段，固定本次请求的 `cutoff`、模型与参数；
- 如果进程在模型流式返回中途异常崩溃（而非正常 `close()`），重启打开存储时，调度器会看到该任务停在 `request` 意图阶段且存在崩溃重启记录（`restarts`）；
- 此时它不会当作什么都没发生，而是先把崩溃前留在 `pi.live` 里的半截输出转成一条 aborted `pi.assistant` entry，并将这次中断计为一次失败尝试（`attempt`）：
  - 若重试策略允许，则提交一个 `retry` 休眠检查点，按退避时间重试；
  - 若达到重试上限（例如某个请求每次都把进程打崩），则直接终止任务并将该次输入结算为 `unanswered (interrupted)`，防止无限崩溃循环；
  - 对于支持异步句柄（`DeferredHandle`）的延迟响应模型，它会在 `poll` 检查点里持久化外部句柄，重启后直接轮询原任务而非重发请求，避免重复计费。

一句话：可以把它理解为 **「Agent 世界的 WAL + Durable Execution 状态机」**。底层靠 SQLite WAL / JSONL append-only + commit marker 守住「先落盘、再展示」的原子性底线；上层靠 Effect Sandwich 把 WAL 思想扩展到不可回滚的 LLM 与工具副作用上。

#### Durable 是否在替代沙箱内存 checkpoint？

追问见 [这条评论](https://github.com/gnawux/agentic-log/issues/14#issuecomment-7982530137)。提问者意识到：以往产品总想通过 ckpt 保存 sandbox 的上下文，但 dump 全部内存既无必要、开销巨大，又引入兼容性问题；Pi Durable 的意图，是否是用语义规范、可迁移的方式描述进行中的任务或上下文，从而使挂起、恢复、复制、迁移更快也更可靠。

回答见 [这条评论](https://github.com/gnawux/agentic-log/issues/14#issuecomment-7982572764)。核心设计意图是：**把 Agent 的「语义状态（逻辑上下文 + 进行中任务状态机）」与底层沙箱的「物理运行时状态（内存页、内核态、进程树）」彻底解耦。** 此前很多 Agent 产品用容器/VM 的内存 checkpoint（如 CRIU、Firecracker snapshot）保存上下文，本质上是用基础设施层的「暴力镜像」去兜底应用层状态。对照同一份 README 与 `spec.md`，语义化持久化在四个维度上把开销和复杂度降下来：

1. **挂起与恢复（Suspend / Resume）**：传统 Sandbox ckpt 哪怕只是在等定时唤醒、等长耗时工具或等人工确认，也必须冻结并落盘几百 MB 到 GB 级的内存镜像。Pi Durable 在任务 `sleep` 或等待异步外部句柄（`poll`）时，只把阶段名与极小的结构化检查点落盘，进程可以直接退出，不持有任何内存或常驻调用栈；重启后通过 `Harness.open()` + `harness.resume()` 从检查点续跑，并配合 `requestId` 保证外部提交的幂等性。
2. **复制与分叉（Copy / Fork）**：传统 Sandbox ckpt 很难精准对齐到某条对话语义点，且要复制整套文件系统与内存快照。Pi Durable 的对话本身是不可变 entry 序列，`root.fork(entryId)` 直接在任意历史 entry 上分叉出独立会话（`spec.md` §3.7）。各状态文档还能按语义声明自己的分叉策略（`fork: "asOf" | "current" | "initial"`），子会话会自动获得新的 provider `sessionId`（避免干扰父会话的 prompt cache 亲和性），开销是毫秒级、KB 级。
3. **迁移与版本兼容（Migration & Schema Evolution）**：传统内存 dump 强耦合 CPU 架构（x86/ARM）、宿主机内核版本、网络命名空间乃至进程内的二进制偏移；一旦 Agent 代码发版或跨机迁移，旧 snapshot 往往直接报废。Pi Durable 持久化的是结构化、带 schema 版本号的数据，可运行在单文件 SQLite、JSONL 目录、浏览器 IndexedDB，乃至 Cloudflare Durable Object 的 SQLite 等后端。它还内置按需驱动的版本迁移（`spec.md` §3.6）：代码升级后读取旧状态时，通过纯函数 `migrate(value, storedVersion)` 自动升级到新版本，未访问或扩展暂不可用的文档则原样保留字节不破坏。
4. **执行环境解耦（`ExecutionEnv` / `pi-env`）**：Durable worker（存储、状态机、模型凭证）与工具实际执行的环境通过 `ExecutionEnv` 解耦（参见 [`packages/env/README.md`](https://github.com/earendil-works/pi/blob/main/packages/env/README.md) 的 `RemoteExecutionEnv`）。工具可以在远端 SSH 主机或容器里执行，但 Agent 的「大脑状态」始终以规范语义独立保存，不随远端沙箱的销毁而丢失。

工程边界也写得很清楚：

- **Pi Durable 管的是「控制面 / 认知面状态」**：对话历史、工具调用参数与结果、子任务图、重试/睡眠/轮询检查点、结构化文档状态。
- **它不自动保存「数据面 / 沙箱内的瞬态 OS 状态」**：比如改了一半的本地文件、后台起着的 dev server、尚未导出的 shell 环境变量或进程内缓存。

因此更现代的分层持久化思路，通常拆成三层各司其职：

1. **Agent 任务与上下文层**：交给 Pi Durable 这类语义化持久化状态机（轻量、可 fork、可跨版本与跨主机迁移）；
2. **工作区文件层**：交给 Git 或轻量 CoW 文件系统快照（OverlayFS / 云盘快照）；
3. **纯进程内存与后台进程**：直接视为可丢弃（ephemeral），重建沙箱后由 Agent 基于语义上下文重新拉起即可。

#### 所有者总结：一份 Agent Work 持久化协议

所有者总结见 [这条评论](https://github.com/gnawux/agentic-log/issues/14#issuecomment-7983010590)：「嗯，你可以把它理解成一个 agent work 持久化协议」。该总结随后被 [`/approve`](https://github.com/gnawux/agentic-log/issues/14#issuecomment-7983647311) 认可。

对此的回复见 [这条评论](https://github.com/gnawux/agentic-log/issues/14#issuecomment-7983685637)。`spec.md` 开头写着 `This document is normative`。从设计定位上看，把 Pi Durable 理解成一份 **「Agent Work 持久化协议（normative contract）」**，比单纯叫它「某个 Agent 框架的存储模块」更贴切。它把「一份进行中的 Agent 工作」抽象成四层契约：

1. **数据模型原语契约（§1–§3, §6）**：把一次 Agent 工作的全部语义状态收敛成五类严格 JSON 的标准记录——**Conversation**（可分叉的会话作用域）、**Entry**（不可变的对话历史条目）、**Task**（挂在会话上的持久化状态机，生命周期状态为 `pending / running / waiting / sleeping / completing / terminal`）、**Submission**（带幂等语义的外部输入收件箱）、**Document**（带 schema 版本号、以 Chord `base + delta` 增量演进的可变 JSON 状态）。
2. **执行与提交语义契约（§1, §4, §5）**：**单条串行 mutation line + 原子提交**，默认「只有落盘后才对外可见」（唯一例外是显式标记的 `deferred commit`，§4.1）；**Effect Sandwich（§5.2）** 要求外部副作用（LLM 请求、工具执行）拆成「提交意图 → 执行外部副作用 → 提交结果」；内置任务与第三方扩展任务统一获得 **结构化并发（§5.5）、定时休眠唤醒（§5.6）与信号传递（§5.7）**。
3. **存储后端契约（Storage Contract，§10–§11）**：运行时与底层存储解耦为一个很薄的 `Storage` 接口——核心是按批原子提交 `commit(batches, receive)`、单调递增的全局 ID 分配，以及基于游标的分页查询（`ConversationQuery / EntryQuery / TaskQuery / DocumentQuery`）。只要实现这个存储契约，同一套 Agent Work 就可以在 Memory、SQLite WAL、JSONL 目录等后端之间可移植地运行。
4. **观测与版本演进契约（§3.6, §9）**：向上通过 Chord 暴露 `watchDoc`、`ConversationView`、`TaskGraphView` 等只读响应式视图，让上层平台（如 Pi Roam）无需耦合底层存储即可实时观测任务图与会话；向未来兼容则靠 Document 内置版本号与纯函数迁移钩子，使长任务在代码发版后仍可按协议平滑恢复。

协议边界见 `spec.md` §13 Non-goals：

1. **它是「单写者（single-writer）持久化和恢复协议」，不是分布式多写同步协议**。`spec.md` §13 明确把 **CRDT / 离线多写合并（CRDT/offline multi-writer merge）** 列为 Non-goal，也不负责强制终止同一进程内的非协作扩展代码；跨机协作、多用户权限与实时协同由上层的 **Chord** 和 **Pi Roam** 补齐。
2. **它填补的是协议栈里目前最缺的一块**：社区在工具/资源对接层已经有 MCP，在 Agent 间通信层也有 A2A 等尝试，但在 **「Agent Work 状态的语义化持久化与迁移」** 这一层大多仍是各家产品的黑盒实现。Pi Durable 相当于把这一层抽离成了一份开源、可独立实现和复用的持久化协议。
