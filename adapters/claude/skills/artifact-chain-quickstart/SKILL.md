---
name: artifact-chain-quickstart
description: artifact-chain-assistant 插件内的统一路由入口。用户用自然语言描述制品链/artifact-graph 相关需求（如"这个项目的制品链怎么用"、"帮我刷新版本锁"、"这个项目的制品链下一步该做什么"）但不知道用哪个技能时，按确定性路由表推荐正确的入口技能和最小调用提示词。只响应制品链领域信号，不认领无领域限定的裸全局输入。
---

<!-- @feature ACA21 @scenario S-88 -->
<!-- @feature ACA23 @scenario S-96 -->

# artifact-chain-quickstart — 制品链统一意图路由

## 一、适用场景与不做边界

- **适用场景**：为首次接触 `artifact-chain-assistant` 或不确定应调用哪个入口技能的用户提供统一分诊入口，按自然语言意图匹配目标技能、说明理由并生成最小调用提示词。
- **不做边界**：
  - **纯路由**：不执行任何写操作，不执行项目分析，不复制下游技能业务逻辑，不运行任何脚本。
  - **不认领无领域限定输入**：对于 `"hello"`、通用能力询问或 `"怎么开始"` 等无制品链领域限定的裸全局输入，本技能不认领，交由宿主或其他插件处理。
  - **不猜测意图**：用户意图模糊时输出追问而非猜测路由；意图命中多个技能时列出候选与区分标准由用户选择；超出插件能力范围时明确说明并建议外部资源。
  - **沿用精确授权**：把当前任务已明确授权的目标与动作直接交给下游技能，不重复询问；仅在下游发现范围扩大时再请求确认。

## 二、核心对象与输入输出契约

- **权威路由源引用**：本表与插件安装根下 `$PLUGIN_ROOT/scripts/lib/entry-discovery.mjs` 的权威路由向量完全一致，由确定性合同测试锁定，不得手工漂移（`$PLUGIN_ROOT` 指宿主按安装说明发现的插件安装根；本技能只引用不执行脚本）。

```json quickstart-routing-table
{
  "vectors": [
    { "phrase": "这个项目的制品链怎么用", "lang": "zh", "target": "help" },
    { "phrase": "artifact-chain-assistant 有哪些能力", "lang": "zh", "target": "help" },
    { "phrase": "how does the artifact chain work", "lang": "en", "target": "help" },
    { "phrase": "what can artifact-chain-assistant do", "lang": "en", "target": "help" },
    { "phrase": "我的制品链环境准备好了吗", "lang": "zh", "target": "setup" },
    { "phrase": "帮我检查 artifact-chain 环境", "lang": "zh", "target": "setup" },
    { "phrase": "is my artifact-chain environment ready", "lang": "en", "target": "setup" },
    { "phrase": "帮我初始化这个项目的制品链", "lang": "zh", "target": "setup-then-bootstrap" },
    { "phrase": "怎么开始使用 artifact-chain-assistant", "lang": "zh", "target": "setup-then-bootstrap" },
    { "phrase": "initialize the artifact chain for this project", "lang": "en", "target": "setup-then-bootstrap" },
    { "phrase": "how do i get started with artifact-chain", "lang": "en", "target": "setup-then-bootstrap" },
    { "phrase": "这个项目的制品链下一步该做什么", "lang": "zh", "target": "where-am-i" },
    { "phrase": "这个项目的制品链现在该从哪里入手", "lang": "zh", "target": "where-am-i" },
    { "phrase": "what should i do next with the artifact chain", "lang": "en", "target": "where-am-i" },
    { "phrase": "帮我把这些想法保存到制品链需求池", "lang": "zh", "target": "requirements" },
    { "phrase": "盘点这个项目的制品链已有能力和证据缺口", "lang": "zh", "target": "where-am-i" },
    { "phrase": "更新这条制品链需求的处置和承接位置", "lang": "zh", "target": "requirements" },
    { "phrase": "把这些制品链需求承接到本轮迭代 spec", "lang": "zh", "target": "requirements" },
    { "phrase": "补齐这个存量项目缺少的制品链制品", "lang": "zh", "target": "where-am-i" },
    { "phrase": "按制品链现有契约修复缺陷并保持行为一致", "lang": "zh", "target": "where-am-i" },
    { "phrase": "把大型迁移拆成多批可验收 artifact-chain spec", "lang": "zh", "target": "requirements" },
    { "phrase": "capture these ideas in the artifact-chain requirement pool", "lang": "en", "target": "requirements" },
    { "phrase": "帮我刷新版本锁", "lang": "zh", "target": "maintainer" },
    { "phrase": "refresh the version lock", "lang": "en", "target": "maintainer" },
    { "phrase": "请审阅这个 PRD feature", "lang": "zh", "target": "family-service" },
    { "phrase": "review this design spec", "lang": "en", "target": "family-service" }
  ],
  "targets": {
    "help": { "skill": "artifact-chain-help", "authorizationGate": false },
    "setup": { "skill": "artifact-chain-setup", "authorizationGate": false },
    "setup-then-bootstrap": { "skill": "artifact-chain-bootstrap", "authorizationGate": true },
    "where-am-i": { "skill": "artifact-chain-where-am-i", "authorizationGate": false },
    "requirements": { "skill": "artifact-chain-requirements", "authorizationGate": false },
    "maintainer": { "skill": "artifact-chain-maintainer", "authorizationGate": false },
    "family-service": { "skill": null, "authorizationGate": false }
  }
}
```

- **输出格式契约**：

```
## 路由建议

**目标技能**：`artifact-chain-help`
**推荐理由**：您询问的是插件能力，artifact-chain-help 技能展示标准 Family API 和采用步骤。
**最小提示词**：`请展示 artifact-chain-assistant 的标准能力和采用步骤。`

> 直接将最小提示词发送给助手即可启动目标技能。
```

## 三、分步工序与脚本/子智能体分工

本技能全程在当前主会话通过轻量规则匹配完成，不执行脚本，不写入文件，不派生修改类子智能体。

**应用规则**：

- 模糊的项目任务（"制品链下一步该做什么"、"制品链该从哪里入手"）路由 `artifact-chain-where-am-i`。
- 跨模块复杂诉求、新产品或新技能族立项、方案路线拉齐路由 `demand-proof`（无需项目预先配置 `artifact-graph.config.yaml`，完成双盲双向印证、四层分层成稿与双轨盲审拍板后，再交接 `artifact-chain-requirements` 或 `spec-author`；日常单点修 Bug 或简单问答不触发）。
- 收集想法、查询或更新需求、把需求承接到迭代 SPEC 时路由 `artifact-chain-requirements`。收集和只读查询不要求项目先有配置或 Registry。
- 环境诊断（"制品链环境准备好了吗"、"检查 artifact-chain 环境"）路由 `artifact-chain-setup`。
- 写入初始化（"初始化制品链"、"怎么开始使用 artifact-chain-assistant"）先路由 `artifact-chain-setup`：setup 默认只读诊断，机械安装步骤（装 CLI、装 hooks、注入 `AGENTS.md` 触发块、`CLAUDE.md` 薄指针）经用户明确确认后由 setup 直接执行；仅当涉及项目级配置决策（制品类型裁剪、config 合同内容、版本锁 bootstrap 决策、完整工作法章节）时才进入 `artifact-chain-bootstrap`；未获确认不得建议执行任何写操作。
- 无领域限定的裸全局输入（"hello"、通用能力查询、"怎么开始"）不在本表范围，本技能不认领，交由宿主或其他插件处理。
- 表中没有相近意图时，按下述意图规则判断；仍不明确时输出追问，不猜测路由。

### 意图路由细则

1. **能力说明或功能查询**（制品链能做什么、制品链能力、制品链功能、artifact chain、artifact-chain-assistant 能力）
   - 目标：`artifact-chain-help`｜提示词：`请展示 artifact-chain-assistant 的标准能力和采用步骤。`
2. **环境检查或采用状态确认**（制品链环境、artifact-chain 环境、版本锁状态、doctor、artifact-graph CLI）
   - 目标：`artifact-chain-setup`｜提示词：`请检查我的环境是否具备使用 artifact-chain-assistant 的条件。`
3. **首次初始化或结构修复**（初始化制品链、artifact-chain 初始化、bootstrap、配置 artifact-graph、修复制品链配置）
   - 目标：先 `artifact-chain-setup`，机械安装由 setup 经用户确认后执行；需要项目级配置决策时进入 `artifact-chain-bootstrap`｜提示词：`请先检查我的环境状态，然后引导我完成项目初始化。`
4. **模糊的项目需求或制品定位**（制品链下一步、制品在哪、制品定位、当前制品状态、artifact-graph 查询）
   - 目标：`artifact-chain-where-am-i`｜提示词：`请分析我的项目当前状态并推荐下一步。`
5. **需求收集、更新与迭代承接**（保存想法、需求池、更新需求、合并需求、延期需求、迭代 SPEC、大型迁移分批）
   - 目标：`artifact-chain-requirements`｜提示词：`请把这些想法保存到需求池，查找重复项，并把我选中的需求承接到本轮 SPEC。`
6. **日常维护、版本锁刷新或 hook 管理**（制品链维护、刷新锁、version-lock、hook、refresh the version lock）
   - 目标：`artifact-chain-maintainer`｜提示词：`请帮我执行日常维护任务。`
7. **制品拆分、身份拆分、跨文件移动或重编号**（拆分制品、拆分 PRD、制品重组、跨文件移动、重编号、restructure artifact）
   - 目标：`artifact-chain-restructure`（先用 `artifact-graph restructure inspect` 区分确定性变换与业务语义判断，再编译实际候选；只有发生业务语义判断时才安排独立只读复审。完整人工映射和纯确定性路径不强制调用模型。用户授权覆盖真实写入、复审通过且操作者给出写入前提后，同一技能才继续路由应用、恢复与清理）
   - 最小提示词：`请在我授权的路径内分析这次制品重组，生成映射和候选计划；如果我的授权已经覆盖应用，请先把计划保存到候选写集之外的路径并告诉我该路径，再按需要确认的写入前提执行。`
8. **SPEC 收敛或执行输入生成**（收敛 SPEC、生成 SPEC、编写 SPEC、裁剪规格、优化执行计划、spec-author、遗漏场景、删除与重命名风险）
   - 目标：先确认需求已由 `artifact-chain-requirements` 保存或选定，再路由 `spec-author`（在必要正文、关系与适用评审完成前只输出缺口和补齐安排，完成后再编写 SPEC 与执行输入；不登记需求、不批准发布）
   - 最小提示词：`请使用 spec-author。必要正文、关系与适用评审未完成时只报告缺口和补齐安排，不要交付 SPEC；完成后从已选需求编写本轮 SPEC 与执行输入，并识别遗漏场景、删除与重命名风险。`
9. **明确的制品制作/审阅/修复任务**（制作、审阅、修复、author、review、repair、PRD、scenario、design）
   - 目标：对应的 `family/service`（用户已明确操作与类型时直接路由专业入口）｜提示词示例：`请审阅这个 PRD feature 制品。`
10. **技能族规范采用或治理检查**（技能族规范、规范采用、职责边界、治理检查、配置就绪、专业审计）
    - 目标：先用 `artifact-chain-where-am-i` 确认项目事实和规范适用性；需要环境诊断时转 `artifact-chain-setup`，需要经授权写入项目配置时转 `artifact-chain-bootstrap`，需要通用图健康结果时转 `artifact-audit`
    - 最小提示词：`请先盘点项目事实和规范适用性，再说明配置采用、通用图检查与专业判断各由谁负责。`
11. **图专业证明或 health 扫描**（图专业证明、check-professional、read-proof、制品链 health、图健康扫描、读取图证明）
    - 目标：`artifact-audit`（`artifact-audit health` 路由到 `artifact-graph check-professional` 与 `read-proof`；capability 和 release-gate 走原范围）
    - 最小提示词：`请用 artifact-audit health 做图专业扫描；若需要证明文件，再给出绝对输出路径并用 read-proof 阅读。`
12. **跨模块复杂诉求、新产品/新技能族立项或整体路线拉齐**（复杂需求对齐、前置正向证明、新产品立项、新技能族立项、拉齐整体路线、demand-proof）
    - 目标：`demand-proof`（零仓库前置入口，无需预先配置 `artifact-graph.config.yaml`；依次完成双盲双向印证、四层分层成稿与三步通用证伪及双轨盲审收口，呈交用户拍板后无缝交接 `artifact-chain-requirements` 或 `spec-author`）
    - 最小提示词：`请使用 demand-proof 对这项复杂诉求开展双盲双向印证、四层分层成稿与独立证伪盲审，拍板后再交接下游需求或规格入口。`
13. **意图不明确时输出追问示例**：

```
您的意图不太明确，请告诉我更多信息：
- 您想了解 artifact-chain-assistant 能做什么？→ 我会路由到 artifact-chain-help
- 您想检查制品链环境是否准备就绪？→ 我会路由到 artifact-chain-setup
- 您想初始化项目的制品链？→ 我会先检查环境；机械安装由 setup 经您确认后执行，项目级配置决策再进 bootstrap
- 您想知道制品链下一步该做什么？→ 我会路由到 artifact-chain-where-am-i
- 您有明确的制品任务？→ 请描述具体操作（制作/审阅/修复）和制品类型
- 您要收敛或生成 SPEC？→ 我会先确认需求条目，再路由到 spec-author
```

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 是否严格保持了纯路由零写入与零分析执行边界？
- 若用户输入缺少制品链领域信号，是否拒绝认领而未越界拦截？
- 推荐写入型任务（如初始化、重组应用）时，是否明确保留了下游确认与授权门禁？

### 完成判据
- **正常完成**：输出包含“目标技能、推荐理由、最小提示词”的唯一清晰路由建议；或针对模糊诉求输出带选项的追问。
- **不适用退出**：无制品链领域限定的裸全局输入不予认领。
