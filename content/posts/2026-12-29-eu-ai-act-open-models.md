---
title: "欧盟 AI Act 落地一年半：前沿开源模型是怎么应对的"
date: "2026-12-29 12:00"
category: "深度汇总"
tags:
  - "AI Act"
  - "EU"
  - "开源模型"
  - "Open Weights"
  - "GPAI"
  - "合规"
summary: "2026 年 8 月 2 日起，欧盟 AI Office 开始对通用 AI 模型（GPAI）执法。本文梳理 AI Act 对开源/开放权重模型的真实要求（开源豁免只免三项、版权政策与训练数据摘要不免、系统性风险模型不免），再逐家对比 Meta、Mistral、DeepSeek、MiniMax、Qwen、Moonshot 等前沿开放权重模型厂商的应对路径：签不签 Code of Practice、填不填官方模板、许可证怎么变、系统性风险怎么管。"
---

[Issue #38](https://github.com/gnawux/agentic-log/issues/38) 的问题是：**欧盟 AI Act 的影响到底有多大？前沿开源模型都是怎么应对的？**

一句话结论：AI Act 对开源模型并不是"一刀切豁免"，而是**"免文档、不免透明、不免安全"**。2026 年 8 月 AI Office 拿到执法权、9 月前后发出第一批信息索取函之后，开放权重厂商的应对已经明显分化——有人签 Code of Practice 走"推定合规"捷径，有人只填官方模板、不签字，有人干脆把旗舰转为闭源，还有人收紧许可证，事实上放弃了开源豁免。

> 说明：本文基于截至 2026-12-29 能查到的公开资料（欧盟官方页面、律所/行业分析、媒体报道）。部分厂商信息来自第三方整理，文中会标注来源；不构成法律意见。

---

## AI Act 想解决什么，用什么办法

后文谈开源模型之前，先把这部法的目的和办法说清楚。第 1 条写明：改善内部市场运作，推动以人为本、值得信赖的人工智能，同时确保对健康、安全以及《基本权利宪章》所载基本权利——包括民主、法治和环境保护——的高水平保护，并支持创新 [23]。序言第 1、3、8 条补充：要用统一规则避免成员国各自立法造成市场碎片化，保障 AI 产品和服务跨境自由流动 [23]。高风险制度沿用欧盟产品安全的「新立法框架」（序言第 9 条），与既有产品安全、数据保护等法律并行 [23]。

办法是按风险分层。序言第 26 条要求规则的类型和内容与风险的强度、范围相匹配 [23]；委员会和 AI Act Service Desk 把它概括为四档 [24][25]：

| 风险档 | 办法 |
| --- | --- |
| 不可接受 | 第 5 条禁止若干实践 |
| 高风险 | 第 6 条结合附件 I / III；合格评定、CE 标志、风险管理、数据治理、人工监督、日志与登记 |
| 透明度 | 第 50 条：告知正在与 AI 交互、深度伪造标注等 |
| 最小风险 | 基本不设强制义务；可自愿适用行为守则（第 95 条） |

通用 AI 模型另立第五章（第 51–56 条）：训练累计算力超过 10^25 FLOP 的，推定具有高影响能力；系统性风险模型还须做模型评估、对抗测试、事件报告和网络安全保护。Code of Practice 是证明履行第 53、55 条义务的一条路径 [1][23]。义务按角色拆开：提供者、部署者、进口商、分销商各负其责 [23]。治理上，AI Office 负责 GPAI 等事项，成员国市场监管机构负责多数 AI 系统，AI Board 协调各国适用 [26][27]。违反禁止性条款最高可罚 3500 万欧元或全球年营业额 7%（取高者）；GPAI 违规最高 1500 万欧元或 3% [23][27]。符合已在官方公报公布的协调标准，可在覆盖范围内推定合规（第 40 条）[23]。创新支持包括监管沙盒（第 57 条），以及对中小企业的便利措施 [23][24]。

适用分阶段：2025 年 2 月起禁止性条款，2025 年 8 月起 GPAI 义务，2026 年 8 月起多数规则；高风险义务经 Digital Omnibus 推迟，日期与下文时间线一致 [3][24][28]。

批评也存在：有分析认为把横向技术套进产品安全治理，可能带上原有制度的执法弱点 [29]；也有研究指出，用训练算力阈值代理系统性风险，与真实风险的对应关系并不稳定 [30][31]。

---

## 一、时间线：哪些已经生效，哪些推迟了

| 时间 | 事件 |
| --- | --- |
| 2025-07-10 | GPAI Code of Practice（行为准则）发布，分透明度、版权、安全与安保三章 [1] |
| 2025-08-02 | AI Act 第五章（GPAI 义务）开始适用；此前已上市的模型须在 2027-08-02 前合规 [2] |
| 2026-07-27 | Digital Omnibus on AI（Regulation (EU) 2026/1744）生效：Annex III 高风险义务推迟至 2027-12-02，Annex I 产品类推迟至 2028-08-02；新增两项禁止性条款；AI Office 获得直接监管权（第 75a–75d 条）[3][4] |
| 2026-08-02 | AI Office 开始对 GPAI 提供者执法；第 50 条透明度义务（告知用户在和 AI 交互、深度伪造标注、机器可读标记）开始适用 [5] |
| 2026-08-24 | AI Office 向 GPAI 提供者发出第一批正式信息索取函（RFI）[6] |
| 2026-12-02 | 两项新禁令生效；存量生成式系统的机器可读标记过渡期截止 [3] |

关键点：**Digital Omnibus 推迟的是"高风险 AI 系统"那部分，而不是 GPAI 模型义务。** 对模型厂商来说，2026 年下半年是"从纸面义务变成真执法"的转折点。罚则方面，GPAI 违规最高可罚 1500 万欧元或全球营业额 3%（取高者）[7]。

---

## 二、AI Act 对开源模型到底要求什么

很多讨论把"开源豁免"理解成"开源模型不用管"，这是误读。按 AI Act Service Desk 的官方解释 [8]：

**能免的（第 53(2)、54(6) 条），只有三项：**

1. 为监管机构维护技术文档；
2. 向下游 AI 系统提供者提供文档；
3. 非欧盟提供者指定欧盟授权代表。

**享受豁免的前提（三条同时满足）：**

- 以自由开源许可证发布，允许访问、使用、修改、分发，且**不以此变现（without monetisation）**；
- 参数（含权重）、架构、使用信息公开；
- **不是**具有系统性风险的 GPAI 模型。

**不能免的：**

- **版权政策**（第 53(1)(c) 条）——包括尊重 TDM（文本与数据挖掘）的权利保留/opt-out；
- **训练数据公开摘要**（第 53(1)(d) 条），且要用 AI Office 发布的统一模板；
- 一旦被认定为**系统性风险模型**（训练算力推定阈值 10^25 FLOP，或被委员会指定），开源与否都要履行全部义务，包括通知委员会、模型评估、红队、严重事件报告、网络安全保护等 [8][9]。

另外两个对开源生态很重要的口径（来自委员会 GPAI 指南 [9]）：

- **什么算 GPAI 模型**：训练算力超过 10^23 FLOP 且能生成语言/图像/视频等，是主要判据之一；
- **下游微调者什么时候变成"提供者"**：只有当修改/微调使用的算力**超过原模型训练算力的三分之一**时才会；即便如此，也只需就"修改部分"履行文档义务。这意味着绝大多数基于开源模型做微调、蒸馏、LoRA 的团队不会被当成新模型提供者。

这套设计的实际效果是：**小开源模型负担很轻；前沿开放权重模型（大多已逼近或超过 10^25 FLOP）几乎吃不到豁免红利。** 这也是理解下面各家应对的出发点。

---

## 三、Code of Practice：签还是不签

Code of Practice 是"自愿但有实际好处"的工具：签署并遵守，即可被推定为满足第 53/55 条义务，减轻举证负担 [1]。不签也可以，但要用"其他适当方式"自证合规，委员会也表示可能对不签者更严格 [10]。

根据委员会 2026-10-07 更新、被媒体存档的名单，**全文签署者共 22 家**：AI Studio Delta、Aleph Alpha、Almawave、Amazon、Anthropic、Black Forest Labs、Bria AI、Cohere、Domyn、Dweve、Fastweb、Google、IBM、LINAGORA、Microsoft、Mistral AI、Open Hippo、OpenAI、Pleias、Reflection AI、ServiceNow、WRITER；**xAI 只签了"安全与安保"一章**；**Meta 不在名单上** [11]。委员会表示名单会随签署确认持续更新。

从开源/开放权重的角度看这份名单：

- **签了的开放权重厂商**：Mistral、Black Forest Labs（FLUX 系列）、Reflection AI、Pleias 等，以及 Google（Gemma）、OpenAI（gpt-oss）这类"闭源旗舰 + 开放权重副线"的公司；
- **没签的**：Meta、DeepSeek、阿里（Qwen）、Moonshot（Kimi）等。截至 2026 年 11 月的报道称，名单上没有中国实验室 [12]；但北京德和衡律所 10 月的文章称 MiniMax 在其训练数据摘要中自称为 Code 签署方 [13]——这一点与 10 月存档名单不一致，可能是之后补签，读者如需确认请以委员会官方最新名单为准。

---

## 四、逐家看：前沿开放权重厂商的五种应对路径

### 1. Meta：拒签 Code，旗舰转闭源

- 2025 年 7 月，Meta 公开拒绝签署 GPAI Code of Practice，全球事务负责人 Joel Kaplan 称欧盟"走错了路"，认为准则会"扼杀前沿模型在欧洲的开发和部署" [2]。
- 2026 年 4 月，Meta Superintelligence Labs 发布 **Muse Spark**，作为闭源模型取代 Llama 在其产品线顶端的位置 [14]。
- 有意思的是，在训练数据摘要这件事上，Meta 反而是"按模板认真填"的一方：独立研究者对比 7 家厂商的 11 份摘要发现，Google（Gemini 3 Pro）、Meta（Muse Spark）、Microsoft（Phi-4）、OpenAI 都填了官方模板字段 [15]。
- 2026 年 7 月，Meta 签了另一份准则——**AI 生成内容透明度 Code of Practice**（对应第 50 条水印/标注）[16]。

**解读**：Meta 的路径是"拒绝推定合规框架，但在具体义务上照做"。旗舰闭源化之后，开源豁免对它本来就不再相关。

### 2. Mistral：签了 Code，但开源许可证在收紧

- Mistral 是 Code 的全文签署方 [11]，作为欧洲本土旗手，政治上几乎没有不签的选项。
- 但它的许可证轨迹值得注意（据 InfoWorld 2026-12-18 报道 [17]）：Mistral 3（2025 年 12 月）用 Apache 2.0；Mistral Large 4（2026-10-29）开始限制托管服务商需要商业授权；**Mistral 5 Flash / Nano（2026-12）改用 "Mistral Ecosystem Open-Weight 5" 许可，年营收超过 10 亿美元的组织即便自托管内部使用也要单独签协议。**
- The Frontier 报道指出，Mistral Large 4 预览时发布的 AI Act 技术文档列的是专有/定制许可，并注明"若开放权重发布将更新" [18]。
- 训练数据摘要方面，Mistral 被归入"用叙述性文字代替模板框格"的一组（与 Anthropic、xAI 同组）[15]，并在其法务站点发布了 Mistral 5 Flash 的公开训练内容摘要 [19]。

**解读**：按官方口径，开源豁免要求"不以此变现"。带营收门槛、限制 MaaS 的许可证，很难再被认为是"自由开源许可证"——也就是说，Mistral 新一代开放权重模型实际上更像"开放权重 + 完整履行文档义务"，而不是靠开源豁免过关。签 Code 让它不需要依赖豁免。

### 3. DeepSeek：不签 Code，但填模板 + 发布系统性风险政策

- 据德和衡律所整理，DeepSeek-V3.2 和 V4 的训练数据摘要**采用了欧盟官方第 53(1)(d) 条模板**，列明提供者、欧盟授权代表（Prighter Group）、上市日期和训练规模区间，并点名 Common Crawl、Stack Exchange 等数据源；但**未披露爬虫标识，未签署 Code**，权利人投诉机制公开信息较少 [13]。
- 2026-12-03，DeepSeek 发布《AI 系统性风险管理政策摘要》，设三档风险等级：对最强模型，**若没有内部记录的安全裕度，就不进行开放权重发布**；同时表示仍坚持开放权重路线，"问题很少是发不发，而是通过什么渠道、以什么条件发" [20]。

**解读**：DeepSeek 选择"不签 Code，但按法定义务逐项做"。系统性风险政策虽然没有明说是为 AI Act 写的，但其结构（风险分级、发布渠道分离）与 AI Act 第 55 条和 Code 安全章的要求高度呼应。这是目前中国开放权重厂商里最接近"系统性风险模型提供者"姿态的一家。

### 4. MiniMax：最"欧盟化"的中国开放权重厂商

- 据德和衡律所整理，MiniMax-M3 按委员会模板发布了《训练内容公开摘要》，列明提供者（新加坡主体 Nanonoble Pte. Ltd.）、欧盟授权代表（Prighter GmbH）、2026-06-01 在欧盟上市；训练规模按模板最高档披露（文本 >10 万亿 token、图像 >10 亿张、视频 >100 万小时）；公开了爬虫 UA "MINIMAX_UA"，声明遵守 robots.txt 中的 AI 训练 opt-out、不绕过付费墙/验证码/登录页 [13]。
- 但律所也指出：具体数据源和主要域名未逐项披露，商业授权部分不足以证明完整授权链 [13]。

### 5. 阿里 Qwen：有数据治理页，但没有对齐欧盟模板

- 阿里云为 Qwen 和 Wan 建立了"训练数据透明度与治理"页面，把数据分为公开互联网数据、第三方合作数据、标注/合同数据、合成数据，并说明安全筛选、人工审核、个人信息过滤等措施 [13]。
- 但据律所观察，该页面**未明确提及 AI Act 或第 53(1)(d) 条模板**，未披露爬虫标识和 TDM 权利保留处理方式，也缺少具体模型版本、欧盟上市日期、授权代表等字段 [13]。
- Qwen 未签署 Code [10]。

### 补充：Moonshot（Kimi）——模型进了欧洲，公司没进

- Kimi K3（2026 年 7 月）是发布时最大的开放权重模型（2.8 万亿参数）[21]。英国 AISI 与美国 CAISSI 的联合评估发现，它在十次尝试中有一次完成了 32 步的模拟企业网络攻击 [21]。
- Inside China AI 的调查（2026-11-17）称：欧洲用户主要通过 Azure、Bedrock、Nebius、Berget AI 等第三方使用 Kimi；未发现 Moonshot 在欧洲有实体或办公室；其隐私政策未提及 GDPR、未指定欧盟代表；也未签署 Code [12]。

**解读**：这类"权重开放、能力已达前沿、但提供者本身几乎不在欧盟出现"的情况，恰恰是 AI Act 最难处理的边界——如果模型被认定为系统性风险模型，开源豁免完全不适用，但执法对象在欧盟境外。目前公开信息中尚未看到针对开放权重模型的具体执法案例。

---

## 五、横向对比

| 厂商 / 代表模型 | 签 Code？ | 训练数据摘要 | 许可证与开源豁免 | 系统性风险姿态 |
| --- | --- | --- | --- | --- |
| Meta / Muse Spark | ✗ 拒签（GPAI）；✓ 签 AI 生成内容透明度准则 | 按模板填写 [15] | 旗舰已闭源 | 闭源旗舰，豁免无关 |
| Mistral / Mistral 5 | ✓ 全文 | 有，偏叙述性 [15][19] | 营收门槛 + MaaS 限制，难以满足"不变现"条件 [17] | 签 Code 走推定合规 |
| DeepSeek / V4 | ✗ | 按模板填写 [13] | 开放权重 | 2026-12 发布三档系统性风险政策 [20] |
| MiniMax / M3 | 律所称已签（待官方名单确认）[13] | 按模板填写，含爬虫 UA [13] | 开放权重 | 有欧盟授权代表 |
| 阿里 / Qwen | ✗ | 通用治理页，未对齐模板 [13] | 开放权重 | 公开材料中欧盟针对性弱 |
| Moonshot / Kimi K3 | ✗ | 未见公开 | 开放权重 | 欧盟无实体 [12] |
| Google / Gemma、OpenAI / gpt-oss | ✓ 全文 | 母公司按模板填写 [15] | 开放权重副线 | 跟随母公司合规体系 |

---

## 六、几点观察

**1. "开源豁免"对前沿模型基本是空集。** 豁免只免三项文档义务，版权和训练数据摘要不免；而前沿开放权重模型大多已经接近或超过系统性风险阈值，一旦进入这一档，开源豁免直接失效。所以对 DeepSeek、Kimi、GLM 这个量级的模型，真正的问题不是"能不能豁免"，而是"能不能履行第 55 条"。

**2. 许可证收紧和 AI Act 在客观上同向。** Mistral 的营收门槛、Meta 的旗舰闭源化，都让"自由开源许可证"这个前提越来越少被满足。有没有因果关系不好下结论（商业化压力本身就足以解释），但结果是：前沿模型里真正能吃到开源豁免的越来越少。

**3. 训练数据摘要成了"最低公约数"，但信息量有限。** 研究者对比 11 份摘要后发现，几乎所有厂商都勾选"公开数据集"、都报"超过 10 万亿 token"，之后就很难再区分谁是谁；也没有统一登记处，摘要散落在各家官网 [15]。Trinity College Dublin 与 Mozilla 的研究者为这些摘要建立了质量评估框架，并发现签署 Code 的厂商只略好于未签者，而且优势主要体现在面向部署者的文档上，而非法律真正针对的训练数据披露 [15][22]。

**4. 中国开放权重厂商分化明显。** 同样不签 Code，DeepSeek 选择"模板化披露 + 风险政策"，MiniMax 走得更"欧盟化"，Qwen 有自己的治理体系但没对齐欧盟格式，Moonshot 则几乎不在欧盟法律层面出现。AI Office 9 月的第一批信息索取函据报道已经覆盖了中国公司 [13]，这种分化在 2027 年可能会被执法进一步拉开。

**5. 对 Agent 开发者的含义。** 基于开放权重模型做 Agent 产品的团队，大多数情况下不是 GPAI "提供者"（微调算力远低于三分之一阈值）[9]，但你构建的**AI 系统**仍可能触发第 50 条透明度义务（告知用户在和 AI 交互、生成内容标记）以及未来的高风险义务（现已推迟到 2027-12）[3][5]。选型时，上游模型有没有合规的训练数据摘要、有没有欧盟授权代表，开始成为一项实际的供应链风险。

---

## 参考资料

1. European Commission. [The General-Purpose AI Code of Practice](https://digital-strategy.ec.europa.eu/en/policies/contents-code-gpai).
2. TechCrunch. [Meta refuses to sign EU's AI code of practice](https://techcrunch.com/2025/07/18/meta-refuses-to-sign-eus-ai-code-of-practice/). July 18, 2025.
3. euaiact.com. [Digital Omnibus on AI: What Changed in the EU AI Act](https://www.euaiact.com/digital-omnibus-ai).
4. Publications Office of the EU. [Regulation (EU) 2026/1744 (Digital Omnibus on AI)](https://op.europa.eu/en/publication-detail/-/publication/b459c07f-86fb-11f1-bf5e-01aa75ed71a1/language-en).
5. European Commission press release IP/26/1714. [Commission starts enforcing AI Act rules and new transparency requirements on 2 August](https://ec.europa.eu/commission/presscorner/api/files/document/print/en/ip_26_1714/IP_26_1714_EN.pdf). July 31, 2026.
6. IAPP / Andreas Mätzler. [Takeaways for GPAI providers from the AI Office's first requests for information](https://iapp.org/news/a/takeaways-for-gpai-providers-from-the-ai-office-s-first-requests-for-information). December 2, 2026；另见 [Prighter](https://prighter.com/resources/ai-office-request-for-information-gpai).
7. Pebblous. [EU AI Act Article 53 Training-Data Summaries: Who Filled the Template](https://blog.pebblous.ai/blog/eu-training-data-summary-gap/en/)（引 Article 101）.
8. AI Act Service Desk. [How does the AI Act apply to general-purpose AI models released as open-source?](https://ai-act-service-desk.ec.europa.eu/en/ai-act/faq/how-does-ai-act-apply-general-purpose-ai-models-released-open-source)
9. European Commission. [Guidelines on obligations for General-Purpose AI providers (Q&A)](https://digital-strategy.ec.europa.eu/en/faqs/guidelines-obligations-general-purpose-ai-providers).
10. Wikipedia. [General-Purpose AI Code of Practice](https://en.wikipedia.org/wiki/General-Purpose_AI_Code_of_Practice).
11. LaunchPerk. [EU names 22 signatories of its General-Purpose AI Code of Practice](https://launchperk.com/ai-news/eu-ai-act-gpai-code-signatories-october-2026/). October 23, 2026（基于委员会 2026-10-07 版名单存档）.
12. Inside China AI. [Moonshot AI: Kimi's Open-Weight Models and How They Reach Europe](https://insidechinaai.com/moonshot-ai/). November 17, 2026.
13. 北京德和衡律师事务所 史蕾、辛晓天. [How Should Chinese GPAI Companies Respond to the EU AI Act?](https://www.deheheng.com/enUS/academy/lssd/8300000000000080) October 24, 2026.
14. 9to5AI. [Meta Muse Spark explained](https://9to5ai.tech/meta-muse-spark-explained). October 13, 2026.
15. Pebblous. [EU AI Act Article 53 Training-Data Summaries: Who Filled the Template](https://blog.pebblous.ai/blog/eu-training-data-summary-gap/en/).
16. Meta. [Meta is Signing the EU AI Act Code of Practice on Transparency of AI-Generated Content](https://about.fb.com/news/2026/07/meta-is-signing-the-eu-ai-act-code-of-practice-on-transparency-of-ai-generated-content/). July 28, 2026.
17. InfoWorld. [Mistral 5 open-weight models put a $1B revenue gate on enterprise use](https://www.infoworld.com/article/4263203/mistral-5-open-weight-models-put-a-1b-revenue-gate-on-enterprise-use.html). December 18, 2026.
18. The Frontier. [Mistral Large 4 is billed as open weights, but its own AI Act papers list proprietary licenses](https://www.thefrontier.dev/articles/mistral-large-4-open-weights-claims). October 6, 2026.
19. Mistral AI. [Mistral 5 Flash – Public Summary of Training Content](https://legal.mistral.ai/documents/Mistral%205%20Flash%20-%20Public%20Summary%20of%20Training%20Content.docx-1.pdf).
20. CASRAI. [DeepSeek Publishes Policy That Can Keep Its Most Capable AI Models Off Open-Weight Download](https://casrai.org/news/deepseek-systemic-risk-policy-open-weight-release-limits-2026). December 3, 2026.
21. AI Policy Bulletin. [When Are Open-Weight Models Too Dangerous to Release?](https://newsletter.aipolicybulletin.org/p/when-are-open-weight-models-too-dangerous)
22. Blankvoort, Pandit, Gahntz. [Quality Assessment of Public Summary of Training Content for GPAI models required by AI Act Article 53(1)(d)](https://arxiv.org/abs/2603.13270). arXiv:2603.13270.
23. EUR-Lex. [Regulation (EU) 2024/1689 (Artificial Intelligence Act)](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32024R1689). 另见合并文本 [CELEX:02024R1689-20260727](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02024R1689-20260727)。
24. European Commission. [AI Act | Shaping Europe’s digital future](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai).
25. AI Act Service Desk. [What does the ‘risk-based approach’ mean?](https://ai-act-service-desk.ec.europa.eu/en/ai-act/faq/what-does-risk-based-approach-mean)
26. European Commission. [European AI Office](https://digital-strategy.ec.europa.eu/en/policies/ai-office).
27. European Commission. [The enforcement framework of the AI Act](https://digital-strategy.ec.europa.eu/en/policies/enforcement-ai-act).
28. AI Act Service Desk. [Article 113: Entry into force and application](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-113).
29. Malik, Solaiman. [Appraising the Institutional Framework of the EU’s Artificial Intelligence Act (AI Act)](https://doi.org/10.1007/978-3-031-98406-8_5). 2025.
30. Hooker. [On the Limitations of Compute Thresholds as a Governance Strategy](https://arxiv.org/abs/2407.05694). arXiv:2407.05694.
31. Ebers. [Truly Risk-based Regulation of Artificial Intelligence: How to Implement the EU’s AI Act](https://www.cambridge.org/core/journals/european-journal-of-risk-regulation/article/truly-riskbased-regulation-of-artificial-intelligence-how-to-implement-the-eus-ai-act/E526C1D0D7368F9691082220609D60F4). European Journal of Risk Regulation, 2025.

## 延伸讨论

- [Issue #40：是否有前沿模型厂商禁止了EU区域的下载](https://github.com/gnawux/agentic-log/issues/40)
