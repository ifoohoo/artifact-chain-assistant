---
name: spec-author
description: 编写、修订或审校增量 SPEC、执行计划与分层任务输入。在前置正文、图关系与适用评审齐备后，完成上游能力正向匹配、双向语义覆盖、artifact.spec@1 标记校验与独立正文审阅。
---

# SPEC 编写 — 增量规格收敛与执行输入编排

## 一、适用场景与不做边界

帮助规格作者和审阅者得到可执行的最小完整方案。裁剪对象是实现手段与重复工作，不是用户要求、真实验收或安全边界。允许结论为“当前方案无需修改”。

- **适用场景**：从已选定需求出发，在必要前置正文、图关系与适用专业评审齐备后，编写或审校本轮相对基线的增量 SPEC、独立启动单、唯一公共执行计划与分层任务输入。
- **不做边界**：
  - 不登记或替代需求池（需求收集、查重与处置归属 `artifact-chain-requirements`），不批准发布。
  - **前置未齐前绝不交付 SPEC**：前置正文、关系或适用评审未齐时，只输出需求、具体缺口、实际补齐安排和方案讨论；**不给本轮规格命名，不交付 SPEC，也不把补齐写成后续 T0** 或“待完善 SPEC”。
  - 不虚构 worker，不把未评审写成通过，**不得静默缩小请求范围**来产出局部 SPEC。
  - 已有实现时先判断缺的是行为、证据还是执行环境，不能把缺证直接转成重新开发。
  - 不在助手参考目录复制第二份 `artifact.spec@1` schema，不自建加载器、控制器、评分表或第二套表达脚本，也不得把个人技能目录当作插件入口。

## 二、核心对象与输入输出契约

- **输入来源**：
  - 用户原始要求、已确认裁决、`AGENTS.md`、当前生效配置、`artifact-profiles/project.yaml`、项目模板、目录说明及阶段约定。
  - 默认测试规划交接产物（由 `references/default-testing.md` 取得）、上游能力正向匹配结论（`references/capability-matching.md`）与规格修改核对（`references/openspec-methods.md`）。
- **核心交付结构（来源索引 + 增量正文）**：
  - SPEC 由两部分组成：来源索引，加上本轮相对基线的增量正文（完整 PRD、场景和详细设计仍由原制品维护，不得只放链接，也不得复制整份制品变成第二份日常正文）。
  - 索引写明制品身份、具体章节、本轮采用内容和版本依据（项目 Git 引用、版本锁或评审快照；引用未提交正文时写明工作树基线与评审快照，**`HEAD` 不是未提交正文的版本**）。
  - 增量正文描述目标行为、保留要求、关键实现决定、涉及源文件/派生物/外部对象及可观察验收；**执行计划独立引用**，不把完整任务进度复制进 SPEC。
  - 默认对照插件 `templates/core/spec-entry.starter.md`（保留 `changes`、`scope`、`acceptance`、`acceptance-record`、`archive-record` 五个生命周期章节与标记）；**项目已经有实际模板时，以项目模板为准**。
- **官方标记合同（`artifact.spec@1`）**：声明源只在 Graph 包 `contracts/spec/schema.json`（`authority` 与 `namespace` 均为 `artifact`）。
- **已采用正式消费合同的交接检查契约**：

```bash
node "$PLUGIN_ROOT/scripts/check-workflow-profile.mjs" --root <项目根> --action generate --domain spec --target <项目内SPEC路径> --phase handoff --format json
```

## 三、分步工序与脚本/子智能体分工

### 先选择本次规格作者

在正文准备与前置制作前，按 `<plugin-root>/skills/artifact-review/references/method-selection.md` 查询 `artifact / spec / author`。若选中本入口，继续第 0 节原专业闭环，不重复委派自身；若选中其他真实 Skill，交接原要求、模板、前置与权限并停止默认作者。解析失败仅停止依赖制作，保留具体缺口。

补全需求、功能或场景前置正文时，分别按 `<plugin-root>/skills/artifact-review/references/method-selection.md` 查询 `requirement / author`、`prd-feature / author`、`scenario-script / author`，不固定调用默认作者。替代提供方输出仍满足第 0 节的正文、关系与适用独立评审要求；前置未齐时不命名正式 SPEC，标记验证与完整独立全文审阅不取消。

## 0. 必要前置完成后才编写 SPEC

编写顺序固定为：从用户原始需求与已确认裁决确定行为变化、保留保证、项目和交接；读取各项目当前生效的配置、模板、profile、目录说明和阶段约定，确认迭代是否已经落在文件和调用映射上；按本次影响判断必要制品；实际完成正文、关系与适用评审；之后才输出 SPEC 和执行输入。定义存在或声明已升级不算正文已经齐备。

方法返回 `NEEDS_INPUT` 时保留该真实缺口，不虚构 worker，不把未评审写成通过。**与该缺口没有依赖的准备工作可以继续**。无定义或存在阻断缺口时，按授权衔接 `artifact-chain-bootstrap` 或项目维护入口并在返回后重读实际文件；其他流程已生效结果直接读取不重跑；旧定义仍适用就沿用，不以定义不足裁掉真实需求。

### 0.0 默认测试交接

<!-- @feature ACA27 @scenario S-151 -->

在准备前置制品并确定验证范围、验收口径与停止条件时，按 `references/default-testing.md` 实际调用默认测试规划入口并读取返回的测试计划，不能只口头给出建议而不执行交接。规划阶段不索要尚未发生的测试运行结果；待进入实施阶段且具备运行条件后，再衔接测试执行入口。测试技能只负责测试方法与核收计划，不能替代专业制品作者与独立正文审阅。

### 0.1 四项判断分开写

对每个受影响项目分别给出四项结论，每项都写依据：

1. 范围依据
2. 正文充分性
3. 必要关系
4. 适用评审

每项写下实际已核实的结论和依据。必要材料、关系与评审都已完成时，已核实结论可以表示为已满足。`缺失`、`未检查`、`依据不足`、`不适用` 分别表示四种缺口，四词不是穷尽值域。不要把它们混成一个总评。

下列情况分别报告，不能互相抵消：

- 必要前置尚未创建
- 必要前置没有被引用
- 必要前置没有进入图
- 节点只指向一个缺失的附件
- 实际依赖的关系没有建立

文件存在、标题、ID、标记齐全、图校验成功或版本锁成功，都不能掩盖正文或关系缺口。`carried_into`、SPEC 引用和图影响只作定位线索，不作为范围上限。Schema 无法表达真实需求时保留需求并报告定义缺口，不把未入图自动当成业务缺失。

沿用历史正文或历史评审时，核对适用范围、版本和当前正文。变化部分必须有自己的适用评审，不全量重审未变化的历史。开发前测试规格与开发后真实执行结果分开记录，开发前不索要尚未发生的执行结果。

### 0.2 独立全文审阅与开发补漏

前置专业评审和完整 SPEC 审阅是两项不同职责，不能互相补签。前置完成后，由不同职责在同一轮集中审阅中先复核范围依据，再核对完整正文和必要附件。作者整理的来源表只是导航，不是审阅范围上限。审阅者必须主动查找作者遗漏的必要来源。

开发补漏或遗留补档仍先了解需求影响和有效定义：

- 事实明确，只缺说明或关系：按授权补齐并复审受影响制品、SPEC 和实现。
- 实现偏离已批准设计：报告冲突，交给相应职责，不在规格里隐性改要求。
- 意图不明：保留待确认。不从代码反推批准需求，不倒填历史。
- 没有真实方法返回时，不报告闭环通过。

### 0.3 来源索引、增量正文与项目模板

按核心契约组织来源索引与增量正文，明确工作树基线或已核验评审快照，`HEAD` 不是未提交正文的版本；执行计划独立引用，项目已经有实际模板时，以项目模板为准。

## 1. 限定本次检查

按本次任务选择编写、改稿或只读审阅，并明确关注的风险与阶段。读取适用的 `AGENTS.md`、用户原目标及当前 SPEC、执行计划中本次判断所需的完整内容，按风险补读直接相关接口、调用方、测试或证据；缺材料时给条件结论，不补造事实。短小改动只检查实际相关项。

## 2. 先保护结果，再裁剪手段

从原目标确认用户可观察的结果、真实使用场景、兼容要求、安全边界和完成条件。对拟修改内容核对：删除后哪项结果或合同会失去保证、现有实现或上游公共能力能否覆盖、复杂度是否来自未来预留或对称性假设。不能以“优化”名义删除原验收或安全要求；改变目标、合同、权限或权威归属的建议单列待决。

## 3. 规格阶段完成正向能力匹配

生成过程中，在实现方案和任务拆分定型前完成上游能力正向匹配；生成结束后，结合唯一执行计划核对匹配结论是否进入具体任务。读取 [上游能力正向匹配](references/capability-matching.md)，把直接采用、薄适配、领域保留及未采用理由直接写进权威 SPEC 的“底层能力采用与编排”部分（任务表引用同一结论），并按该参考第 6 节完成本轮 SPEC 与相关制品的双向语义覆盖核对。

### 3.1 修改粒度、删除重命名与反例

读取 [规格修改与审阅方法](references/openspec-methods.md)，在语义准备、对照组织与交付核对中执行：以完整需求及全部相关场景为修改单位；分别检查删除与重命名；按需求展示基线与目标差异；把配置结构错误交给现有加载与 `artifact-chain-setup` 诊断；识别遗漏场景、同名异义、空材料与勾选无证据。

## 3.2 标记合同与独立正文审阅

生成或优化完整 `SPEC` 时，先确认目标项目实际采用的合同，再对完整新 `SPEC` 做机械标记与独立正文两层检查。标记通过不等于业务完整；上游 PRD 审阅、已有 `prd-feature/review` 结论、前置专业评审，以及通用 `review` 的目录或就绪结果，都不能代替本轮独立的完整 `SPEC` 正文审阅（审阅职责隔离与范围要求见第 0.2 节）。

采用步骤：

1. 读取目标项目实际使用的 SPEC 模板（默认 `templates/core/spec-entry.starter.md`；项目另有模板以项目为准）。
2. 用现有 CLI `artifact-graph contract explain --contract artifact.spec@1 --contracts-dir <contracts> --format json` 读取真实 `identity`、`revisionDigest` 和 `semanticMarkers`（以本次结果为准，不维护平行常量）。
3. 有效机械采用必须看到非空必需标记集合：`changes`、`scope`、`acceptance`（`acceptance-record`、`archive-record` 为可选标记，草稿不得伪造 `passed` 或归档）。
4. 对完整新 `SPEC` 调用 `artifact-graph contract validate-markers`，传入 `--contract artifact.spec@1`、`--contracts-dir`、`--revision-digest`（与本次 `explain` 一致）、`--markdown`（完整 SPEC 路径）、`--format json`。不得用 `contract validate` 或 `normalize` 冒充正文验证。
5. **后台 AI 首轮双检微循环**：交付人工审签前，先由 **① 确定性校验（`validate-markers`、`artifact-graph validate` 及正式项目门禁 `check-workflow-profile.mjs --phase handoff`）** 与 **② 不同职责的独立只读 `SubAgent`** 对完整正文、业务来源和必要附件执行首轮双检；若检出缺口先在后台自动返工（最多 2 轮），仅向人类呈交高完成度半成品与清晰审签摘要。两层都通过，才可完成 `SPEC` 验收（独立职责实际读取 `<plugin-root>/skills/artifact-review/references/type-methods.md` 的 `spec` 方法；路由 `artifact-review spec` 仍须过项目 profile 就绪检查并提交真实独立语义 Review Result）。

拒绝把下列情况写成机械通过：未知合同；合同未定义或 `semanticMarkers` 为空；只有可选标记、缺少任一必需标记；重复标记；未知标记。采用前确认实际安装的 Graph 包提供 artifact.spec@1 并记录真实来源；在独立消费者环境中必须从当前实际安装的 `artifact-graph` 包内解析合同目录，不得回读父工程源码工作树。项目可显式采用自身合同，但不得冒用 `artifact` 官方身份。

## 4. 将规格组织为可承接的执行输入

多职责、跨会话或存在任务依赖时，读取 [执行编排与分层读取](references/execution-contract.md)，交付业务规格、独立启动单、唯一公共执行计划和各职责任务文件；单职责窄写集小改动可保持单文件。

- **正式交接与实施接续显式检查**：仅对已明确采用正式消费合同的项目，正式交接使用 `--phase handoff`，实施或跨会话接续改用 `--phase execute` 重读最新文件，运行生效的 `generate.spec` 校验器与完整项目门禁，核对 SPEC `evidence` 中引用的 `SUCCEEDED`/`PASS` 独立审阅结果（`review.files` 须显式列出该 SPEC 路径，`review.source_files` 与 `evidence` `reviewed-input` 摘要逐一对应；禁止回填旧审阅摘要或用非 `SPEC` 审阅顶替）。正式阶段 `public-worker` 仅开放只读 `review/spec` 核验，对 `generate`/`repair` 返回 `BLOCKED`。调用方须读取 JSON 中真实 `status` 与 `decision`，不凭退出 `0` 假定通过。

## 5. 核对产品实现路径与风险按需补查

集中检查事实与复用、依赖与编排、验证与证据、收尾与成本（只展开有信号项）；实施和返工用聚焦测试，批末跑权威完整门禁。涉及慢测试优化时读 `test-performance-optimizer`，Foundation 命中项使用 `foundation-adoption-review`；阶段循环或读集风险读 [条件检查](references/conditional-checks.md)。

## 7. 文档生成后优化可读性

本技能生成或修改的各类中文文档，在内容成稿后、最终交付核对前，按插件内已发布公共参考执行拟稿与核收。执行本节前，必须从当前插件安装根完整读取：

- `$PLUGIN_ROOT/skills/spec-author/references/shared-writing-workflow.md`
- `$PLUGIN_ROOT/skills/spec-author/references/expression-service-config.md`

两份参考与 Docs 公开发布版本 `skill-family-docs-v0.6.7`（提交 `7433554d2e2995729c2aafee52eb525ca827446d`）字节一致。不要改写这两份参考；运行时不依赖 Docs 工作树或个人技能目录。脚本路径为 `$PLUGIN_ROOT/skills/spec-author/scripts/expression-outbound.mjs`（与 `skill-family-docs-v0.6.6` 提交 `084b53a60bf871dd311e3eb62b398a9c48e3821b` 字节一致，不要修改）。

配置沿用 `SKILL_FAMILY_DOCS_ENDPOINT`、`SKILL_FAMILY_DOCS_MODEL`、`SKILL_FAMILY_DOCS_CREDENTIAL_ENV`，只通过 `artifact-chain-setup` → `$PLUGIN_ROOT/scripts/setup-checks.mjs` 检查（不从 `LLM_*` 自动补齐）；缺配置或失败时保留语义审阅并报告“可读性优化未完成”，严禁凭据进入日志或参数。按流程先读全文定大纲，按完整语义单元顺序拟稿并仅把宿主接受的稿作为后续小节前文（只有宿主接受的稿可以作为后续小节前文），最后拼接做事实核对与冷读；候选写到仓外绝对路径，交付时分别报告外发表达步骤状态与宿主语义核收状态。

## 8. 一次收敛并交付

集中输出有依据的修改与对应成本/验收说明。交付前按执行参考第 5 节、能力匹配第 6 节及 [规格修改与审阅方法](references/openspec-methods.md) 完成集中核对；有覆盖未决时报告“文档已整理，相关任务暂不可委派”并写明待补评审或待用户裁决。后续纯文字润色走轻量刷锁；若涉及业务规则、接口或契约实质变更，明确提示下游关联制品同步与增量刷新。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 是否已在必要前置未齐时拒绝命名和交付 SPEC（且未把补齐写成 T0）？
- 四项判断（范围依据、正文充分性、必要关系、适用评审）是否分开给出事实依据，且来源索引未将 `HEAD` 当作未提交正文版本？
- 是否已完成上游能力正向匹配、双向语义覆盖核对、`artifact.spec@1` `validate-markers` 检查，以及独立只读 `SubAgent` 完整正文双检（非仅依赖 PRD/前置评审或模板通过）？
- 表达优化（如启用）是否严格仅将宿主接受稿传入后续小节，且分别汇报外发表达状态与宿主核收状态？

### 完成判据
- **前置缺失态**：输出真实缺口清单、依赖隔离的可续工作项与补齐安排，不交付 SPEC。
- **正常完成**：完整 SPEC（及执行输入）通过 `validate-markers` 与独立只读正文审阅，双向覆盖与四项判断均成立，呈现清晰的审签摘要。
