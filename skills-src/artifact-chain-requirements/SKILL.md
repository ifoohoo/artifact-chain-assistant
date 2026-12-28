---
name: artifact-chain-requirements
description: 收集、查询和更新项目的需求条目，维护“交付状态 + 处置安排 + 目标满足程度”双维台账，并将选定需求承接到增量 SPEC。支持随口保存原始想法、查重关联、合并/延期/放弃处置、跨项目交接及 add/modify/delete 逐项验收回写；需求收集与只读查询不依赖图配置或方法注册表。
---

# artifact-chain-requirements — 需求池管理与迭代承接

## 一、适用场景与不做边界

- **适用场景**：把用户的原始诉求完整保存在受控台账中，维持“需求条目 → 当前制品 → 增量 SPEC → 验收证据”的可追溯链路；支持跨仓库随口记想法、本地查重与父子/派生关联、双维状态更新、跨项目交接，以及把选定需求承接到增量 SPEC 并在实施后逐项验收回写。
- **不做边界**：
  - 需求池只保管原始诉求、目标满足程度与业务处置安排，**不复制**执行计划进度、长任务状态或发布流水线状态。
  - **纯原始想法收集、只读查询或处置状态登记不依赖 `artifact-graph` 配置或 Method Registry**，不得强迫用户先完成建链。
  - **收集不代表已批准**（仅可标为 `captured` 或 `proposed`），登记者不得自行认定需求已完成或已通过；不得借合并删除来源文件，不得越界直接改写外部仓库，不得人工覆写由下游真实锁机器派生的 `computedSatisfaction`。

## 二、核心对象与输入输出契约

- **权威存储位置**：
  - 尚未选定具体仓库的跨项目想法：`artifact-graph inbox add "<原始想法>" --context "<背景>"` 记入工作区 `.artifact-inbox/ideas.jsonl`（初始状态 `captured`，自动扫描近似故事与需求，不触发项目初始化）。
  - 已确定目标项目的需求条目：沿用项目既有目录与编号约定；无约定时使用 `artifacts/requirements/<id>.md` 与 `^REQ-\d+$`（按最小未使用正整数顺序分配）。项目尚未配置 `requirement` 类型时，仍在同一目录创建条目并在 `## 状态记录` 注明“尚未纳入图：项目未配置 requirement 类型”，不另建临时 `inbox` 目录。
- **正交字段与关系契约（禁止互相推导）**：
  - `demand_kind`（诉求性质）：`business`、`it`、`mixed` 或 `unknown`（信息不足填 `unknown`，不凭行业背景臆测）。
  - `requirement_level`（需求层次）：`source`（原始目标、用户原话与待定问题）或 `development`（具备可观察结果、范围边界与直接验收场景的可开发需求；首次输入已完整时可直接建为 `development` 并在 `source` 记录原输入）。
  - 分解与派生关系：`parent_requirement` 指向同层父 ID（`decomposes` 边）；`derived_from` 数组指向来源 `source` 条目（`derives-from` 边），写入前必核实目标存在、无自引用、无环路。上下级与派生条目不是重复项，严禁合并。
- **双维状态与交付事实（互不换算）**：
  - 生命周期交付状态 `status`：`captured`、`proposed`、`approved`、`implemented`、`verified`、`released`（存量补档可按真实证据直接登记，不编造线性中间历史）。
  - 业务处置 `disposition`：`retained`（保留跟进）、`deferred`（暂缓延期，须写重评条件）、`merged`（已合并，必填非自身 `merged_into`）、`abandoned`（放弃不做，保留原来源）、`unknown`。
  - 目标满足程度 `satisfaction`（兼容字段 `coverage`）：`unknown`、`not_met`、`partly_met`、`met`。
- **跨项目与高阶互锁字段**：
  - 跨项目交接在本仓条目 frontmatter 填 `external: true`、`target_project`、`target_ref`、`target_version`（无法锁定时写 `未固定`）与 `acceptance_status`（外部离线或未接收记 `unknown`）。
  - 高阶规划拆分与子项目互锁：高阶仓维护 `artifacts/portfolio-allocations.json`，子项目维护 `artifacts/upstream-bindings.json`，通过 `artifact-graph alignment-audit` 机器派生 `computedSatisfaction` 并由 `alignment-lock` 同步刷新双方摘要。

## 三、分步工序与脚本/子智能体分工

### 专业需求制作的方法选择

仅执行原始想法收集、只读查询或处置状态登记时，直接沿用本需求池流程，不依赖 `artifact-graph` 配置或 Method Registry。若目标项目已启用专业制作方法，在正式撰写开发需求正文前，须先按 `<plugin-root>/skills/artifact-review/references/method-selection.md` 查询 `artifact / requirement / author`：命中本技能时继续执行下文；命中其他已验证 Skill 时，将原始诉求与项目上下文完整交接给该提供方并停止默认作者流程；解析失败时仅暂停正文制作，不影响需求收集与查询。

## 先确定项目根与权威位置

1. **定位项目根与目录**：通过用户指定路径或 `git rev-parse --show-toplevel` 定位项目根，读取项目说明与 `artifact-graph.config.yaml`；尚未选定仓库时落入 `.artifact-inbox/ideas.jsonl`。
2. **拆分多条想法与实例化模板**：一次输入包含多个独立诉求时逐条拆建，不把未选入本轮的想法硬塞入当前 SPEC；复制 `<plugin-root>/templates/core/requirement-entry.starter.md` 替换占位符。
3. **查重与只读汇总**：落盘前用 `rg` 检索标题、关键词、期望行为与来源（已配置时配合 `artifact-graph query --from requirement:<id>`）；命中近似项由用户裁决复用、建关联或合并（保留原条目并填 `merged_into`，严禁删文件）；只读汇总同时展示 `status`、`disposition`、`satisfaction`、`demand_kind`、`requirement_level`、父需求与来源需求（旧条目缺可选字段按 `unknown` 呈现）。
4. **双维状态校验（确定性脚本 + 事实核实）**：修改状态或双维字段前运行校验脚本（支持 `--summary <目录>` 批量汇总）：

```bash
node <plugin-root>/scripts/requirement-state-check.mjs <entry-path> \
  --from <current> --to <next> --evidence <path-or-ref> \
  --disposition <disposition> --satisfaction <level>
```

   - 脚本拦截越界词表与语义矛盾（如 `merged` 缺 `merged_into`、`abandoned` 宣称 `met` 等），返回 `BLOCKED` 时保留原状态；调用方仍须亲自核实 `approved`（批准记录）、`implemented`（真实交付，非仅锁或边声明）、`verified`（实测结果，子项通过不自动推导父项 `verified`）、`released`（发布结果与精确版本）。
5. **默认测试交接**：

<!-- @feature ACA27 @scenario S-151 -->
<!-- @feature ACA29 @scenario S-160 @scenario S-161 -->

   - 仅收集、查询或登记处置时不触发测试规划；当选定需求准备进入本轮迭代并确定验证范围时，先按 `<plugin-root>/skills/spec-author/references/default-testing.md` 调用默认测试规划入口生成测试计划，连同原始需求一并交接给 `spec-author`（规划阶段不索要尚未发生的运行结果）。

## 从需求进入增量 SPEC

将选定需求转为正式迭代规格前，先按 `<plugin-root>/skills/artifact-review/references/method-selection.md` 查询 `artifact / spec / author`（`spec-author` 为默认入口，项目显式覆盖时尊重项目选择；解析失败时保留需求与缺口诊断，不强行生成 SPEC）。

选定作者后遵循正式规格合同：只有受影响项目的必要前置正文、图关系与适用专业评审全部完成后，才生成 SPEC（默认起点模板为 `templates/core/spec-entry.starter.md`，默认目录 `artifacts/specs/`，在需求条目记录 `carried_into`）。ADR 用于记录方案取舍，不替代需求条目。

- **项目术语对齐**：若目标仓存在 `artifacts/glossary/*.md`，录入或修改需求标题与正文前先读取并遵循其中的业务标准中文名，严禁把禁用旧称写入新建需求条目。
- **后台 AI 首轮双检与逐项核收**：在开发需求条目或 SPEC 草案呈交人工前，先完成 **① 确定性校验（`requirement-state-check.mjs` / `artifact-graph validate`）** 与 **② 独立只读 `SubAgent` 核对原诉求保留度、分层/派生关系自洽性与验收可测试性**；若纯文字润色走轻量刷锁，业务规则或契约实质变更提示同步下游制品。
- SPEC 中每项变更须声明 `add`、`modify` 或 `delete`，实施后逐字对照冻结 `target`、边界与验收执行直接行为测试：三者满足标 `passed` 并记录 `evidence` 与 `current_artifact_destination`（`delete` 记历史去向）；任一不符标 `failed` 或保持 `open`；未完成项显式 `carried_into` 下一批；唯有全部 `passed` 方可将 SPEC 的 `status` 改为 `done`（归档 SPEC 不自动改写需求池状态）。

### 六类典型研发旅程与跨技能协作

- **探索盘点**（只读梳理，`where-am-i`）｜**存量补档**（诚实标 `unknown`）｜**初建基线**（`artifact-chain-bootstrap`）｜**常规增量**（需求 → SPEC → 验收回写）｜**缺陷修复或保行为重构**（最小 SPEC/ADR 与回归证据）｜**大型迁移分批**（按依赖拆多批 SPEC）。
- 环境诊断交 `artifact-chain-setup` / `artifact-graph doctor`；图查询与影响面用 `query`/`context`/`packet`/`impact`/`coverage`/`validate`；规格编写与能力匹配交 `spec-author`。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 撰写开发需求正文或转入 SPEC 前，是否已按规定先走完 `method-selection.md` 的宿主中立选择，而纯收集/查询未受未配置或无 Registry 阻断？
- 多条独立诉求是否已逐条拆建、落盘前已 `rg` 查重，且未将父子/派生条目误合并或删除原条目？
- 修改双维状态前是否已执行 `requirement-state-check.mjs` 并亲自核实四类交付事实的真实证据？
- 呈交开发需求或承接 SPEC 前是否已完成确定性校验与独立只读核对，未用“模板已创建”或“图校验通过”冒充行为验收？

### 完成判据
- **返回汇报结构**：列出新增或更新的需求/SPEC 文件路径、`demand_kind` 与 `requirement_level`、父需求与来源需求、查重结果、`status` + `disposition` + `satisfaction` 当前取值、未完成项承接去向，以及 `approved` / `implemented` / `verified` / `released` 四类事实的权威证据或 `unknown`。
