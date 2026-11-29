---
name: artifact-chain-where-am-i
description: 面向 artifact-graph 项目的搜索优先分诊入口。用于只读盘点项目已有能力与证据缺口、判断诉求属于新功能/缺文档/缺陷修复/续接任务，并定位关联的需求、规格、设计、契约与测试。盘点与定位全程只读，不因缺少图配置、方法注册表或审阅执行器而提前中断。
---

<!-- @feature ACA12 @scenario S-39 -->

# artifact-chain-where-am-i — 只读项目盘点与任务分诊

<!-- @scenario S-01 @feature ACA1 -->
<!-- @feature ACA24 @scenario S-101 @scenario S-102 -->
<!-- @feature ACA29 @scenario S-159 @scenario S-160 @scenario S-161 -->

## 一、适用场景与不做边界

- **适用场景**：基于项目真实文件与图证据回答“当前有什么、缺哪一环、下一步从哪里接手”，完成诉求定性（只读盘点，或定位新功能 / 已实现但缺文档 / 缺陷修复 / 续接已有任务）并推荐唯一的最小后续入口。
- **不做边界**：
  - **全程只读**：只检索、盘点与分诊路由，不修改任何项目文件，不执行 `version-lock refresh`、`init`、`scan` 或安装命令。
  - **绝不因方法工具缺失提前中断盘点**：即使 Method Registry、有效索引、`project-facts` 信封或审阅执行器缺失，也须先完成业务语义分诊，仅把相关缺口记入“方法执行缺口”，不得在盘点前返回 `NEEDS_INPUT`。
  - **不虚构交付事实或完成率**：图边、追溯注释、测试文件存在、锁文件新鲜或发布清单仅算声明证据，不能自动升格为批准/实现/验证/发布事实；无明确基线分母时不虚构完成率百分比。
  - **不自行解析提供方路径或读取第三方 `SKILL.md`**：不越权重新推导 Registry 服务的可执行性。

## 二、核心对象与输入输出契约

- **输入与发现对象**：
  - 项目根及权威上下文：`AGENTS.md`、`CLAUDE.md`、`README.md`、`artifact-graph.config.yaml`、制品目录说明、执行计划及可选 `.artifact-inbox/ideas.jsonl`。
  - 无配置回退检索目录：`artifacts`、`docs`、`design-sources`、`src`、`packages`、`test`、`tests`、`apps`（并将“尚未建立制品链配置”记为缺口）。
- **四类独立交付事实**（均须写明来源、适用版本与结论；无权威证据填 `unknown`）：
  1. **批准（approved）**：用户或项目权威批准记录。
  2. **实现（implemented）**：真实代码交付或已核收变更记录。
  3. **验证（verified）**：测试实际运行输出或独立验收收据。
  4. **发布（released）**：发布工具结果与精确版本号。
- **输出结构契约**：
  - **盘点模式**固定输出四栏结论：**已有能力**、**证据缺口**、**未知项**、**下一步**（附四类交付事实）。
  - **任务定位模式**输出：原始诉求复述、路径分类、命中文件与图证据、四类交付事实（命中需求时附 `disposition`、`satisfaction`、`demand_kind`、`requirement_level`、父需求与来源需求）、建议加载上下文、方法执行缺口与目标入口技能。

## 三、分步工序与脚本/子智能体分工

### 分支 0：先判断诉求形态（主控）

- **只问现状或下一步（无具体变更）** → 进入**盘点模式**。
- **提出具体新需求、缺陷、补档或续接请求** → 进入**任务定位模式**。
- **同时要求把新点子记下来** → 先完成只读盘点与查重检索；未选定仓库可提示 `artifact-graph inbox add`，已确定仓库则路由 `artifact-chain-requirements` 落盘（无需图配置）。

### 1. 项目发现与只读取证（只读文件检索 + `artifact-graph` 只读 CLI）

1. 通过用户指定目录或 `git rev-parse --show-toplevel` 定位项目根，依次读取现存规则文件、配置与执行计划；先查看 `artifact-graph --help`，仅调用当前已安装 CLI 支持的只读子命令（环境体检归 `artifact-chain-setup` / `artifact-graph doctor`；图健康审计归 `artifact-audit` / `artifact-graph validate`）。
2. **盘点模式**：梳理已有制品、源码入口、`open` SPEC 与需求池条目（用 `requirement-state-check.mjs --summary` 或读取提取状态与分层字段，缺可选字段记 `unknown`），运行只读图命令（如 `query`、`context`、`impact`、`coverage`），区分“证据缺口”与“未知项”，给出唯一最小下一步。
3. **任务定位模式**：复述用户诉求并提取关键词/ID/报错，检索需求池、`open` SPEC、当前制品、源码与测试，归入四类路径之一：
   - **新功能** → 保存/复用需求条目并进入 SPEC 准备。
   - **已实现但缺文档** → 仅补齐直接关联的制品与追溯边。
   - **缺陷修复** → 引用既有基线修复并补回归验证（小修复不强求整仓补档）。
   - **续接已有任务** → 从 `open` SPEC、需求 `carried_into` 或在途执行计划接续，避免重复立项。
   - 检索需求关系时严格区分 `parent_requirement`（`decomposes`）与 `derived_from`（`derives-from`），不得当作重复合并；证据不足以区分路径时输出 `unknown` 并只追问一个关键问题。
4. 命中已配置类型 ID 后提取只读图上下文与双向对齐事实（若 `context`/`packet` 提示 `missing` 如实记入缺口）：

```bash
artifact-graph query --from <type>:<id>
artifact-graph context --target <type>:<id> --mode implementation
artifact-graph coverage --format json
artifact-graph impact --worktree
artifact-graph alignment-audit --json
```

   其中 `alignment-audit --json` 只读核对单仓公开入口认领（`implementationSurface`）、高阶拆分与子项目回指漂移，并读取机器派生的 `computedSatisfaction`。

### 2. Method Registry 按需检查规则（仅在需要调用专业服务时触发）

唯有当分诊结论已明确指向某项专业制作、审阅或修复服务时，才检查 `<project>/.agent-method-registry/effective-index.json`、Registry CLI、项目绑定与 worker；若缺失，保留已得出的盘点/定位结论，仅将该服务标为“已发现但尚不可执行”（仅当用户要求立即执行且缺口无法补齐时返回 `NEEDS_INPUT`）：

- **严格区分 v1 overlay 与 v2 binding**：Registry v1 通过 catalog 与可选 `agent-methods/project.yaml`（`overrides[ref]`、`entries`、`disabled`）构建有效索引，不可混同于 v2 的 `BindingData`。Registry v2 由调用方将 `familyApi`、`implementations`、`inventory` 与 `bindings` 传入 `buildEffectiveIndex(...)`，再配合本技能构造的 `methodQueryCandidate` 调用 `queryEffectiveIndex({ index, methodQueryCandidate, purpose: 'recommendation' })`，仅依据返回的服务身份（`serviceId`、`apiId`、`apiMajor`、`apiRevisionDigest`）与原生状态字段（`executable`、`installation`、`enablement`、`compatibility`、`trust`、`resolution`、`selectionSource`）给出建议，不把实现细节反向写回图配置或制品正文。

### Method Query Candidate 输出

通过 `<plugin-root>/scripts/method-query.mjs` 依次运行 `build-envelope`、`validate-envelope`、`build-candidate`。生成的 Candidate 包含 5 个顶层键：`mode`、`intent`、`kind`、`projectFactsEvidence`、`authorization`（禁止手算摘要或把缺失事实伪造为 `fresh`），再调用公开入口：

```bash
agent-method-registry query \
  --index <project>/.agent-method-registry/effective-index.json \
  --candidate <candidate-json-path>
```

该查询仅作推荐（`recommendation`），不代表执行授权；进程内能力 `preparedQueryHandle` 仅由 prepare 模式在同一进程内签发，本技能不得输出或序列化、缓存或声称持有它（`queryDigest` 等完整查询字段同样只由 Registry 生成）。返回 0 项报缺失；返回多项报歧义并要求项目显式绑定，不能取第一项；返回 1 项且 `executable: true`（须具备 `resolution: EXPLICIT_BINDING` 与 `selectionSource: project-binding`）时方标为可执行，若为 `false` 则按返回字段解释缺口而不得重新推导可执行性。不得自行解析提供方路径或读取第三方 `SKILL.md`；写入型候选必须附带明确授权状态。

### 3. 默认测试交接与下游路由

<!-- @feature ACA27 @scenario S-151 -->

- **默认测试交接**：只读盘点与分诊阶段仅在“下一步”提示默认测试规划入口与缺口；用户确认继续并授权进入制作阶段后，按 `<plugin-root>/skills/spec-author/references/default-testing.md` 交接测试计划（已有计划时仅增量更新受影响部分）。
- **下游路由表**：
  - 需求收集、双维更新与合并/延期/放弃 → `artifact-chain-requirements`（纯收集与查询不依赖 Graph/Registry）；若已授权撰写专业需求正文或正式规格，转交前先按 `<plugin-root>/skills/artifact-review/references/method-selection.md` 查询 `artifact / requirement / author` 或 `artifact / spec / author` 并交接给唯一 `verified` 作者，解析失败时保留只读分诊结论与缺口诊断。
  - 首次建链、形态演进或扩型 → `artifact-chain-bootstrap`。
  - 日常刷锁、严格审计与 Git Hook → `artifact-chain-maintainer`。
  - 物理拆分、身份拆分、跨文件移动或重编号 → `artifact-chain-restructure`。
  - 已绑定且可执行的专业制作/审阅/修复 → 对应 `family/service`。
  - 纯环境体检 / 纯图健康扫描 → `artifact-chain-setup` / `artifact-audit`。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 是否全程保持只读，未运行 `scan`/`init`/`version-lock refresh` 等写入操作，也未因缺少配置或 Registry 而中断盘点？
- 四类交付事实（`approved`/`implemented`/`verified`/`released`）是否严格区分了声明证据与权威运行/批准记录，缺证处均标 `unknown`？
- 若触发了 Method Query，是否严守 5 键 Candidate、不序列化 `preparedQueryHandle`、且未在 `executable: false` 时强行路由执行？

### 完成判据
- **正常完成**：输出完整的盘点四栏或任务定位报告，给出唯一、最小的下一步动作与准确目标入口技能。

## Codex 行为

在 Codex 中，优先在当前线程完成搜索和 intake 结果。用户要求继续且路线清晰时，再调用推荐的后续技能，或基于已加载的 artifact-graph context 继续执行。
