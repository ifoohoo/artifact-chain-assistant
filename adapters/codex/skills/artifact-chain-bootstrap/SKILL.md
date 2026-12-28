---
name: artifact-chain-bootstrap
description: 当目标项目需要首次建链、迁移修复制品链配置或做出项目级治理决策（如选择领域画像包、裁剪制品类型、编写 artifact-graph.config.yaml 合同、版本锁基线决策及完善 AGENTS.md/CLAUDE.md 工作流章节）时使用；安装 CLI、安装 Git 钩子和注入极简触发块等机械步骤由 artifact-chain-setup 负责。
---

# artifact-chain-bootstrap — 项目级制品链建链与配置引导

<!-- @scenario S-07 @feature ACA6 -->

## 一、适用场景与不做边界

- **适用场景**：引导目标项目完成首次制品链配置、历史配置迁移、版本升级后的定义维护，或配置损坏时的结构修复。
- **不做边界**：
  - 本技能属于按需启用的配置引导入口，不用于常规日常功能研发（日常刷锁与审计请用 `artifact-chain-maintainer`）。
  - 机械安装步骤（从 `compatibility.json` 安装 `artifact-graph` CLI、安装/更新 Git 钩子、向 `AGENTS.md` 注入极简触发块、建立 `CLAUDE.md` 薄指针）归属 `artifact-chain-setup`，本技能不重复执行机械安装逻辑。
  - 绝不把项目制品或版本锁搬入插件目录，绝不硬编码本机绝对 CLI 路径。
  - 绝不整文件覆盖已有的 `AGENTS.md`、`CLAUDE.md` 或 `artifact-graph.config.yaml`，只做经审查的最小补丁（Patch）。
  - 未经用户针对当前任务明确批准，绝不执行 `artifact-graph version-lock bootstrap --force`。
  - 无配置项目仍可直接用 `artifact-chain-requirements` 收集和查询需求，不要为了记下原始想法强迫用户先完成建链。
  - 当目标项目自身的协作规则比本技能更严格时，以项目自身约定为唯一权威来源。

## 二、核心对象与输入输出契约

- **输入对象**：
  - 项目根定位：`git rev-parse --show-toplevel` 或用户显式指定的目录。
  - 插件随包参考与模板：`../../INSTALL.md`、`../../EXTENDED-ARTIFACT-CATALOG.md`（或中文版 `../../EXTENDED-ARTIFACT-CATALOG.zh-CN.md`）、`templates/core/<type>/`、`templates/extended/<category>/<type>/`；首次为项目初始化业务术语表（`artifacts/glossary/glossary.md`）或盘点存量术语时，按 `references/glossary-localization-workflow.md`（内含 15 行建表骨架与零边配置示例）及 `references/ui-microcopy-glossary-zh-CN.md`（第一层通用 UI 词表，供查阅与巡检）执行国内惯用叫法调研后建表。
  - 目标项目既有资产：`AGENTS.md`、`CLAUDE.md`、`README.md`、`artifact-graph.config.yaml`、`artifact-profiles/project.yaml`、`artifacts/**`、`src/**`、`test/**` 及构建/包清单。
  - 公开清单来源：`artifact-graph/project-artifact-profiles`（`schema_version: "1.0"`）。读取清单仅作推荐参考，不自动启用任何类型；若子路径缺失或 `schema_version` 不为 `"1.0"`，仅暂停依赖清单的推荐路径，不回退到复制表，并保留项目已有自定义类型。
- **可插拔领域画像包（Domain Profile Packs）与项目形态**：
  结合项目真实业务形态与证据，在三类领域画像包及具体工程形态间按需裁剪：
  - **`skill-family`（技能族研发画像）**：面向智能体技能族、插件或规范工程（对应形态 `skill-plugin`），通常启用共同最小三项（`feature`、`scenario`、`design`）及类别标准（`agent_skill`、`skill_test_plan`），仅当本地存在钩子、提示包或浏览器端到端链路证据时按条件启用 `hook_policy` / `prompt_packet` / `e2e_test`；专业规范语义与符合性判断归属 Audit，本助手仅协助配置、模板与通用图检查接入，不复制规范、不自建第二套锁或图。
  - **`software-engineering`（软件工程研发画像）**：面向文档/规划仓、CLI/库（`cli-library`）、Web/API 服务（`web`）、企业级 JVM/Spring 服务及桌面/全栈应用（`desktop`）。从共同最小三项起步，仅在本地存在真实源码/配置证据时按需启用 `cli_contract`、`api_contract`、`data_contract`、`integration_contract`、`batch_job_contract`、`database_migration`、`security_review`、`performance_budget`、`deployment_manifest`、`runbook`、`ui_contract`、`ipc_contract` 等扩展类型。
  - **`portfolio-governance`（多仓高阶规划治理画像）**：面向父工作区、多仓统筹或发布治理仓，在共同最小基础上结合本地发布与分配证据启用 `decision`、`spec`、`release_policy`、`publish_skill`、`oss_compliance` 等，并可接入 `portfolio-allocations.json` / `upstream-bindings.json` 跨仓互锁。
- **输出契约**：
  - 经授权修改或生成的项目文件：`artifact-graph.config.yaml`、`artifact-profiles/project.yaml`、`artifacts/templates/**`、`artifacts/README.md`、`AGENTS.md` / `CLAUDE.md` 补丁、初始版本锁（如适用）。
  - 结构化交付报告（须遵循价值叙事五维：业务目的、项目价值、链路价值、风险变化、验证证据，并列出形态与画像选择理由、启用/暂缓类型与触发条件、改动文件、精确校验命令与结果、版本锁处置状态以及启用 Git 钩子前的剩余人工决定）。

### Config Guidance（配置基线与规则）

基于本地证据生成或补丁 `artifact-graph.config.yaml`，常见配置基线如下：

```yaml
types:
  requirement:
    paths: ["artifacts/requirements/**/*.md"]
    role: context
    aliases: [requirements]
    target: true
    extraFields:
      - { name: demand_kind, type: enum, enum: [business, it, mixed, unknown] }
      - { name: requirement_level, type: enum, enum: [source, development] }
      - { name: parent_requirement, type: string }
  spec:
    paths: ["artifacts/specs/**/*.md"]
    role: context
    aliases: [specs]
    target: true
  feature:
    paths: ["artifacts/prd/features/**/*.md"]
  scenario:
    paths: ["artifacts/scenarios/**/*.md"]
  decision:
    paths: ["artifacts/decisions/**/*.md"]
  design:
    paths: ["artifacts/design/**/*.md"]
  test:
    paths:
      - "src/**/*.{ts,tsx,js,jsx}"
      - "test/**/*.{ts,tsx,js,jsx}"
  e2e_test:
    paths: ["artifacts/tests/e2e/**/*.md"]
idPatterns:
  requirement: "^REQ-\\d+$"
  spec: "^SPEC-[A-Z0-9]+(?:-[A-Z0-9]+)*$"
  feature: "^[A-Z]{1,4}\\d+$"
  scenario: "^S-\\d+[a-z]?$"
  decision: "^D-[A-Z]+-\\d+$"
  design: "^[A-Za-z0-9._-]+$"
  test: "^.+\\.(ts|tsx|js|jsx)$"
statuses:
  - planned
  - active
  - done
  - deprecated
  - accepted
  - open
  - captured
  - proposed
  - approved
  - implemented
  - verified
  - released
statusViews:
  planned: planned
  open: planned
  done: history
  deprecated: history
  active: current
  accepted: current
relationSemantics:
  decomposes:
    label: "分解自"
    targetTypes: [requirement]
    fields: [parent_requirement]
  derives-from:
    label: "派生自"
    targetTypes: [requirement]
    fields: [derived_from]
allowedEdges: []
context:
  universal_baseline: false
```

- **`allowedEdges` 规则**：已有配置必须保留 `allowedEdges`；设为 `[]`、`null` 或 YAML 空值将沿用内置默认边表；非空列表则完全替换默认表作为严格的 `from/to/kind` 白名单（应依据项目类型、`relationSemantics` 与真实 frontmatter 推导，不得把默认表直接复制冒充项目分析，且 `forbiddenEdges` 始终优先）。
- **内置扫描停用与扩展类型追加**：`loadConfig` 会合并内置类型与项目覆盖，因此省略类型键不会删除内置扫描；若需停用某个未采用内置类型的默认扫描，须显式保留该类型键并配置 `paths: []` 后重新读取有效配置；从未配置过的新可选候选可保持省略。
- **需求关系方向**：子需求通过 `parent_requirement` 指向同级父需求（`decomposes`）；开发需求通过数组字段 `derived_from` 指向一条或多条来源需求（`derives-from`），切勿把 `derived_from` 误声明为标量 `extraFields`。
- **常见工程扩展类型参考**（仅当本地存在真实文件/目录证据时启用，切勿为“未来计划”提前开启）：

```yaml
  database_migration:
    paths: ["artifacts/migrations/**/*.md"]
  security_review:
    paths: ["artifacts/security/**/*.md"]
  performance_budget:
    paths: ["artifacts/performance/**/*.md"]
  migration_plan:
    paths: ["artifacts/migrations/plan/**/*.md"]
idPatterns:
  database_migration: "^MIG-\\d{8}-\\d+$"
  security_review: "^SEC-\\d+$"
  performance_budget: "^PERF-\\d+$"
  migration_plan: "^MPLAN-\\d+$"
```

### `AGENTS.md` 完整工作流章节补丁内容

若 `artifact-chain-setup` 已在 `AGENTS.md` 注入极简触发块，bootstrap 应通过经审查的补丁将其原地扩展为完整章节，避免重复段落：

- 声明项目使用 `artifact-chain-assistant` 与 `artifact-graph`，且制品源码与版本锁文件保存在项目本地。
- 统一调用 `artifact-graph ...`，严禁硬编码本机绝对 CLI 路径。
- 明确 `artifact-graph.config.yaml` 为制品链契约，并保持 `artifacts/traceability-version-lock.json` 纳入 Git 追踪与审阅。
- 实施前组装上下文命令：`artifact-graph context --root <project-root> --<type> <ID> --mode implementation`。
- 变更后刷新版本锁命令：`artifact-graph version-lock refresh --changed-only --staged --format markdown`。
- 完成门检查：`artifact-graph validate --root <project-root> --warning-only` 与 `artifact-graph version-lock audit --root <project-root> --strict-missing-lock`。
- 明确 `version-lock bootstrap --force` 须经用户明确批准。
- 要求交付报告遵循价值叙事五维清单（业务目的、项目价值、链路价值、风险变化、验证证据）。

## 三、分步工序与脚本/子智能体分工

### 阶段 1：前置盘点与形态/就绪度只读探测（确定性脚本 + 主控）

1. 确定项目根，阅读项目已有规则文件及 `../../INSTALL.md`、`../../EXTENDED-ARTIFACT-CATALOG.md`。
2. 从当前技能所在插件根定位 `<plugin-root>/scripts/doctor.mjs`，执行兼容性预检：

```bash
node <plugin-root>/scripts/doctor.mjs --root <project-root> --format json
```

   - 若报 `cli_not_found` 或 `version_mismatch`，先按 `artifact-chain-setup` 修复依赖后再继续；CLI 可用时再运行 `artifact-graph --help` 与 `artifact-graph doctor --root <project-root> --format json`。
3. 归类项目形态（`cli-library`、`web`、`desktop`、`skill-plugin`）与当前采用阶段（`initial` 初建、`legacy-backfill` 存量补档、`daily-iteration` 日常迭代），并运行统一度量脚本读取 `artifact-graph/project-artifact-profiles`（`schema_version: "1.0"`）计算真实就绪度：

```bash
node <plugin-root>/scripts/check-workflow-profile.mjs \
  --root <project-root> \
  --project-shape <cli-library|web|desktop|skill-plugin> \
  --adoption-stage <initial|legacy-backfill|daily-iteration> \
  --types <explicitly-selected-type,...> \
  --format json
```

   - `--types` 仅传入用户已明确选定但尚未写入配置的类型；形态本身只生成候选，不代表项目必须补齐缺失能力；项目原有配置或绑定中的自定义类型须原样保留。
   - **就绪度字段解译铁律**：
     - `profile_contract` 说明公开清单是否可读且为 `1.0`，它不是 `registration.ready` 的开关。
     - `candidate_types` 按 `applicability` 区分来源，仅在有效配置、已有 profile 或明确选择时 `enabled: true`；`missing_standard_types` 列出尚未采用的共同最小或技能族标准项（与 `gaps` 分开看）。
     - `registration.ready` 同时核对有效类型、ID 模式、路径声明与目录存在性。
     - `candidate_types[].template_available` 只表示插件候选 starter 是否存在；若显式配置了 `generate` 映射，`artifacts[].template.ready` 与 `path` 反映该映射中实际选中且全部可用的模板，缺失、空映射、部分可用或非法路径时 `ready` 为 `false`、`path` 为 `null`，绝**不回退插件 starter**；无映射时沿用既有捆绑模板观察，worker 缺失与模板可用分开判断。
     - `project_specific_method_ready` 仅在实际解析到 `project-worker` 时为 `true`，`bundled-skill`、`public-worker` 与 `project-worker` 分开报告。
     - **该 JSON 的 status 不是正文充分性**，不可拿配置就绪顶替业务正文与评审。

### 阶段 2A：首次采用（无配置项目路径）

无配置时先运行上述只读检查，保留真实缺项，做到**候选推荐、项目选择和有效扫描范围分别核对**，不把推荐清单直接当作已启用：

1. 从当前实际安装的 `artifact-graph` 包读取 `artifact-graph/project-artifact-profiles`，结合真实交付物、领域画像包与阶段决定采用或暂缓，保留自定义类型。
2. 无配置时运行 `artifact-graph init --root <project-root>` 生成起点，再按项目选择做局部补丁；已有配置只做最小补丁，不整文件覆盖。
3. 填入扫描路径、ID 模式、状态与关系并建目录；利用 `paths: []` 显式停用未采用内置路径（记住：**省略类型键不会删除**内置扫描）。
4. 只为新采用类型或选定后缺失的模板初始化本地模板：核心类型取自 `templates/core/<type>/`，扩展类型取自 `templates/extended/<category>/<type>/`（例如 `templates/extended/agent/agent_skill/` 与 `templates/extended/contracts/cli_contract/`）。复制到项目 `artifacts/templates/` 后绑定本地路径；**已有且有效的项目内路径不搬迁**，不整目录覆盖。
5. 在 `artifact-profiles/project.yaml` 绑定本地模板与清单（如 `feature` → `prd-feature`、`scenario` → `scenario-script`、`design` → `design-spec`）。未配专属 worker 时可沿用 `public-worker`，不虚构项目 worker；`requirement` 与 `spec` 保持自身专有入口职责。
   示例（仅展示 `feature` 接线）：

```yaml
schema_version: 1
project:
  id: sample-skill-family
  language: zh-CN
workflows:
  generate:
    prd-feature:
      templates:
        - artifacts/templates/feature/starter.md
  review:
    prd-feature:
      checklists:
        - artifacts/templates/feature/review-checklist.md
```

6. 在 `artifacts/README.md` 记录采用来源、领域画像、裁剪理由、暂缓项与重启条件，并向 `AGENTS.md` / `CLAUDE.md` 打上工作法补丁。
7. 运行 `artifact-graph validate --root <project-root> --warning-only`；若无历史锁且初始关系已核对，运行 `artifact-graph version-lock bootstrap`（禁止 `version-lock bootstrap --force`），最后运行 `artifact-graph version-lock audit --strict-missing-lock`。Git hook 安装交由 `artifact-chain-setup` 承接。

### 阶段 2B：已有定义维护与版本升级（存量项目路径）

当暴露表达缺口、项目主动采纳新规范、出现缺陷或需要对比选定上游版本时触发（插件升级不强制重做全套定义；`spec-author` 只判断是否衔接而不强迫重跑本流程）：

1. 读取本地现行文件与选定的新来源：若原采用版本可核验，做三方比对；若旧来源缺失，仅报告当前本地与新来源的可见差异，**不虚称三方合并**，也不宣称可自动恢复定制历史。
2. 逐项列明当前值、新建议、项目需要、拟改文件及处置（保留 / 选择性合入 / 暂缓 / 不适用），经授权后只做最小合并（例如：本地设计模板已有“恢复步骤”，选定新版本新增“兼容影响”且本次涉及兼容性时，合入“兼容影响”并保留“恢复步骤”；上游删除某节时保留项目仍在使用的内容）。
3. 涉及身份拆分、跨文件移动或重编号时，统一衔接 `artifact-chain-restructure`，不自建批量替换脚本。
4. 模板更新**不自动重写所有历史正文**，仅按本次需求识别受影响范围并重读核实；定义变更后运行 `artifact-graph version-lock refresh --all`，日常正文变更用 `--changed-only`，最后运行严格审计（禁止 `bootstrap --force`）。
5. 在 `artifacts/README.md` 更新采用记录与剩余缺口；若缺口已阻断当前必要表达，不得以暂缓为由强行输出 SPEC。

### 阶段 3：常见跨技能协作与分流

- **与 `artifact-chain-setup` 分工**：`setup` 负责只读体检、计划确认、CLI/hook 机械安装与极简触发块注入；`bootstrap` 负责需人工裁决的类型裁剪、领域画像选择、合同内容、建锁决策与完整工作流章节扩展（复用同一项目与精确写集已获授权，仅在目标或副作用扩大时再次确认）。
- **向 `artifact-chain-maintainer` 交接**：当配置、模板、`AGENTS.md`/`CLAUDE.md` 与首次版本锁经严格校验通过后，日常版本锁刷新、孤儿锁审查与钩子维护移交 `artifact-chain-maintainer`；仅当新增类型、形态演进、目录/ID 整体重构或配置损坏时才重新调用 `bootstrap`。
- **与 `artifact-chain-where-am-i` 协同**：`where-am-i` 发现缺失配置、严重脱节、形态演进或扩型诉求时转交本技能；接手后先运行 `artifact-graph doctor --root <root> --format json` 比对现状，再向用户明确说明属于首次初始化、迁移接入还是配置修复。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 是否已明确区分机械安装（交 `setup`）与项目级配置决策（由本技能在授权写集内处理）？
- 领域画像包（`skill-family` / `software-engineering` / `portfolio-governance`）与扩展类型是否全部基于本地真实文件证据启用，未把未来规划或参考清单自动启用？
- `allowedEdges`、`paths: []`、局部模板路径（不搬迁既有路径、不回退插件 starter）以及本地定制章节（如“恢复步骤”）是否均按规则正确保留或补丁？
- 交付前是否已在后台完成 **① 确定性校验（`check-workflow-profile.mjs`、`artifact-graph validate`、`version-lock audit --strict-missing-lock`）** 与 **② 独立核对配置和模板变更未破坏既有历史正文与工作法约定**？
- 报告是否按价值叙事五维完整呈现，且未在未经明确授权下运行 `version-lock bootstrap --force`？

### 完成判据
- **正常完成**：`artifact-graph.config.yaml`、`artifact-profiles/project.yaml`、本地模板与 `AGENTS.md`/`CLAUDE.md` 就位；`validate` 与 `version-lock audit --strict-missing-lock` 均通过，并输出清晰的五维价值叙事交付摘要与 `maintainer` 交接说明。
- **阻断与降级**：CLI/原生绑定故障、`project-artifact-profiles` 版本不兼容、缺少写集授权或选定外部规范不可读时，仅暂停依赖该前提的写入步骤并精确报告缺口。
