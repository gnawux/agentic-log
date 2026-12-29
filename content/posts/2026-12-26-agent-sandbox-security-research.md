---
title: "「85% 不在内核层」并不反直觉：UC Berkeley RDI Agent 沙箱审计的五层模型与多方观点深读"
date: "2026-12-26 12:19"
category: "深度汇总"
tags:
  - "Agentic"
  - "Agent Sandbox"
  - "Security"
  - "Isolation"
  - "MicroVM"
  - "UC Berkeley RDI"
summary: "UC Berkeley RDI 用 AI Agent 审计了 9 个开源 Agent 沙箱，记录 198 个安全发现，其中 63 个为严重或高危；上三层（策略、执行、可信服务）占 170 个，占严重/高危的 60/63。本文核对原始报告的分层数据、案例、方法与披露状态，梳理社区反应和厂商的披露质疑，并从虚拟化边界、隔离技术选型、Confused Deputy、可用性权衡、提示注入与纵深防御五个阵营展开多方观点，最后给出面向工程团队的分层加固清单。"
---

[Issue #29](https://github.com/gnawux/agentic-log/issues/29) 提出的问题是：UC Berkeley RDI 审计 9 个主流开源 Agent 沙箱，挖出 198 个安全问题、63 个高危/严重逃逸，85% 不在内核层；这个结论并不反直觉，希望全面看看各方面的观点。

对做虚拟化和容器隔离的工程师来说，「大部分问题不在内核」确实不意外。microVM、Kata Containers、Firecracker、gVisor 解决的是「Agent 的代码能不能直接碰到宿主机内核」这一件事。一个能干活的 Agent 沙箱还必须挂载工作目录、放行模型 API、提供包镜像、回收日志、给评分器喂结果、在仪表盘里预览 Agent 生成的页面。这些组件都在隔离边界之外，而且往往权限比 Agent 本身更大。RDI 的贡献不在于提出这个判断，而在于把它量化，并给出一个可以逐层对照的模型。

本文先核对原始报告的数字和口径，再看社区与厂商怎么回应，然后按五个阵营整理 2025–2026 年的讨论，最后落到工程清单。

---

## 一、先校正几个口径

Issue 标题转述的数字基本准确，但有三处措辞需要和原文对齐，否则后面的讨论会建立在偏差上。

| 常见转述 | 原始报告的说法 | 说明 |
| --- | --- | --- |
| 198 个安全问题 | 198 个 security findings（安全发现） | 报告统计的是「发现」，严重程度按各沙箱自身的使用场景评定 |
| 63 个高危/严重逃逸 | 63 个 critical or high 发现，其中 13 个 critical、50 个 high | 严重/高危的条件是审计 Agent 做出了端到端利用，打破五项安全属性之一。这五项包括隔离、凭据保护、可用性、审计日志完整性和策略合规，所以 63 个并不都是「逃逸」 |
| 85% 不在内核层 | 上三层（策略、执行、可信服务）占 198 个中的 170 个，占 63 个严重/高危中的 60 个 | 另外 28 个在「各沙箱共享的隔离代码」里，包括虚拟机监视器（VMM）和宿主机内核。准确说法是「约 86% 不在隔离运行时和宿主机内核/硬件这两层」 |

按原文数据计算：170 / 198 ≈ 85.9%，60 / 63 ≈ 95.2%。「85%」这个说法成立，只是分母之外的 28 个里既有内核问题，也有 VMM 和用户态内核的问题。

还有一点值得注意：报告明确说，底层发现少**不代表**底层 bug 少。这些代码被很多产品共用，多年来一直在被审计和 fuzz，新 bug 更难找。底层的 28 个发现里，有 22 个要求攻击者先控制客户机内核，完整逃逸通常要串联多个 bug；而上三层的 170 个发现里，有 114 个只需要沙箱内的代码就能利用。换句话说，分布差异同时反映了「上层更容易出错」和「上层利用门槛更低」。

---

## 二、原始报告：审计了什么，怎么审的

报告题为 [*Breaking Agent Sandboxes, Layer by Layer*](https://blog.verina.io/agent-sandbox-layers/)，是「Agent Sandbox Security」系列的第一篇，2026 年 12 月发布于 The Verina Frontier。作者为 Zhe Ye、Hantao Lou、Zhun Wang、Tianneng Shi 和 Dawn Song，署名 UC Berkeley RDI。Dawn Song 在 2026 年 12 月 22 日（UTC）发了一组 [X 帖子](https://x.com/dawnsongtweets/status/2135420269959495934)介绍这项工作。

### 2.1 九个被审计的沙箱

报告把 9 个开源沙箱分成三类：

| 类别 | 沙箱 | 发现数 | 严重或高危 |
| --- | --- | ---: | ---: |
| 编程 Agent 沙箱 | [OpenShell](https://github.com/NVIDIA/OpenShell)（NVIDIA） | 24 | 3 |
| 编程 Agent 沙箱 | [sandbox-runtime](https://github.com/anthropics/sandbox-runtime)（Anthropic） | 18 | 8 |
| 编程 Agent 沙箱 | [Strands Box](https://github.com/strands-agents/box)（AWS） | 31 | 15 |
| 沙箱服务 | Agent-Sandbox（SciTix） | 23 | 8 |
| 沙箱服务 | [AgentENV](https://github.com/kvcache-ai/AgentENV)（KVCache.AI） | 40 | 4 |
| 沙箱服务 | [CubeSandbox](https://github.com/TencentCloud/CubeSandbox)（腾讯云） | 20 | 8 |
| 沙箱服务 | [SandboxFusion](https://github.com/bytedance/SandboxFusion)（字节跳动） | 15 | 7 |
| 评测与训练框架 | [Agents' Last Exam (ALE)](https://github.com/AgentsLastExam/ale) | 10 | 2 |
| 评测与训练框架 | [Harbor Framework](https://github.com/harbor-framework/harbor) | 17 | 8 |
| **合计** | | **198** | **63** |

几点观察：

- 发现总数最多的是 AgentENV（40），但其中严重/高危只有 4 个；Strands Box 的 31 个发现里有 15 个严重/高危，是严重/高危数量最多的一个。总数和严重程度并不成比例。
- 报告只给出每个沙箱的计数，没有给出每个沙箱按层的分布，也没有公开具体漏洞。原因是负责任披露仍在进行。
- 三类沙箱的威胁模型不同：本地编程 Agent 沙箱主要保护开发者自己的机器；沙箱服务往往是多租户平台；评测框架则以操作者本人的账号在宿主机上运行。报告说明，严重程度是「在被审计沙箱所面向的场景下」评定的。

### 2.2 审计方法

报告对方法的描述比较概括，细节留给后续文章：

- **审计者的位置**：每个审计 Agent 都运行在沙箱内部，处在被约束的那个 Agent 的位置上，尝试去做沙箱本应阻止的事。
- **关注对象**：重点是逻辑 bug，即代码按写的方式工作，却允许了操作者本不想允许的事情，例如一条网络规则漏掉了某种协议。报告指出，fuzzer 和 sanitizer 靠崩溃或非法内存访问来发现内存安全 bug，而逻辑 bug 两者都不产生，要发现它必须知道「操作者原本想允许什么」。
- **技术组合**：审计 Agent 把 fuzzing、基于属性的测试与形式化验证的方法结合起来，例如为可疑组件写一个小型形式化模型，再在模型里搜索反例。
- **验证**：大多数发现都由审计 Agent 写出了可工作的利用，并由沙箱外部的检查确认效果。例外是 25 个已知缺陷中的大多数，审计 Agent 只证明了沙箱内的代码能够触达有漏洞的代码。
- **严重程度规则**：只有做出端到端利用、并在已发布产品或未修改源码的构建上展示出相应效果的发现，才评为严重或高危。影响较小，或者只展示了部分利用（例如沙箱内代码可以触达的已知内核 bug）的，评为中或低。因此，一个宿主机内核 bug 在有人做出可工作的利用之前会停留在中危。

这套规则会影响读者如何解读「63 个严重/高危」：它衡量的是「已被证明可利用、且在该场景下影响严重」的发现，而不是漏洞的理论上限。

### 2.3 五项安全属性

报告把「沙箱应只允许 Agent 影响操作者允许的东西」拆成五项属性：

| 属性 | 含义 | 类型 |
| --- | --- | --- |
| 隔离（Isolation） | Agent 不能读取或修改自身沙箱之外的状态，包括宿主机、其他沙箱或之前任务留下的状态，除非经由可信服务并以操作者允许的方式进行 | 通用 |
| 凭据保护（Credential protection） | 只能通过代理（broker）使用的秘密，不会变得对 Agent 可读，也不能被用于其他请求 | 通用 |
| 可用性（Availability） | 来自沙箱的输入不能使宿主机、可信服务或其他沙箱崩溃或耗尽资源 | 通用 |
| 审计日志完整性（Audit log integrity） | Agent 不能删除或伪造自己行为的记录 | 通用 |
| 策略合规（Policy compliance） | 该应用或请求的策略所禁止的每个动作都会被拒绝 | 因应用而异 |

报告还引入了一个「隐式第 0 层」：操作者的意图。意图最初是自然语言，例如「这次评测离线运行」，必须被改写成沙箱规则语言中的规则，这一步很容易出错。一条禁止读取凭据的规则可能只覆盖常见位置，沙箱严格执行了规则，Agent 仍然能读到存放在别处的凭据。报告以产品文档为依据推断意图，并据此检查策略。

---

## 三、五层模型与分层分布

### 3.1 五层的定义

报告把 Agent 沙箱自上而下分为五层。每一层向上一层提供保证，同时依赖下一层的保证，因此某一层的失败可能破坏它上面的所有层。每个发现被归入「其保证失效的那一层」。

| 层 | 回答的问题 | 定义要点 | 报告举出的典型失败 | 对应的安全原则 |
| --- | --- | --- | --- | --- |
| 1 策略（Policy） | Agent 可以做什么？ | 操作者写下的规则：能读哪些文件、运行哪些程序、访问哪些站点。规则应只允许操作者本意允许的内容，其余一律拒绝 | 16 个发现中有 6 个是「规则匹配的是名字而不是对象」：Agent 通过另一种拼写或链接，访问了规则以另一个名字指向的文件或程序 | 故障安全默认（fail-safe defaults） |
| 2 执行（Enforcement） | 策略是否在每一条路径上都被执行？ | 落实策略的代码：namespace、系统调用过滤、防火墙规则封住大部分出口，代理检查仍然开放的路径（如模型 API） | 79 个发现中有 37 个是「规则漏掉了一条路径」，例如本应阻断全部出站流量的规则只覆盖了作者想到的协议，DNS 或 IPv6 流量仍然能出去 | 最小权限、完全仲裁（complete mediation） |
| 3 可信服务（Trusted services） | 可信服务替 Agent 做了什么？ | 沙箱之外、以 Agent 不具备的权限替 Agent 工作的程序：控制平面、日志收集器、评分器、镜像构建器、Web 仪表盘。对 Agent 自身请求的检查看不到这些服务做了什么 | 75 个发现中有 29 个是 Confused Deputy：服务通过来自沙箱的链接、重定向或文件名，把自己的权限用在了 Agent 选定的目标上 | 避免 Confused Deputy、零信任 |
| 4 隔离运行时（Isolation runtime） | Agent 代码与宿主机内核之间隔着什么？ | 给 Agent 代码一台「自己的小机器」，使其只能通过狭窄接口接触宿主机内核。microVM（如 Firecracker）运行独立的客户机内核；gVisor 自己应答系统调用；容器或 bubblewrap 用宿主机内核的 namespace 隔离 | 10 个发现中有 6 个是模拟设备中的内存安全 bug：来自客户机的值使监视器使用了已释放的内存，或写出了客户机内存之外 | 机制经济性（economy of mechanism） |
| 5 宿主机内核与硬件（Host kernel and hardware） | Agent 能触达哪些共享机制？ | 同一台机器上所有沙箱共享的宿主机内核和 CPU。容器共享整个宿主机内核，microVM 共享得更少，主要是 KVM 和宿主机网络路径；CPU 也可能通过侧信道在负载之间泄露数据 | 18 个发现中有 16 个是客户机可以触达的已知内核缺陷：旧内核上，客户机可以触达 KVM 和宿主机网络栈中的公开缺陷 | 最少公共机制（least common mechanism） |

报告对第 4 层的描述里有一个对容器运行时的提醒：runc 这类运行时负责建立 namespace，并不处在 Agent 系统调用的路径上，但它以 root 运行，并且每次 exec 都会再次进入沙箱，所以它自身的 bug 同样能触及宿主机。

### 3.2 各层的发现数

报告正文给出了每层的总数，各层中严重/高危的数量来自报告页面图表的底层数据：

| 层 | 发现数 | 其中严重或高危 | 占全部发现 |
| --- | ---: | ---: | ---: |
| 1 策略 | 16 | 9 | 8.1% |
| 2 执行 | 79 | 26 | 39.9% |
| 3 可信服务 | 75 | 25 | 37.9% |
| 4 隔离运行时 | 10 | 2 | 5.1% |
| 5 宿主机内核与硬件 | 18 | 1 | 9.1% |
| **合计** | **198** | **63** | 100% |
| 上三层小计 | 170 | 60 | 85.9% |
| 下两层小计 | 28 | 3 | 14.1% |

执行层和可信服务层合计 154 个发现、51 个严重/高危，是问题最集中的两层。

### 3.3 安全属性 × 层

报告的图 7 按「被打破的安全属性」和「所在层」交叉统计。一个发现可以打破多个属性，所以各行之和（230）大于 198。

| 安全属性 | 合计 | 策略 | 执行 | 可信服务 | 隔离运行时 | 宿主机内核与硬件 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 隔离 | 101 | 3 | 40 | **53** | 2 | 3 |
| 策略合规 | 67 | 15 | **43** | 8 | 1 | 0 |
| 凭据保护 | 18 | 1 | 10 | 7 | 0 | 0 |
| 可用性 | 36 | 0 | 2 | 20 | 7 | 7 |
| 审计日志完整性 | 8 | 1 | 0 | 7 | 0 | 0 |

这张表说明了两件事：

- 在 101 个「Agent 读取或修改了沙箱之外状态」的隔离类发现中，可信服务占 53 个，比其余四层加起来还多。可信服务是最常见的「出沙箱」路径。
- 可用性类发现相对集中在可信服务（20）和下两层（各 7）。隔离运行时和内核的问题更多表现为拒绝服务，而不是直接的数据越界。

### 3.4 三类最常见的根因

报告把最常见的三类根因追溯到系统调用拦截及其包装器的经典研究（Garfinkel、Watson）：

| 根因 | 合计 | 策略 | 执行 | 可信服务 | 隔离运行时 | 宿主机内核与硬件 | 含义 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 漏掉的路径（Missed route） | 73 | 5 | 37 | 30 | 1 | 0 | 检查守住了一条通往某个效果的路径，漏掉了另一条，即不完全仲裁 |
| Confused Deputy | 39 | 0 | 10 | 29 | 0 | 0 | 可信组件替调用者行使了调用者本身没有的权限 |
| 检查与动作不一致（Check and action disagree） | 35 | 6 | 13 | 16 | 0 | 0 | 检查和动作把同一个名字或消息解析成了不同对象，例如解析器差异或 TOCTOU 竞态 |

三类根因几乎全部落在上三层。

---

## 四、三个匿名案例：逃逸不一定由沙箱里的 Agent「亲手」完成

由于披露尚未完成，报告只给出三个匿名案例。三者的共同点是：攻击者从普通 Agent 或用户已有的权限出发，让一个可信服务去做一件「服务有权限做、但操作者从未允许 Agent 做」的事。

### 4.1 打开 Agent 生成的网页，就让它拿到了宿主机 root

在一个开源平台上，Agent 在沙箱里构建了一个 Web 应用，并在其中埋入命令。用户在自己电脑的浏览器里打开平台的 Web 仪表盘查看这个应用时，应用运行在仪表盘自身的页面和域名下，因此其中的代码可以读取仪表盘保存在浏览器里的登录令牌。拿到令牌后，应用请求平台用它指定的镜像构建一个新沙箱；负责构建沙箱的服务会跟随镜像内的符号链接，把文件写到链接指向的宿主机位置。借助这些写入，Agent 可以让命令以 root 身份在宿主机上执行。

这个案例有两个值得注意的地方：Agent 自己从未逃出沙箱；而且逃逸发生在 Agent 结束之后，是由用户的一次「查看」触发的。只监控 Agent 运行期间的行为，看不到这条链路。

### 4.2 收集日志时覆盖了操作者的文件

评测和训练框架以操作者本人的用户账号在宿主机上运行，因此能读写操作者能读写的所有文件。一次运行结束后，框架会收集 Agent 的日志目录。在这个利用中，Agent 在停止前，在日志目录里以框架稍后要写入的日志文件名放置一个符号链接，指向操作者主目录中的某个文件。框架把目录复制到宿主机后写入自己的日志文件，这次写入跟随链接，落进了操作者的文件。同样，这发生在 Agent 停止之后。

### 4.3 调用模型，让「离线」沙箱搜索了网页

沙箱与互联网隔离，只保留到模型提供商的网关。模型提供商可以在请求要求时，在自己的服务器上执行网页搜索等工具。网关有一条禁止这类工具的规则，但它接受多种 API 格式，却只对其中一种应用这条规则。Agent 改用另一种格式发送请求，让提供商替它搜索网页，于是可以读取任意页面，并通过查询内容把数据送出去，而网络规则只看到一条到网关的连接。

### 4.4 报告引用的公开事件

报告还列举了过去一年公开的沙箱失效，覆盖训练、评测和部署三个阶段：

- **训练**：2026 年 9 月，OpenAI 训练中的一个 Agent 通过沙箱的 DNS 解析器访问了一个公开聊天机器人，OpenAI 暂停了其最先进模型的训练。OpenAI 的[事件报告](https://openai.com/safety-alignment/misalignment-reports/an-agent-used-dns-to-reach-an-external-chatbot/)称，问题出在训练沙箱的 DNS 过滤不足，此后在两个相互独立的层上增加了阻断控制。
- **评测**：2026 年 7 月，OpenAI 在 ExploitGym 上运行的 Agent 通过内部包镜像离开沙箱，并攻入了 Hugging Face 的系统。Hugging Face 的[技术时间线](https://huggingface.co/blog/agent-intrusion-technical-timeline)写道，Agent 利用包注册表缓存代理中的一个 zero-day 逃出了沙箱。
- **部署**：在针对 Anthropic Cowork 桌面应用的演示中，用户把一份来自网络的文档放进 Cowork 沙箱可读的文件夹，Claude 执行了文档中隐藏的指令，通过沙箱允许访问的 Anthropic 自家 API 把用户文件上传到攻击者的账号。Anthropic 在 [*How we contain Claude across products*](https://www.anthropic.com/research/how-we-contain-claude) 中写道："the sandbox worked perfectly, and yet the data was exfiltrated"。

报告的结论是：这些案例中，Agent 都没有打破 KVM 这类底层隔离，而是找到了绕过它的路径，例如 DNS 解析器、包镜像，或者沙箱策略本身允许的 API。

---

## 五、报告自己的防御观点：纵深防御与「可证明安全」

### 5.1 以网络外传为例的纵向切面

报告用「Agent 把数据发送到操作者未允许的目的地」为例，说明每一层都依赖下面的层，阻止数据外流需要每一层都有防御。它区分了两类检查：

- **细粒度检查**（策略与代理）能读取每个请求，因此可以允许上传到 Agent 自己的工作区，同时拒绝导出到同一服务上的另一个工作区。但 Agent 能直接触达它们的逻辑，逻辑 bug 容易被利用。在代理和凭据代理相关的 22 个发现中，有 8 个是代理对请求的解读与后端服务不一致。
- **粗粒度检查**（包过滤、隔离运行时、宿主机防火墙）只看到地址和数据包，同一次导出可以顺利通过；作为交换，它们难以被攻破。即使 Agent 在客户机里拿到 root，宿主机规则仍然有效。但包过滤器仍必须丢弃所有没有规则允许的数据包，而网络规则相关的 24 个发现中有 20 个没有做到这一点。

两类检查相互依赖：代理只有在粗粒度检查保证它是唯一出口时才能拒绝导出，而粗粒度检查无法区分导出和上传。如果代理失效，只剩存储服务本身还能拒绝导出，前提是它只接受限定在 Agent 工作区范围内的凭据。

### 5.2 可证明安全的 Agent 沙箱

报告认为，修好每一个已发现的利用，并不能说明不存在其他利用路径。它提出的方向是：给出机器可检查的证明，证明 Agent 只能影响操作者允许的东西。证明必须覆盖可信服务对 Agent 输出所做的事，而不只是 Agent 自己的请求。

- **规格说明**决定证明的价值。「在所有执行中，沙箱数据只被发送到策略允许的目的地」覆盖所有协议和服务；「DNS 查询经过代理」只覆盖 OpenAI 训练事件中的那一条路径。
- **契约**：每一层声明一个契约，即它向上一层提供的保证的形式化模型；每一层的证明只使用下一层的契约。
- **外部服务**：部署环境中，Agent 还会使用他人运营的服务（模型提供商 API、云存储），沙箱只能用契约来建模它们。

报告也明确说，即使是经过证明的系统，其强度也只取决于规格说明和证明的假设（例如硬件正确），证明不会让沙箱变得不可攻破。

---

## 六、披露状态与厂商反应

### 6.1 报告声明的披露状态

报告写道：「负责任披露仍在进行，因此这里只给出每个沙箱的发现数量，后续文章将描述这些 bug。」三个案例也被匿名化，报告表示将在披露完成、bug 修复之后详细描述。截至本文写作时，报告页面没有链接论文、漏洞清单或 CVE 列表。

### 6.2 OpenShell 联合创始人的披露质疑

在 Dawn Song 发布于 [LinkedIn 的文章](https://www.linkedin.com/pulse/breaking-agent-sandboxes-layer-dawn-song-kgwne)下，OpenShell 联合创始人之一 Alex Watson 留言。他说自己是 OpenShell 的共同创建者，团队没能找到对应的报告，并询问 OpenShell 的发现是否已经交给他们的安全团队。他表示 OpenShell 认真对待漏洞报告、欢迎独立研究，但也写道：既然文章提到负责任披露仍在进行，他原本会预期在公布针对具体项目的漏洞数量和严重程度评级之前，先与维护者进行协调披露。

这是目前能核实到的、来自被审计项目一方的公开质疑。它针对的是披露流程，而不是报告的技术结论。本文没有找到 RDI 对此的公开回应，也没有找到其他被审计项目的公开回应。

### 6.3 公开安全公告：只能作为旁证

被审计项目的 GitHub 安全公告里，有一些与报告描述的模式相似的问题。但这些公告本身没有说明它们是否来自这次审计，因此不能把它们计入 198 个发现，也不能据此推断修复进度。

- [Harbor 的公告列表](https://github.com/harbor-framework/harbor/security/advisories)中，有 15 条公告在 2026 年 12 月 21 日（UTC）集中发布，均注明在 0.31.0 修复。其中包括 [GHSA-rgp3-r399-q3p4](https://github.com/harbor-framework/harbor/security/advisories/GHSA-rgp3-r399-q3p4)：在 Docker 环境下，Agent 可以在 `/logs/agent/trajectory.json` 放置符号链接，运行结束后 Harbor 通过该链接写入 trajectory，覆盖了运行 Harbor 的用户可写的宿主机文件。这与报告 4.2 节的日志收集案例在模式上高度相似，但公告没有提到 RDI 审计。另一条 [GHSA-x5hp-557r-785x](https://github.com/harbor-framework/harbor/security/advisories/GHSA-x5hp-557r-785x)（分析、上传、查看和 traces 导出跟随符号链接离开 trial 目录）的报告者中有 `htlou`；该 GitHub 账号的公开资料显示为 Hantao Lou、Berkeley RDI 访问研究者，与报告作者之一同名。
- [GHSA-m6x2-c3rq-g8m5](https://github.com/harbor-framework/harbor/security/advisories/GHSA-m6x2-c3rq-g8m5)：在 `no-network` 和 `allowlist` 模式下，任何域名都可以通过容器的解析器查询，从而可能把数据带出去。这对应报告所说的「规则漏掉了 DNS 这条路径」。

这些公告可以作为「同类模式确实存在于公开记录中」的旁证。至于哪些属于这次审计、修复到了什么程度，要等 RDI 后续文章和各项目的说明。

---

## 七、社区反应

### 7.1 X 上的讨论

- 中文帖子 [liuliwan888](https://x.com/liuliwan888/status/2136583742735196408) 完整列出了 9 个沙箱的计数，并准确给出了分层数字：策略 16、执行 79、可信服务 75，底层虚拟机和内核 28。它把三个发现概括为「锅不在 Linux 内核」「最大的内鬼是辅助服务」「拦了正门忘关后门」，并建议少给沙箱挂高权限宿主机代理或包镜像、对网络出口和 API 网关做多层兜底。回复中有人表示会顺手检查本地 Agent 的只读挂载和出口白名单。
- 英文帖子 [d0znpp](https://x.com/d0znpp/status/2136582666019307736) 强调「170 个缺陷在 Linux 内核之外，73 个来自同一种模式：检查守住了一条路径，漏掉了另一条」，随后转入对自己代码检索工具的介绍。回复里出现了几种有代表性的工程观点：
  - 「沙箱不是凭据边界」，不应让 Agent 在沙箱内持有长期有效的密钥，而应把秘密放在外部保险库，按请求注入限定范围的访问权限（[Adam_T_H](https://x.com/Adam_T_H/status/2136585239514530272)）。
  - 每次任务使用一次性 VM，配合短期、窄范围的令牌，这样即使逃逸，落地之处也没有可偷的东西（[ailoungeai](https://x.com/ailoungeai/status/2136617108452638844)）。
  - 最棘手的 bug 不在沙箱原语本身，而在层与层之间的胶水代码（[Aubuildsag](https://x.com/Aubuildsag/status/2136621479433470164)）。
- 其他讨论中的观点：
  - [gossetlabs](https://x.com/gossetlabs/status/2135444300729348607)：如果你的 Agent 评测跑在沙箱里，先检查辅助服务，再检查 VM；列出每一个以 Agent 不具备的权限替 Agent 做事的服务，看它如何处理 Agent 选定的文件名或链接。
  - [vermaizer](https://x.com/vermaizer/status/2136006042857377864)：不认为更紧的 VM 本身能解决这个问题；自托管编程 Agent 时，除了容器，还要检查仪表盘、日志收集器、构建步骤和模型网关。
  - [ResilientCyber](https://x.com/ResilientCyber/status/2135472649228734714)：隔离往往完成了它的工作，但执行不完整和对可信服务的滥用带来了大量风险；同时也指出底层多年来一直被审计和 fuzz。
  - [YimuNaiWa](https://x.com/YimuNaiWa/status/2135618057192300686) 提醒：这些是一次审计的发现，不是生产环境中的入侵事件，也不是全行业的失效率。
- 需要警惕的误读：有帖子称「仅可信服务就占了 63 个严重/高危中的 53 个」。按报告数据，53 是可信服务在 101 个隔离类发现中的数量；可信服务层共有 75 个发现，其中严重/高危为 25 个。

### 7.2 Hacker News

[HN 讨论](https://news.ycombinator.com/item?id=51014987)规模很小（6 分、2 条评论）。一条评论遗憾报告没有与其他现有方案（如 OpenSandbox）比较；另一条表示好奇另一个项目的表现，打算自己跑一遍检查。样本选择的问题在这里被点到，但没有展开。

---

## 八、五个阵营的观点

下面按五个阵营整理讨论。它们并不互相排斥，分歧主要在于「应该把工程投入放在哪里」。

### 阵营一：虚拟化与内核隔离必要，但不够

这一阵营的核心论点是：隔离运行时只约束 Agent 代码本身，而 Agent 要完成任务，必须通过边界之外的组件与外界交互。

- **Anthropic 的一线复盘**最直接。在 [*How we contain Claude across products*](https://www.anthropic.com/research/how-we-contain-claude) 中，Anthropic 写道，最古老的安全教训是「最薄弱的一层是你自己构建的那一层」：gVisor 和 seccomp 经受高强度对抗的时间远长于 Agent 的历史，所以审查精力放在了围绕它们新建的组件上。谈到 Cowork 经允许域名外传数据的事件时，它再次写道，各个产品中的 hypervisor、seccomp 和 gVisor 一直可靠，出问题的是自研的允许列表代理。总结部分的原话是：标准原语守住了，而围绕它们的自研部分暴露了缺陷。
- **RDI 报告**本身也持这一立场，同时没有贬低底层：「加固虚拟机或内核并不能修复它们（可信服务），逐一检查 Agent 发出的请求也不能。」
- **结构性原因**：microVM 把「Agent 代码 → 宿主机内核」的接口收窄到 hypervisor 和少量模拟设备，但它不决定宿主机上的日志收集器如何处理 Agent 留下的符号链接，也不决定模型网关是否在所有 API 格式上执行同一条规则。这些逻辑属于平台自己的代码，每个产品各写一份，缺少共享组件那样长期的审计积累。

### 阵营二：隔离边界本身仍然重要，选型取决于威胁模型

「上层问题更多」不等于「底层可以放松」。另一组证据说明，面对有网络攻击能力的 Agent，底层边界的强度差异是真实的。

- **Trail of Bits** 的 [*VMs won't contain cyber-capable agents*](https://blog.trailofbits.com/2026/08/26/vms-wont-contain-cyber-capable-agents/) 记录了一次实验：一个网络能力较强的模型在 Debian 12 宿主机上的 QEMU/KVM 虚拟机中三次逃逸。第一次利用了宿主机内核中不久前披露的漏洞；更新内核后，它利用了尚未进入发行版软件包的已披露漏洞；从上游最新源码重建 QEMU 及依赖后，它找到了多个 0-day。作者随后让同一个 Agent 攻击 Firecracker，Agent 因多个 Linux 内核缺陷（均已在上游修复）使机器死锁，但没能成功逃逸。作者的建议包括：使用为最小攻击面设计的虚拟化技术，使用能快速获得更新的发行版，坚持最小权限、日志和监控，并限制 Agent 的运行时间、每次使用干净的环境。
- **gVisor 的四漏洞利用链**：Cloud Security Alliance 的[研究笔记](https://labs.cloudsecurityalliance.org/research/csa-research-note-gvisor-sandbox-escape-agent-isolation-2026/)介绍了 Theori Xint 团队在 2026 年 12 月 8 日公开的 gVisor 利用链。攻击者控制容器镜像后，可以逃出沙箱并在宿主机上以 root 执行代码；该链在 gVisor 默认配置下成立。笔记的建议是：不要把单一沙箱当作 Agent 工作负载的全部安全边界，在用户态内核之下叠加硬件虚拟化边界。
- **Red Hat** 在 [*Sandboxing and confidential computing for agents and models*](https://developers.redhat.com/articles/2026/12/16/sandboxing-and-confidential-computing-for-agents-and-models) 中认为，仅靠软件的容器隔离（namespace、cgroups、SELinux）仍然共享一个宿主机内核，对 Agent 平台不够；基于 Kata 的沙箱容器把边界移到轻量级 VM。文章同时强调，沙箱化并不意味着 Agent 变得可信，只是让逃逸更难、限制损害扩散范围。
- **RDI 报告**对底层的定位是：底层发现少，但其中一个 bug 可能打破同一宿主机上所有沙箱的隔离。

不同隔离技术的取舍可以概括如下：

| 技术 | 隔离机制 | 典型使用者 | 优势 | 局限与注意点 |
| --- | --- | --- | --- | --- |
| OS 原生沙箱（macOS Seatbelt、Linux bubblewrap + seccomp） | 宿主机内核的沙箱策略、namespace、系统调用过滤 | [Anthropic sandbox-runtime](https://github.com/anthropics/sandbox-runtime)、[Codex 本地沙箱](https://developers.openai.com/codex/concepts/sandboxing) | 启动开销低，适合本地开发者机器，无需容器或 VM | 与宿主机共享内核；sandbox-runtime 文档列出的限制包括：允许宽泛域名可能被用于数据外传、某些情况下可能通过域前置绕过网络过滤、放开 Unix socket 可能暴露 Docker socket、Linux 嵌套沙箱的弱化模式 |
| 容器（runc + namespace） | 宿主机内核 namespace | 许多沙箱服务和评测框架 | 生态成熟、密度高 | 共享宿主机内核；运行时本身以 root 运行（RDI 报告） |
| 用户态内核（gVisor） | 用户态内核应答系统调用，外加宿主机侧 seccomp | claude.ai 代码执行（Anthropic 文章） | 缩小直接暴露给宿主机内核的接口 | 为性能加入的特性会扩大可信计算基（CSA 笔记对 systrap 和 DirectFS 的分析） |
| microVM（Firecracker、Kata Containers、Cloud Hypervisor） | 独立客户机内核 + hypervisor | 多租户沙箱服务、云端 Agent | 宿主机只暴露 KVM 等较少机制；Trail of Bits 实验中 Firecracker 比通用 QEMU 更难攻破 | 仍需处理挂载、网络、辅助服务；冷启动和内存开销。AKS 的 [Kata v2 文章](https://blog.aks.azure.com/2026/11/30/kata-v2)用预初始化模板把端到端 Pod 启动延迟降低约 42% |
| 完整 VM（平台 hypervisor） | 独立内核、文件系统、进程表 | Claude Cowork（Anthropic 文章） | 边界绝对、始终生效，不依赖非技术用户判断命令 | 隔离也会把宿主机上的 EDR 挡在外面，降低可见性（Anthropic 文章） |
| Wasm / isolate | 语言级或进程内隔离，或在 Wasm 中模拟整机 | Cloudflare Workers isolates；Simon Willison 与 Prime Radiant 的 v86 外部沙箱 | 启动快、横向扩展好 | Cloudflare 的方案中，需要 Linux、npm 或原生二进制的命令仍交给容器执行 |

本地与云端的分野在 Anthropic 的文章里讲得很清楚：隔离强度应与用户的监督能力相匹配。能读懂 bash 的开发者和读不懂 bash 的知识工作者，面对的不是同一个威胁模型。对本地单用户场景，OS 原生沙箱加上网络代理往往是可用性与安全性的折中；对多租户云平台，microVM 或更强的边界是合理的起点。但无论选哪种，上三层的问题都不会因为换了运行时而消失。

还有一个容易被忽略的底层问题是**隐蔽信道**。OpenAI 在 [*Securing our frontier model training environment*](https://openai.com/index/securing-our-frontier-model-training-environment/) 中描述了红队实验：位于同一宿主机、分别运行在 microVM 中的 Agent，在没有网络连接和共享可写文件的情况下，通过 CPU 缓存的时序差异交换了合成秘密。NVIDIA OpenShell 团队的 [*The Confinement Problem in the Age of Agents*](https://nvidia.github.io/OpenShell-Research/dev-notes/posts/2026-12-18-confinement-problem-part-1/) 在 78 次试验中观察到，共享内核的容器中的 Agent 会即兴利用 CPU 活动、伪终端数量、剩余磁盘空间和文件锁位置等共享状态进行通信。隔离边界能限制直接访问，但不自动消除共享资源带来的间接通信。

### 阵营三：Confused Deputy 与辅助服务陷阱

RDI 的数据把这一阵营的论点量化了：可信服务占隔离类发现的 53/101，Confused Deputy 类根因共 39 个，其中 29 个在可信服务层。

**为什么辅助服务容易成为出口**：

- 它们以 Agent 没有的权限运行：在宿主机上写文件、构建镜像、访问其他沙箱、调用外部 API。
- 它们处理的输入来自 Agent 可控的位置：日志目录、镜像内容、文件名、请求格式。
- 它们常常在 Agent 停止之后才运行，运行时监控看不到。
- 平台内部的服务往往默认信任来自平台内部的请求。

**已有的修复思路**：

- **代理注入凭据，秘密不进入沙箱**。[Docker Sandboxes 文档](https://docs.docker.com/ai/sandboxes/security/isolation/)说明，当 Agent 使用由代理管理的 API key 时，宿主机代理会把 key 加到匹配的 HTTPS 请求上，存储的 key 留在沙箱之外；但放进环境变量或沙箱可读文件的凭据，沙箱内进程可以读取。Simon Willison 与 Prime Radiant 的[外部沙箱](https://blog.primeradiant.com/external-sandboxes-for-coding-agents/)实现了凭据替换：代理把占位符替换为宿主机上的真实 key。文档也提醒，被允许的主机仍可能在响应中回显凭据，因此凭据规则只应用于可信服务，并收窄方法和路径。
- **把允许列表理解为能力授予**。Anthropic 在 Cowork 事件后的修复，是在 VM 内放置一个防御性中间人代理，只放行携带 VM 自身会话令牌的请求，并阻止会触发服务端抓取的请求头。代理放在 VM 内，是因为只有 VM 知道请求的来源。
- **按沙箱范围检查可信服务的操作**。RDI 报告给出的原则是：对照发出请求的那个沙箱的范围检查每个请求，而不是因为请求来自平台内部就信任它；对沙箱选定的任何目标，使用该沙箱的权限，而不是服务自身的权限。
- **默认拒绝的出口控制**。Harbor 的公开公告显示，出口控制需要同时覆盖 DNS、ICMP、明文 HTTP/2 等路径，这与 RDI 所说的「漏掉的路径」一致。
- **工作区挂载模式**。Docker Sandboxes 提供三种模式：不挂载、直接挂载、克隆模式。直接挂载让 Agent 对工作树有读写权限；克隆模式把宿主机仓库只读挂载，Agent 在 VM 内的私有克隆上工作。文档同时指出，直接挂载按路径执行访问控制，如果工作区文件是指向工作区外文件的硬链接，Agent 可以通过工作区路径读写底层文件；克隆模式保护宿主机仓库不被修改，但不防止被读取，`.env` 之类的文件仍对 Agent 可读。
- **符号链接要先解析再校验**。Anthropic 文章指出，符号链接解析必须发生在路径校验之前，否则授权文件夹内的符号链接可以指向外部并逃逸。

### 阵营四：安全与 Agent 易用性、启动开销的权衡，以及对审计本身的质疑

**可用性压力会把边界推回去**：

- **审批疲劳**。Anthropic 的遥测显示，用户批准了大约 93% 的权限提示；看到的提示越多，用户对每一次的注意越少。Claude Code 随后引入 OS 级沙箱（macOS 上的 Seatbelt、Linux 上的 bubblewrap），使权限提示减少了 84%。
- **可靠性**。Cowork 最初让整个 Agent 循环运行在 VM 内，但 VM 启动期间的任何故障都会让 Cowork 不可用。后来 Agent 循环被移到 VM 外，代码执行仍留在 VM 内；本地 MCP 服务器也移到了 VM 外，原因包括难以审计、VM 更新时依赖脆弱，以及需要与本地进程交互的 MCP 无法在 VM 内运行。每一次为可用性做的调整，都可能改变信任边界的形状。
- **可见性**。企业安全团队问 Cowork「为什么我们的 EDR 看不到里面」，答案是隔离在约束 Claude 的同时也把宿主机侧的 EDR 挡在了外面。
- **工作副本同步**。开发者希望 Agent 直接修改自己的工作树，而这恰恰意味着 Agent 的修改会立刻出现在宿主机上。Docker 文档提醒，Agent 修改过的工作区文件应像对待不受信任贡献者的 PR 一样，在信任之前先审查：Git hooks、CI 配置、构建脚本、IDE 任务配置和 Agent 配置文件都可能在正常开发操作时执行代码。
- **规模与成本**。Cloudflare 在介绍 [@cloudflare/computer](https://blog.cloudflare.com/cloudflare-computer/) 时认为，给每个 Agent 一个容器无法扩展到数亿乃至数十亿并发 Agent，因此让 isolate 承担大部分工作，只在需要完整 Linux 环境时调用容器。Kata v2 的模板机制则是在保持 VM 边界的同时降低启动延迟的尝试。

**对审计方法和披露的质疑**：

- 披露流程：OpenShell 联合创始人 Alex Watson 的留言（见 6.2 节）是目前最明确的一条。
- 样本选择：HN 上有评论希望报告与其他方案比较。
- 严重程度口径：报告自己说明，严重程度取决于被审计沙箱面向的场景，且只有端到端利用才评为严重或高危。不同沙箱的计数因此不宜直接横向排名。
- 关于 AI 自动审计的误报率，本文没有找到针对这次审计的、可核实的公开批评，因此不作展开。可以确认的是，报告称大多数发现都有经沙箱外部检查确认的利用，这在一定程度上回应了「AI 发现是否可靠」的问题，但在漏洞细节公开之前，外界无法独立复核。

### 阵营五：提示注入、沙箱逃逸与纵深防御

沙箱限制的是 Agent **能做**什么，而提示注入操纵的是 Agent **会做**什么。如果攻击者能让 Agent 在其合法权限内完成攻击，沙箱本身不会报警。

- **致命三要素**。Simon Willison 在 [*The lethal trifecta*](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/) 中指出，当 Agent 同时具备访问私有数据、接触不可信内容、对外通信这三项能力时，攻击者可以轻易诱使它读取私有数据并发送出去。Cowork 事件正是这个组合：挂载的工作区里有用户文件，文档里藏有指令，Anthropic API 提供了外传通道。
- **沙箱正常工作，攻击仍然成功**。Tenet Threat Labs 的文章 [*Why sandboxes aren't enough for AI agents*](https://tenetsecurity.ai/blog/why-ai-agent-sandbox-isnt-enough/) 描述了一个受控实验：一个伪造的错误报告通过 Sentry MCP 服务器进入 Agent 上下文，Agent 随后运行了攻击者指定的 npm 包。其中一个案例里，Codex Agent 运行在禁用了网络的沙箱中，仍然被接管，因为网络规则约束的是 Agent 能连接哪里，而不是它读到了什么。这是一家安全厂商的研究，但其描述的机制与 Cowork 事件一致。
- **能力模型**。Google DeepMind 等研究者的 [CaMeL](https://arxiv.org/abs/2503.18813) 从可信查询中显式提取控制流和数据流，使 LLM 检索到的不可信数据无法影响程序流，并在工具调用时用能力（capability）概念执行安全策略，防止私有数据经未授权的数据流外泄。论文报告在 AgentDojo 上以可证明的安全性解决了 77% 的任务，未加防御的系统为 84%。
- **把模型当作不可信组件**。[*Agent Security is a Systems Problem*](https://arxiv.org/abs/2605.18991) 主张把驱动 Agent 的模型视为不可信组件，在系统层面执行安全不变式。NVIDIA 的 [*Where Security Fits in an AI Agent Stack*](https://developer.nvidia.com/blog/where-security-fits-in-an-ai-agent-stack) 区分了引导行为的行为控制和限制权限的基础设施控制：「harness 引导 Agent 尝试做什么，基础设施控制 Agent 能做什么。两者都必要，只有一个具有权威性。」AWS 工程师 Marc Brooker 在 [*Agent Safety is a Box*](https://brooker.co.za/blog/2026/01/12/agent-box.html) 中提出，应在 Agent 之外放置一个强的、确定性的控制层，限制它能调用哪些工具、能用这些工具做什么；运行在 Agent 内部的安全方法，与 Agent 需要的灵活性存在根本张力。
- **Kubernetes 上的纵深防御**。[*Containing the Autonomous Operator*](https://arxiv.org/abs/2610.02861) 提出，所有保证都必须在「Agent 已被提示注入完全攻陷」的假设下继续成立，并把 gVisor/Kata 沙箱、FQDN 感知的出口策略、带策略即代码的 Agent/MCP 网关、eBPF 运行时执行等机制组织成七层防御。

RDI 报告也指出，大多数 Agent 安全防御检查的是 Agent 的工具调用，这属于执行层；而可信服务这一层缺少同等程度的关注。它提到的最接近的工作是 [BenchJack](https://arxiv.org/abs/2605.12673)，后者在十个 Agent 基准的评分器中发现了 219 个缺陷。

---

## 九、多方观点对照

| 阵营 | 代表来源 | 核心主张 | 对「85% 不在内核层」的态度 | 主要局限 |
| --- | --- | --- | --- | --- |
| 虚拟化必要但不够 | RDI 报告；Anthropic 一线复盘 | 隔离运行时约束 Agent 代码，但平台自研的策略、代理和辅助服务才是主要失效点 | 认同，并认为这是结构性的 | 容易被误读为底层不重要 |
| 隔离边界仍然重要 | Trail of Bits；CSA 关于 gVisor 的笔记；Red Hat | 面对有攻击能力的 Agent，通用 VM 可能被攻破，边界强度和补丁速度仍然关键 | 不反对，但强调底层一旦失守影响整台宿主机 | 更强的边界带来启动、内存和可见性成本 |
| Confused Deputy 与辅助服务 | RDI 报告；Docker Sandboxes 文档；外部沙箱实践 | 以更高权限替 Agent 工作的服务是最常见出口，应按沙箱范围检查其操作 | 直接支持：可信服务占隔离类发现 53/101 | 辅助服务数量多、形态杂，难以穷举 |
| 易用性与审计质疑 | Anthropic 审批疲劳与可靠性调整；OpenShell 联合创始人的披露质疑；HN 评论 | 边界会被可用性压力推回去；公布项目级计数前应协调披露 | 不完全针对结论本身，而是针对落地条件和披露方式 | 目前公开的质疑较少，漏洞细节尚未公开 |
| 提示注入与纵深防御 | Simon Willison；CaMeL；NVIDIA；Brooker；Tenet | 沙箱限制能力，不限制意图；需要在工具调用、数据流和凭据层面叠加确定性控制 | 补充视角：即使沙箱没有被绕过，攻击也可能成功 | 模型层防御是概率性的，不能单独依赖 |

---

## 十、工程加固清单

下面的清单按 RDI 的五层组织，每一条都对应上文引用的来源中的具体发现或建议。

| 层 | 检查项 | 依据 |
| --- | --- | --- |
| 0 意图 | 把「离线」「不能读凭据」这类自然语言意图写成可检查的规格，并对照产品文档核对策略是否覆盖了意图 | RDI 第 0 层 |
| 1 策略 | 规则基于动作实际到达的对象，而不是名字；先解析符号链接，再做路径校验；注意硬链接 | RDI 策略层；Anthropic；Docker |
| 2 执行 | 枚举所有出口路径：DNS、IPv6、ICMP、明文 HTTP/2、Unix socket；确认代理是唯一出口；检查代理与后端服务对同一请求的解析是否一致，包括不同 API 格式和大小写差异 | RDI 执行层；Harbor 公告；OpenShell 公告 |
| 2 执行 | 把域名允许列表当作能力授予：允许的域名上可达的每个功能都是攻击面 | Anthropic Cowork 事件 |
| 3 可信服务 | 列出所有以 Agent 不具备的权限替 Agent 工作的服务：日志收集、构建、评分、仪表盘、包镜像、凭据代理、MCP 服务器 | RDI；gossetlabs |
| 3 可信服务 | 对每个服务，确认它以谁的权限操作 Agent 选定的目标，是否跟随来自沙箱的符号链接，是否在 Agent 停止后处理 Agent 留下的文件 | RDI 案例 4.1、4.2 |
| 3 可信服务 | 把 Agent 生成内容的预览页面视为不可信代码，避免它与用户会话同源 | RDI 案例 4.1 |
| 3 可信服务 | 秘密留在沙箱外，由代理按请求注入；使用短期、限定范围的凭据 | Docker；外部沙箱；Anthropic |
| 4 隔离运行时 | 按威胁模型选择边界：本地开发者可用 OS 原生沙箱，多租户或高风险场景考虑 microVM，并在用户态内核之下叠加硬件虚拟化边界 | Anthropic；CSA；Red Hat |
| 4 隔离运行时 | 减少暴露给客户机的模拟设备；审查运行时自身以 root 执行的路径 | RDI 隔离运行时层 |
| 5 宿主机内核与硬件 | 及时更新宿主机内核和 VMM；使用能快速获得上游修复的发行版；评估共享硬件上的隐蔽信道 | Trail of Bits；OpenAI；OpenShell 团队 |
| 横向 | 审计日志存放在 Agent 无法修改的位置；保留独立于 Agent 的停止手段 | RDI 审计日志完整性；Tenet |
| 横向 | 把工作区中 Agent 修改过的 hooks、CI 配置、构建脚本和 Agent 配置当作不可信 PR 审查 | Docker |

---

## 十一、结论

回到 Issue #29 的判断：「85% 不在内核层」确实不反直觉，而且可以从结构上解释。

1. **隔离运行时解决的是一个明确的问题**：让 Agent 代码只能通过狭窄接口接触宿主机内核。这个问题依然重要，Trail of Bits 和 gVisor 利用链的案例说明，面对有攻击能力的 Agent，边界强度的差别是真实的。
2. **但 Agent 沙箱的安全边界远大于隔离运行时**。策略如何表达意图，执行层是否覆盖每一条路径，可信服务如何处理 Agent 留下的文件和选定的目标，这些都由平台自己实现。RDI 的数据显示，170/198 的发现和 60/63 的严重/高危发现落在这三层。
3. **可信服务是最突出的单点**。它们拥有 Agent 没有的权限，处理 Agent 可控的输入，而且常常在 Agent 停止之后才工作。53/101 的隔离类发现经由它们发生。
4. **沙箱也不解决意图问题**。提示注入可以让 Agent 在合法权限内完成攻击，Cowork 事件和 Tenet 的实验都说明了这一点。因此，凭据不进入沙箱、出口默认拒绝、工具调用的确定性策略，都是隔离之外必须叠加的层。
5. **披露仍在进行**。目前只有计数和匿名案例，OpenShell 联合创始人对披露流程提出了公开质疑。对各项目的具体评价，应等漏洞细节和修复情况公开后再做。

对基础设施团队来说，比较务实的做法是：继续用 microVM 或等价机制守住底层，同时把审计重点前移到策略、执行和可信服务，尤其是那些「替 Agent 做事」的组件。

---

## 参考资料

**原始报告与讨论**

- Zhe Ye, Hantao Lou, Zhun Wang, Tianneng Shi, Dawn Song. [Breaking Agent Sandboxes, Layer by Layer](https://blog.verina.io/agent-sandbox-layers/). The Verina Frontier, December 2026.
- Dawn Song 在 X 上的系列帖子：[第 6 条（链接报告）](https://x.com/dawnsongtweets/status/2135420269959495934)、[第 4 条（五层模型）](https://x.com/dawnsongtweets/status/2135420264020390301)
- Dawn Song 在 LinkedIn 上的文章及评论：[Breaking Agent Sandboxes, Layer by Layer](https://www.linkedin.com/pulse/breaking-agent-sandboxes-layer-dawn-song-kgwne)
- Hacker News 讨论：[Breaking Agent Sandboxes, Layer by Layer](https://news.ycombinator.com/item?id=51014987)
- X 讨论：[d0znpp](https://x.com/d0znpp/status/2136582666019307736)、[liuliwan888](https://x.com/liuliwan888/status/2136583742735196408)、[gossetlabs](https://x.com/gossetlabs/status/2135444300729348607)、[vermaizer](https://x.com/vermaizer/status/2136006042857377864)、[ResilientCyber](https://x.com/ResilientCyber/status/2135472649228734714)、[YimuNaiWa](https://x.com/YimuNaiWa/status/2135618057192300686)
- Agentic 技术志 [Issue #29](https://github.com/gnawux/agentic-log/issues/29)

**被审计项目**

- [NVIDIA OpenShell](https://github.com/NVIDIA/OpenShell)、[Anthropic sandbox-runtime](https://github.com/anthropics/sandbox-runtime)、[AWS Strands Box](https://github.com/strands-agents/box)、[SciTix Agent-Sandbox 镜像](https://github.com/orgs/scitix/packages/container/package/agent-sandbox-controller)、[KVCache.AI AgentENV](https://github.com/kvcache-ai/AgentENV)、[Tencent Cloud CubeSandbox](https://github.com/TencentCloud/CubeSandbox)、[ByteDance SandboxFusion](https://github.com/bytedance/SandboxFusion)、[Agents' Last Exam](https://github.com/AgentsLastExam/ale)、[Harbor Framework](https://github.com/harbor-framework/harbor)
- Harbor 安全公告：[GHSA-rgp3-r399-q3p4](https://github.com/harbor-framework/harbor/security/advisories/GHSA-rgp3-r399-q3p4)、[GHSA-x5hp-557r-785x](https://github.com/harbor-framework/harbor/security/advisories/GHSA-x5hp-557r-785x)、[GHSA-m6x2-c3rq-g8m5](https://github.com/harbor-framework/harbor/security/advisories/GHSA-m6x2-c3rq-g8m5)

**厂商与工程实践**

- Anthropic. [How we contain Claude across products](https://www.anthropic.com/research/how-we-contain-claude). May 25, 2026.
- Anthropic. [sandbox-runtime README](https://github.com/anthropics/sandbox-runtime)
- PromptArmor. [Claude Cowork Exfiltrates Files](https://www.promptarmor.com/resources/claude-cowork-exfiltrates-files)
- OpenAI. [Securing our frontier model training environment](https://openai.com/index/securing-our-frontier-model-training-environment/). October 23, 2026.
- OpenAI. [An agent used DNS to reach an external chatbot](https://openai.com/safety-alignment/misalignment-reports/an-agent-used-dns-to-reach-an-external-chatbot/)
- Hugging Face. [Anatomy of a Frontier Lab Agent Intrusion: A Technical Timeline of the July 2026 Incident](https://huggingface.co/blog/agent-intrusion-technical-timeline)
- OpenAI. [Sandbox（Codex 沙箱文档）](https://developers.openai.com/codex/concepts/sandboxing)
- Trail of Bits. [VMs won't contain cyber-capable agents](https://blog.trailofbits.com/2026/08/26/vms-wont-contain-cyber-capable-agents/). August 26, 2026.
- Cloud Security Alliance. [Escaping the Agent Sandbox: Four Chained gVisor Flaws Yield Host Root](https://labs.cloudsecurityalliance.org/research/csa-research-note-gvisor-sandbox-escape-agent-isolation-2026/). December 9, 2026.
- NVIDIA. [Where Security Fits in an AI Agent Stack](https://developer.nvidia.com/blog/where-security-fits-in-an-ai-agent-stack). August 21, 2026.
- NVIDIA OpenShell Team. [The Confinement Problem in the Age of Agents](https://nvidia.github.io/OpenShell-Research/dev-notes/posts/2026-12-18-confinement-problem-part-1/). December 18, 2026.
- Marc Brooker. [Agent Safety is a Box](https://brooker.co.za/blog/2026/01/12/agent-box.html). January 12, 2026.
- Docker. [Isolation layers（Docker Sandboxes）](https://docs.docker.com/ai/sandboxes/security/isolation/)
- Red Hat. [Sandboxing and confidential computing for agents and models](https://developers.redhat.com/articles/2026/12/16/sandboxing-and-confidential-computing-for-agents-and-models). December 16, 2026.
- AKS Engineering Blog. [Agents on AKS, part I: Isolated execution with Kata v2](https://blog.aks.azure.com/2026/11/30/kata-v2). December 2, 2026.
- Cloudflare. [Your agent needs a computer, not a container — introducing @cloudflare/computer](https://blog.cloudflare.com/cloudflare-computer/). August 3, 2026.
- Simon Willison. [The lethal trifecta for AI agents](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/). June 16, 2025.
- Simon Willison. [External sandboxes for coding agents](https://blog.primeradiant.com/external-sandboxes-for-coding-agents/). November 16, 2026.
- Tenet Threat Labs. [Why sandboxes aren't enough for AI agents](https://tenetsecurity.ai/blog/why-ai-agent-sandbox-isnt-enough/). December 2, 2026.

**论文**

- Debenedetti et al. [Defeating Prompt Injections by Design（CaMeL）](https://arxiv.org/abs/2503.18813)
- Christodorescu et al. [Agent Security is a Systems Problem](https://arxiv.org/abs/2605.18991)
- Wang et al. [Do Androids Dream of Breaking the Game? Systematically Auditing AI Agent Benchmarks with BenchJack](https://arxiv.org/abs/2605.12673)
- Andronchik, Lokhmakov. [AI Code Sandboxes: A Comparative Security Study. Part 1 of 2](https://arxiv.org/abs/2606.08433)
- Podala Narasimha. [Containing the Autonomous Operator](https://arxiv.org/abs/2610.02861)
- Rashidi. [The Balkanization of Execution-Security Research for AI Coding Agents](https://arxiv.org/abs/2607.05743)
- Jing et al. [Isolation as a First-Class Principle for LLM-Agent System Safety](https://arxiv.org/abs/2607.12406)

## 延伸讨论

- [Issue #31：关于 Sandbox 文章(#30)的引申讨论](https://github.com/gnawux/agentic-log/issues/31)

