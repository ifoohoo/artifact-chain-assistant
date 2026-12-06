---
name: artifact-chain-help
description: 制品链能力说明入口。当用户询问 artifact-chain-assistant 插件能力或 artifact-graph 制品链/版本锁用法（如"这个项目的制品链怎么用"、"artifact-chain-assistant 有哪些能力"）时，展示 artifact-chain-assistant 的标准 Family API、bundled legacy 方法和安装后采用步骤。Registry 或专业 family 实现未安装时仍可用，诚实显示静态标准能力与尚不可执行的服务。
---

<!-- @feature ACA21 @scenario S-86 -->
<!-- @feature ACA23 @scenario S-91 -->
<!-- @feature ACA29 @scenario S-159 -->

# artifact-chain-help — 制品链能力与分工导览

## 一、适用场景与不做边界

- **适用场景**：轻量展示 `artifact-chain` 生态的标准能力目录（Standard Family API）、内置迁移样本（Bundled Legacy Methods）、安装后上手路径以及工具与技能分工。即使 Registry 或专业实现包尚未安装，本技能仍可执行并给出诚实说明。
- **不做边界**：
  - **纯只读安全渲染**：不做项目生命周期判断，不修改任何项目文件，也不以审计名义运行目标项目的测试、构建、validator、hook 或业务工作流。
  - **不读取第三方 `SKILL.md`**：不解析项目 `sources`/`bindings`，不自行计算 provider 状态。
  - **不猜测安装/启用/信任状态**：无权威 projection 时绝不输出 `NOT_INSTALLED` 或 `ENABLED`；Registry v2 verifier 尚未接入时，无论是否提供自声明 projection 文件，均固定显示 `NOT_AVAILABLE / REGISTRY_V2_REQUIRED`。
  - **区分就绪与通过**：配置可读、目录存在或 Registry 可用只说明运行前提具备，不代表图健康、技能族规范通过或发布就绪；规范来源缺失或不可读时，仅将对应专业判断标为 `unknown` 或待采用。

## 二、核心对象与输入输出契约

- **输入来源**：
  - 插件内置静态定义：`family-apis/catalog.json`（标准 Family API）、`families-src/*/implementation.yaml`（Bundled Legacy 样本）。
  - 可选运行脚本：`$PLUGIN_ROOT/scripts/family-help-render.mjs`。
- **渲染内容结构**：

### 1. Standard Family API

```
## Standard Family API

| Family | Major | Services | Summary |
|--------|-------|----------|---------|
| artifact.e2e-test-family | 1 | default, help, author, review, repair | E2E Test Skill Family |

### artifact.e2e-test-family@1

Standard skill family for authoring, reviewing, and repairing E2E test specification artifacts.

**Services:**
- `default` (required, workflow) — Default route entry
- `help` (required, operation) — Help and capability overview
- `author` (required, workflow) — Author E2E test specs from feature/scenario artifacts
- `review` (required, operation) — Review E2E test specifications
- `repair` (required, workflow) — Repair E2E test specs based on review findings

**Artifact Contracts:** artifact.e2e-test@1；feature/scenario 输入仍以版本化 protocol ref 表达
**Side-effect ceiling:** write-authorized-artifacts (author/repair), write-review-result (review)
**Mix-safe:** No (default whole-family atomic binding)
```

### 2. Bundled Legacy Methods

```
## Bundled Legacy Methods

These bundled families predate the standard Family API system.
They are recorded as migration samples and will be migrated to formal Family API conformance.

### prd-feature (bundled-stable)
- Status: targetApiStatus: pending (no published Family API)
- Services: default, author, review, repair
- Note: Does NOT claim Family API conformance

### scenario-script (bundled-stable)
- Status: targetApiStatus: pending (no published Family API)
- Services: default, author, review, repair
- Note: Does NOT claim Family API conformance
```

### 3. Installation Status

```
## Installation Status

Registry projection: NOT_AVAILABLE (REGISTRY_V2_REQUIRED)
(Dynamic state is unavailable until the authoritative Registry v2 verifier is integrated.)
```

## 三、分步工序与脚本/子智能体分工

1. **展示安装后采用路线（Getting Started）**：

```
## Getting Started

1. **Learn**: Review the Standard Family API above to understand available capabilities.
2. **Check**: Run `artifact-chain-setup` (read-only diagnosis by default) to verify the environment; it can also execute mechanical install steps — CLI install, Git hooks, the minimal `AGENTS.md` trigger block — after your explicit confirmation.
3. **Bootstrap**: Run `artifact-chain-bootstrap` for project-level configuration decisions (artifact type trimming, config contract, version-lock decisions) after the user authorizes the exact write scope. Reuse authorization already given for that scope; ask again only when the target or action expands.
4. **Align & Capture**: For cross-module complex demands, new product/skill-family kickoffs, or route alignment, run `demand-proof` first (works with zero repo config) to complete double-blind bidirectional proof, four-layer drafting, and falsification review before user sign-off; then run `artifact-chain-requirements` to save, query, merge, defer, reject, or carry requirements into an incremental SPEC. Capturing and querying work before project config or Registry exists.
5. **Author**: After requirements are selected, run `spec-author` to match upstream capabilities, fill related artifact gaps, enter existing review flows, and produce SPEC plus execution inputs only after the necessary bodies, relations, and applicable reviews are actually done. Personal skill directories are not the plugin entry.
6. **Orient**: Run `artifact-chain-where-am-i` to inventory current capabilities or locate a concrete task.
7. **Restructure**: Run `artifact-chain-restructure` to inspect and plan artifact splits, identity splits, cross-file moves, or renumbering. A complete manual mapping or deterministic move stays on the CLI path; semantic decisions require one independent read-only review. Once the authorization covers real writes and the review has passed, the same entry routes `restructure apply`, `recover`, and `prune-recovery` — apply needs the operator's `--confirm-cooperative-writers`, recover needs both maintenance confirmations, and file migration is reported separately from the precise lock closure.
8. **Adopt**: Follow artifact-chain-where-am-i recommendations to adopt specific families and services.
```

2. **明确从需求到交付的公开分工**：
   - **技能负责工作方法**：`demand-proof` 在立项或跨模块复杂诉求初期开展零仓库前置正向证明与双轨盲审对齐；`artifact-chain-requirements` 保存原始诉求、处置与 SPEC 承接；`spec-author` 在选定需求后，于必要正文、关系与适用评审完成前只输出缺口和补齐安排，完成后再编写 SPEC 与执行输入，并识别遗漏场景、删除与重命名风险；`artifact-chain-where-am-i` 盘点和定位；制作、审阅、修复技能根据可执行 profile 工作。
   - **artifact-graph CLI 负责确定性图操作**：用 `artifact-graph query --from <type>:<id>` 查询关系，用 `artifact-graph context --target <type>:<id> --mode implementation` 组装上下文，用 `artifact-graph validate --root <root> --warning-only` 检查图，用 `artifact-graph alignment-audit` / `alignment-lock` 核查与刷新“高阶拆分 ↔ 子仓详设 ↔ 公开代码与测试入口”的双向一致性。需要可复用的图专业证明时，用 `artifact-graph check-professional --root <root> --format json` 做只读扫描，再用 `artifact-graph read-proof --proof-root <root> --proof <relative> --format json` 解释本族证明；不要把 Review Result 或 `scan` 缓存当作该合同。
   - **制品重组技能只补语义判断**：`artifact-chain-restructure` 调用 `artifact-graph restructure inspect/plan` 生成候选；完整人工映射和纯确定性路径直接使用 CLI。授权覆盖且独立复审通过后，同一入口才路由 `restructure apply`、`recover`、`prune-recovery`：apply 需要操作者给出 `--confirm-cooperative-writers`，recover 需要两项维护确认，prune 的普通路径同样需要合作式声明。文件迁移与锁收尾分别报告；计划阶段结果不得报告为已经迁移。
   - **Node API 负责程序化组合**：从 `artifact-graph` 导入 `loadConfig`、`scanArtifacts` 与 `queryGraph`，读取项目配置后扫描，再按 `{ from: '<type>:<id>', schema }` 查询；调用方负责展示或消费结果。
   - **无头制品图快照与统一控制台委托**：运行 `node "$PLUGIN_ROOT/scripts/artifact-workbench.mjs" snapshot --root <repo-dir> [--scan-roots <dir1,dir2>] [--repo <id>] --json` 可只读导出包含 `artifact-graph.config.yaml` 仓库的标准化制品节点、有向追溯边、`traceability-version-lock.json` 新鲜度与审阅状态快照；运行 `serve` 或 `open --root <repo-dir> [--port 57630]` 时，脚本不再自建网页服务器，而是自动探测并委托独立可视化项目 `skill-family-studio`（转发 `--root`、`--port` 与 `--tab graph` 启动单端口统一控制台），若本机尚未安装则返回中文安装指引与状态码 `STUDIO_NOT_INSTALLED`（退出码 `2`）。
   - **测试、审计与发布各自归位**：测试与 E2E 负责行为验证；环境体检交 `artifact-chain-setup` 与 `artifact-graph doctor`；图健康用 `artifact-audit health`；目标项目的发布工具负责发布。批准、实现、验证、发布四类事实分别给证据，缺证据时显示 `unknown`。

## Registry 不可用时的诚实降级

Registry、effective index 或 method binding 缺失时，本技能仍可执行，并按以下规则降级：

- 静态能力照常渲染：Standard Family API Catalog 与 Bundled Legacy Methods 来自插件自带文件，不依赖 Registry。
- Installation Status 显示 `NOT_AVAILABLE (REGISTRY_V2_REQUIRED)`，不把任何服务报告为已安装、已启用或已验证。
- 明确列出当前尚不可执行的标准服务及原因：contract-backed 专业服务解析、动态 projection 状态均需要 Registry v2 verifier，缺失时只说明不可执行，不猜测状态。
- 不因部分服务缺失而拒绝整个入口；不虚报、不伪造 binding。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 是否全程保持只读，未读取第三方 `SKILL.md` 或猜测未校验的 `INSTALLED` / `ENABLED` 状态？
- 是否诚实呈现了 `NOT_AVAILABLE (REGISTRY_V2_REQUIRED)` 与尚不可执行的标准服务？
- 采用步骤顺序是否保持 `artifact-chain-setup` 在 `artifact-chain-bootstrap` 之前，且保留了授权边界？

### 完成判据
- **正常完成**：完整输出 Standard Family API、Bundled Legacy Methods、Installation Status、采用步骤与工具分工。
- **故障诊断**：若 `family-apis/catalog.json` 缺失或损坏检查插件安装目录；若 bundled 方法不显示检查 `families-src/*/implementation.yaml`；若状态为 `NOT_AVAILABLE / REGISTRY_V2_REQUIRED`，等待或安装权威 Registry v2 verifier，不信任手写状态文件。
