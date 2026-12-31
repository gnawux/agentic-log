---
title: "Lean 4 深度调研：从数学证明器到可验证 Coding Agent，用它写代码是个好主意吗？"
date: "2026-12-23 09:35"
category: "深度汇总"
tags: ["Lean 4", "Formal Verification", "Agentic", "AI Security", "Harness", "Pi-Lean"]
summary: "由开源项目 Pi-Lean（首个完全用 Lean 4 编写并自带形式化证明的 Coding Agent Harness）切入，系统梳理 Lean 4 作为通用函数式编程语言与定理证明器的双重定位、真实工程生态与局限，客观评估用 Lean 4 编写业务代码的得失，并深入剖析形式化验证对 Agent Coding 安全性的真正意义与边界。"
---

在 2026 年 12 月 23 日的日报中，我们收录了 AWS AI Labs 研究员 Yaroslav Kharkov 开源的 **[Pi-Lean](https://github.com/aws-samples/sample-minimal-lean-agent)**——首个完全用 **Lean 4** 编写、编译为原生二进制并自带机器检查形式化证明的 Coding Agent Harness。

这条消息打破了许多工程师的固有印象：过去提到 Lean，大家第一反应往往是陶哲轩、Mathlib 和纯数学定理的形式化证明。**Lean 4 居然能直接写 Coding Agent？它到底还能干什么？用它来写软件代码是个好主意吗？对 Agent Coding 的安全性又意味着什么？**

本文围绕这几个核心问题做一次系统的工程视角调研。

---

## 一、Lean 4 到底是什么？它都能干什么？

### 1. 双重身份：定理证明器 × 自举的通用函数式编程语言

很多人对 Lean 的印象还停留在 Lean 3 时代。2021 年起全面重构的 **Lean 4**（由 Leonardo de Moura 主导、现由 Lean FRO 维护）从设计之初就确立了**双重定位**：它既是基于**依值类型论（Dependent Type Theory）**的交互式定理证明器，也是一门**面向真实工程的通用函数式编程语言**。

二者之所以能无缝合体，底层依靠的是 **Curry-Howard 同构（命题即类型，证明即程序）**：在同一个语法与类型系统里，你既可以写普通的可执行函数，也可以为这些函数写数学命题（类型），并构造通过内核验证的证明项。

Lean 4 不是玩具语言，它本身就是**高度自举**的工程产物——Lean 4 编译器自身、包管理与构建工具 `Lake`、LSP 语言服务器以及文档系统 `Verso`，全部都是用 Lean 4 编写的。

### 2. 为什么它能编译成高性能原生程序？

传统定理证明器（如 Coq/Rocq、Isabelle）通常需要把代码「提取（Extract）」成 OCaml 或 Haskell 才能运行，而 Lean 4 直接走原生编译路线：

- **编译到 C 代码与原生二进制**：Lean 4 编译器将源码编译为 C，再由系统 C 编译器生成独立原生可执行文件，无需重型虚拟机。
- **引用计数 + 原地更新（Counting Immutable Beans）**：核心论文 [*Counting Immutable Beans*](https://arxiv.org/html/1908.05647v3)（Sebastian Ullrich & Leonardo de Moura）设计了一套针对不可变函数式语言的引用计数优化机制——当编译器在运行时检测到某个数据结构引用计数为 1（独占所有权）时，会自动把「不可变拷贝」优化为**原地破坏性更新（In-place Destructive Update）**，兼顾了纯函数式语义的可推理性与接近底层语言的内存效率。
- **支持命令式写法与跨语言 FFI**：通过 `do` 记法和 `IO` Monad，Lean 4 写出的业务逻辑与现代函数式/命令式语言非常接近；支持通过 FFI 与 C/C++ 互操作。根据 [Lean FRO Year 4 路线图](https://lean-lang.org/fro/roadmap/y4-1/)，官方还正在重点推进 **Nerodia**（受 Rust PyO3 启发的 Lean/Python FFI），目标是让占 AI 生态主导地位的 Python 项目可以直接零摩擦调用 Lean 模块。

### 3. Lean 4 今天实际在干的四类事情

| 应用场景 | 代表案例 | 核心价值 |
| --- | --- | --- |
| **形式化数学与 AI 数学** | Mathlib、Lean FRO [Tau Ceti / Palomar](https://lean-lang.org/fro/roadmap/y4-1/) | 机器检查的数学定理库，防止 AI 数学推理产生逻辑漏洞 |
| **高保障软件建模与差分测试** | **[AWS Cedar](https://aws.amazon.com/blogs/opensource/lean-into-verified-software-development/)**（开源授权策略引擎） | 用 Lean 4 写可执行形式化模型并证明安全属性，再以高速运行的 Lean 模型对 Rust 生产代码做大规模差分测试 |
| **直接编写可验证的软件与库** | **[Pi-Lean](https://github.com/aws-samples/sample-minimal-lean-agent)**、Lean FRO **Hex** 计算代数库 | 不再维护「模型 + 实现」两套代码，直接在可执行 Lean 源码上证明核心不变量 |
| **为既有系统代码（C/Rust）构造证明** | **Meta AI [Code Proof For Everybody](https://research.meta.ai/blog/code-proof-for-everybody)**（2026-12） | 将霍尔逻辑嵌入 Lean 4（LHL）并发布 `code-proof` Agent Skill，让 AI Agent 为 C 语言底层库生成机器验证的正确性证明 |

---

## 二、用 Lean 4 来写代码，是一个好主意吗？

先给一个直截了当的工程结论：**对于绝大多数常规业务应用，直接用 Lean 4 写全栈代码不是好主意；但对于「体积小、逻辑密集、状态机复杂、出一次 Bug 代价极高」的关键内核（权限引擎、协议/解析器、核心算法、Agent Harness 控制面），它正变得越来越有吸引力。**

我们可以从 Pi-Lean 这个鲜活的样本里，同时看到它的**惊人收益**与**现实代价**。

### 1. 为什么「好」？——以 Pi-Lean 抓出的真实 Bug 为例

Pi-Lean 移植自极简 Coding Agent Harness `pi`，整个仓库包含约 9k 行 Lean 实现代码和 3k 行证明代码，内置约 150 条机器检查定理（`LeanAgentProofs`），且全部证明不使用 `sorry`、`admit` 或 `native_decide`，仅依赖标准公理（`propext`、`Classical.choice`、`Quot.sound`）。

这种**「直接对生产源码做证明（Zero Translation Gap）」**带来了两个传统测试很难企及的优势：

1. **源码一改、证明即刻报警**：传统形式化方法往往先写业务代码再手写 TLA+ 规格，代码迭代两周后规格就成了过期文档；而在 Lean 4 里，证明文件直接 `import LeanAgent`，任何破坏核心不变量的改动都会在 `lake build LeanAgentProofs` 阶段直接编译失败。
2. **精准揪出单元测试极难覆盖的隐蔽漏洞**：根据 Pi-Lean 的 [`proofs/README.md`](https://github.com/aws-samples/sample-minimal-lean-agent/blob/main/proofs/README.md) 记录，仅第一轮写证明就暴露并修复了 **4 个真实实现 Bug**：
   - 工具调用结果（tool result）可能出现孤儿记录或重复记录；
   - 会话重载后，系统提示词（system prompt）各段落顺序可能错乱；
   - `truncateTail` 截断函数在边界条件下可能超出字节上限；
   - 不同工作目录的会话可能碰撞并共享同一个会话目录。

   而在后续安全审查与证明补全中，又发现了 **2 个关键隐患并完成证明修复**：
   - **Bedrock Bearer 请求 Host 注入漏洞（Section 11）**：此前 `arnRegion` 未校验存储的模型 ID ARN 字段，若模型目录被注入类似 `arn:aws:bedrock:x.example/:1:...` 的 ID，Bearer Token 与对话内容会被发送到 `bedrock-runtime.x.example`；修复后通过 4 条定理严格证明无固定端点时请求 Host 必落于 `bedrock-runtime.<region>.amazonaws.com`。
   - **上下文压缩后系统提示词重复发送（Section 12）**：修复后证明压缩快照在 JSON 往返序列化及重放后保持系统提示词段落完整一致。

此外，Lean 的信任根基极小——所有证明最终由极小巧的**内核（Kernel）**独立检查。Lean FRO 在 Year 4 路线图中还引入了 `lake check --paranoid`，允许用多个独立实现的外部内核（如 `nanoda`）对同一份证明交叉复核，把「证明器自身有 Bug」的风险压到极低。

### 2. 为什么「不适合全面替代主流语言」？——现实中的三道门槛

Pi-Lean 同样非常诚实地暴露了用 Lean 4 写通用软件的短板：

1. **第三方库与系统生态依然薄弱**：Pi-Lean 仓库没有任何 Lean 第三方包依赖，为了完成真实世界的 I/O，它不得不通过子进程直接调用外部工具——用 `curl` 做 HTTP 流式请求、用 AWS CLI v2 做 SigV4 签名、用 `/bin/bash` 执行命令、用 `stty` 驱动终端 TUI、用 `rg` 和 `fd` 做搜索。目前 Lean 4 的标准库仍在稳定化过程中，官方代码格式化工具和完善的网络/异步生态也在补齐途中。
2. **「纯核心」与「副作用层」的天然割裂**：Lean 内核只能对**纯函数（Pure Functions）**和可证明停机的递归进行推理；凡是涉及 `IO`（网络、文件、子进程）或 `partial` 函数（例如递归 JSON Schema 校验）的代码，都落在形式化证明的覆盖范围之外。因此开发者必须严格践行 **Functional Core, Imperative Shell（纯函数核心 + 薄 I/O 外壳）** 的架构约束。
3. **证明编写与维护成本**：即便在 Pi-Lean 这样精简的项目中，证明代码量也占到了约四分之一（3k / 12k 行）。如果业务需求天天大改、规约本身都在剧烈漂移，同步维护形式化证明对普通研发团队依然是沉重负担——不过随着 AI Agent 写证明的能力飙升，这一门槛正在快速下移。

### 3. 工程选型参考

| 场景类型 | 是否建议用 Lean 4 | 更务实的工程做法 |
| --- | --- | --- |
| 常规 Web/移动端 CRUD、快速试错业务 | **不建议** | TypeScript / Go / Python + 自动化测试 |
| 权限策略引擎、金融/账务规则、核心状态机、编解码/解析器 | **强烈值得评估** | 采用 **AWS Cedar 模式**（Lean 4 模型 + 差分测试）或通过 **FFI / Nerodia** 将 Lean 4 纯核心嵌入主流语言 |
| 高安全要求的 Agent Harness 控制面、安全基础设施 | **前沿探索期，价值极高** | 纯核心逻辑用 Lean 4 验证，或采用 **KiroLean 模式**为现有语言 Harness 自动生成 Lean 契约模型 |

---

## 三、对 Agent Coding 的安全性意味着什么？

把视角拉回到 AI 编程本身，Lean 4 的出现对 Agent Coding 的安全性有**两层决定性的正面意义**，以及**一条必须清醒认识的边界**。

### 1. 加固 Agent Harness 自身：把「控制面」变成可证明的状态机

今天的 Coding Agent 早已不只是「调一次大模型 API」那么简单，它的外围 **Harness** 实际上是一个高度复杂的交互式扩展状态机——负责上下文拼装与压缩、持久记忆、多工具编排、权限拦截、并发子任务与取消控制。任何一个边缘状态转换出错，都可能导致凭证泄露、上下文污染、越权调用或死循环。

除了像 Pi-Lean 这样直接用 Lean 4 重写 Harness，同一研究团队（Yaroslav Kharkov 等，AWS AI Labs）在 2026 年 12 月 21 日发表的论文 **[KiroLean: Lean-Checked Contracts for Context, Memory, and Tool Use in Agent Harnesses](https://arxiv.org/abs/2612.33911)** 给出了更具普适性的落地路径：

> 即使生产环境中的 Agent Harness 是用主流语言写的（论文以开源项目 KiroCrew 为对象），也可以让 Coding Agent 自动构建可执行的 Lean 模型、尝试证明所有权/工具权限/持久化/取消等安全契约，再结合**差分测试（Differential Testing）与反例回放（Counterexample Replay）**把模型层暴露的问题精准映射回真实代码，最终产出并合并了多个生产级修复补丁。

这意味着：**形式化验证不再要求你把整个系统推倒用 Lean 重写，它可以作为 Agent Harness 的「持续安全审计与契约层」融入现有工程体系。**

### 2. 重塑 AI 生成代码的信任范式：从「抽样测试」到「不可伪造的机器证明」

Agent Coding 时代最尖锐的安全矛盾是**速度与审查的失衡**：AI 几分钟就能生成数千行代码，人类 Review 根本看不过来，而单元测试永远只能检验有限的输入样本，且测试代码本身也可能由 AI 敷衍生成（甚至出现「为了过测而改断言」的作弊行为）。

Lean 4 带来的范式跃迁，本质上是利用了形式化验证极度不对称的数学特性——**「构造证明很难，但验证证明极快且无法作弊（Asymmetry of Verification）」**：

- 无论 AI Agent 在生成代码和证明的过程中经历了多少次试错甚至「幻觉」，只要最终产出的证明能够通过独立 Lean 内核的检查，该属性就在**所有可能输入**上严格成立，AI 没有任何办法「靠话术忽悠」内核。
- 这正是 2026 年底业界全面押注 **VeriCoding / Neuro-Symbolic Coding** 的核心逻辑：Meta AI 发布 [`code-proof`](https://research.meta.ai/blog/code-proof-for-everybody) 让 AI Agent 为 C 代码写 Lean 4 证明，Lean FRO 推出面向 AI Agent 交互的专用工具链 **`lean-beam`** 以及由 AI 根据规约同时产出代码与证明的 **Hex** 库。未来工程师的核心职责，将逐步从「逐行审查 AI 写的实现细节」上移到**「定义精准、无歧义的规约（Specification）与安全不变量」**。

### 3. 必须泼的一盆冷水：Lean 4 保得了什么，绝对保不了什么？

在为形式化验证感到兴奋的同时，切忌把它神化为「Agent 安全银弹」。Pi-Lean 自己的 [`SECURITY.md`](https://github.com/aws-samples/sample-minimal-lean-agent/blob/main/SECURITY.md) 就给出了极其坦诚的警示：

1. **防不了 Prompt Injection 与模型意图失控**
   Pi-Lean 默认无需审批、无沙箱地执行模型选择的 `bash`、`write`、`edit` 命令——如果工作区里的代码、文档或工具输出包含恶意 Prompt Injection，模型照样可能被诱导执行危险指令。**形式化证明只能保证「Harness 代码严格按设计逻辑运行」，无法保证「大语言模型本身不犯蠢、不被诱导」。**操作系统级沙箱（容器/MicroVM）、最小权限隔离、凭证剥离与关键操作的人类审批（HITL）依然是不可替代的防线。
2. **存在「规约鸿沟（Specification Gap）」**
   数学证明只能担保「实现满足你写下的定理」，却无法担保「你写下的定理已经涵盖了所有真实世界的威胁」。例如 Pi-Lean 在 Section 11 中也坦承：定理保证了无固定端点时请求必然发往 `amazonaws.com` 域名下，但不校验该前缀是否真的是合法 AWS Region，也不覆盖底层 `IO` 函数调用 `curl` 时的行为。规约写漏了，漏洞就会从缝隙里溜走。
3. **可信计算基（TCB）外溢**
   只要系统还依赖 `IO`、FFI、外部 CLI（如 `curl`、`bash`）、操作系统权限模型与第三方供应链，形式化证明就只守住了纯逻辑内核那一环。Agent 系统的整体安全，永远是**「形式化验证（守逻辑）+ 沙箱与凭证隔离（守运行时）+ 审批与审计（守业务边界）」**的纵深防御。

---

## 四、总结与展望

回到最初的三个问题：

1. **Lean 4 都能干什么？** 它早已不只是数学家的证明器，而是能编译为高性能原生二进制的通用函数式编程语言，覆盖形式化数学、高保障软件建模（AWS Cedar）、直接编写可验证核心软件（Pi-Lean / Hex）以及为 C/Rust 等既有系统代码提供机器证明（Meta `code-proof`）。
2. **用它写代码是个好主意吗？** 拿它写全栈业务应用目前生态太薄、性价比偏低；但拿它写**核心安全逻辑、状态机、策略引擎与可验证契约层**，配合纯核心 + 薄 I/O 壳架构（或未来的 Python/C FFI），是一个越来越具现实可行性的好主意。
3. **对 Agent Coding 安全意味着什么？** 它一方面让 Agent Harness 自身的关键逻辑可以被数学证明而非仅靠单测碰运气；另一方面，在 AI 能替人类承担大部分证明搜索成本的今天，它提供了破解「AI 代码生成太快、人类 Review 不过来」困局的终极验证锚点——前提是与沙箱、最小权限和运行时护栏协同配合，而不是试图取代它们。

---

### 参考资料

- Pi-Lean 开源仓库：[aws-samples/sample-minimal-lean-agent](https://github.com/aws-samples/sample-minimal-lean-agent)（含 [`proofs/README.md`](https://github.com/aws-samples/sample-minimal-lean-agent/blob/main/proofs/README.md) 与 [`SECURITY.md`](https://github.com/aws-samples/sample-minimal-lean-agent/blob/main/SECURITY.md)）
- KiroLean 论文（2026-12-21）：[*KiroLean: Lean-Checked Contracts for Context, Memory, and Tool Use in Agent Harnesses*](https://arxiv.org/abs/2612.33911)
- AWS Open Source Blog：[*Lean Into Verified Software Development*](https://aws.amazon.com/blogs/opensource/lean-into-verified-software-development/)（AWS Cedar 实践）
- Meta AI Blog（2026-12-14）：[*Code Proof For Everybody*](https://research.meta.ai/blog/code-proof-for-everybody)
- Lean FRO 官方路线图：[*The Lean FRO Year 4 - Part 1 Roadmap*](https://lean-lang.org/fro/roadmap/y4-1/)
- Lean 4 内存管理核心论文：[*Counting Immutable Beans: Reference Counting Optimized for Purely Functional Programming*](https://arxiv.org/html/1908.05647v3)

## 延伸讨论

- [Issue #10：针对 lean 4 的拓展讨论](https://github.com/gnawux/agentic-log/issues/10)

### Issue #10：针对 lean 4 的拓展讨论 讨论整理

[Issue #10](https://github.com/gnawux/agentic-log/issues/10) 针对本文提出三个问题：Lean 4 是否也是一门函数式语言？学习它是否需要 Haskell 或 Lisp 基础？用 Lean 4 写关键规则时，怎么和已有代码交互？提问原文见 [Issue #10 正文](https://github.com/gnawux/agentic-log/issues/10)，完整回答见 [这条评论](https://github.com/gnawux/agentic-log/issues/10#issuecomment-7977327524)。

#### Lean 4 是函数式语言吗？学它需要 Haskell 或 Lisp 基础吗？

**是的。** Lean 4 是一门严格求值（strict）、纯函数式、带依值类型（dependent types）的编程语言。官方教材 [*Functional Programming in Lean*](https://lean-lang.org/functional_programming_in_lean/Introduction) 开篇就给出了这个定位。因为 Lean 4 同时兼任定理证明器和通用编程语言，你可以把它当成一门强类型的现代函数式语言来写业务/规则逻辑，再在同一个语言里为这些函数写数学性质并让内核检查证明。

**不需要 Haskell 或 Lisp 基础。**

- **官方前置要求**：*Functional Programming in Lean* 明确说明，**不要求**熟悉 Haskell、OCaml 或 F# 等函数式语言，只要掌握主流语言（Python、Go、Java、C/C++、TypeScript 等）里函数、循环、数据结构等基础概念就能直接上手。
- **和 Haskell 的关系**：语法和概念上确实与 Haskell/ML 系一脉相承（代数数据类型、模式匹配、Type Class、Monad、`do` 记法），有 Haskell 或 Rust 经验会更快进入状态。但 Lean 4 采用**严格求值**（和主流语言一致，不像 Haskell 那样惰性求值），而且在 `do` 块里支持 `let mut`、`for`/`while` 等近似命令式的写法（编译器会自动转换为纯函数状态传递），实际写常规逻辑的心智负担比 Haskell 更接近主流工程语言。
- **和 Lisp 的关系**：Lean 4 走的是 ML / 强静态类型路线，和 Lisp 的动态类型与 S-表达式风格差异很大，学 Lean 4 并不需要 Lisp 基础。只有在深入写 Lean 4 的语法扩展和元编程 Macro 时，Lisp 的「宏/代码即数据」直觉才会成为加分项。
- **真正的学习门槛**：不在「函数式语法」，而在**依值类型与证明思维**——把「系统不变量」精确形式化为类型命题（`Prop`），并用归纳法或 tactic 构造机器可检的证明。这也是当下 Coding Agent / LLM 最擅长帮你分担的部分。

如果想快速体验，工程向推荐直接看官方免费的 [*Functional Programming in Lean*](https://lean-lang.org/functional_programming_in_lean/Introduction)，证明向可以配合 [*Theorem Proving in Lean 4*](https://lean-lang.org/theorem_proving_in_lean4/)。

#### 用 Lean 4 写关键规则，怎么和已有代码交互？

工程落地时通常有 **4 种交互模式**，可以按延迟要求和集成成本来选。

**1. 独立原生二进制 + 进程间通信（CLI / JSON-RPC / 本地 Sidecar）——最推荐的起步方式**

Lean 4 直接编译为无重型 VM 的原生二进制。可以把关键规则引擎（如权限策略评估、状态机跃迁检查、Agent 工具调用守卫）封装成一个独立的 Lean 4 可执行文件或轻量常驻进程，主系统（Python/Go/TS/Java/Rust）通过 `stdin/stdout` JSON、Unix Domain Socket 或本地 HTTP/RPC 调用它。

- **优点**：完全避开跨语言 ABI 和内存管理坑，部署简单、故障隔离，且规则核心仍保有完整的机器证明保证。
- **适用**：绝大多数策略校验、风控/审批规则、Agent Harness 控制面场景。

**2. 通过 C ABI / FFI 进程内直接调用（`@[export]` / `@[extern]`）——低延迟嵌入式集成**

Lean 4 官方提供基于标准 C ABI 的双向 [Foreign Function Interface (FFI)](https://lean-lang.org/doc/reference/latest/Run-Time-Code/Foreign-Function-Interface/)：

- **已有代码调 Lean（Reverse FFI）**：在 Lean 侧用 `@[export sym]` 导出未修饰的 C 符号，配合构建工具 `Lake` 编译成静态库或动态库（`.a`/`.so`/`.dylib`），供 C/C++（或通过 C FFI 桥接的 Rust/Go/Python）链接调用。宿主进程在首次调用前需按官方规范初始化 Lean 运行时与模块（如 `lean_setup_args`、`initialize_<pkg>_<Module>(builtin)`、`lean_io_mark_end_initialization()`；非 Lean 线程需调用 `lean_initialize_thread()` / `lean_finalize_thread()`）。
- **Lean 调已有 C/C++ 库（Forward FFI）**：在 Lean 侧用 `@[extern "sym"]` 绑定外部 C 函数并链接对应库。

需要注意的两个工程边界：

1. 官方文档明确标注当前 FFI 仍属 *unstable*，且**暂不支持直接按值传递 C `struct`**——跨边界只能传基础标量（`UInt8`..`UInt64`、`Float`、`USize` 等）或 `lean_object *`（需要正确维护引用计数 `lean_inc`/`lean_dec`，或用 `@&` 借用标记）。复杂结构通常建议在边界上走字节流/JSON 序列化，或写一层极薄的 C 胶水。
2. **可信计算基（TCB）边界**：跨过 FFI 之后的 C / 宿主胶水代码不在 Lean 内核的证明覆盖范围内，因此 FFI 层应尽量薄、逻辑尽量留在 Lean 侧。

**3. Python 生态专用桥接**

如果现有代码以 Python 为主，除了上述 Sidecar 或 C FFI + `ctypes`/`cffi` 之外，社区已有如 [`lean.py`](https://github.com/BasisResearch/lean.py) 的实验性绑定；同时如原文提到的，[Lean FRO Year 4 路线图](https://lean-lang.org/fro/roadmap/y4-1/) 正在推进类似 Rust `PyO3` 的官方 Lean/Python FFI 项目 **Nerodia**，未来 Python 直接调用 Lean 模块的门槛会显著降低。

**4. 「可执行规范 + 差分测试」模式（不引入 Lean 运行时，AWS Cedar 路线）**

如果线上服务不想引入任何 Lean 运行时或 FFI，也可以采用 AWS Cedar 的工业实践：用 Lean 4 写关键规则的**可执行规范（Executable Spec）并完成数学证明**，线上依然运行原有的 Rust/Go/Java 实现；在 CI 中把 Lean 模型当成 **Reference Oracle**，用大规模随机/模糊测试做**差分测试（Differential Testing）**，持续验证生产实现与已证明的 Lean 规范输出严格一致。

**选型建议**：

- 想低风险快速落地：优先选 **模式 1（独立二进制 + JSON/Sidecar）** 或 **模式 4（Lean 规范 + 差分测试）**；
- 确实有进程内微秒级调用需求、且团队熟悉 C/Rust FFI：再采用 **模式 2（`@[export]` + 薄 C 胶水层）**。
