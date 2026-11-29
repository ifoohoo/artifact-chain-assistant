---
name: artifact-chain-setup
description: 制品链环境诊断与安装入口。当用户询问 artifact-chain/artifact-graph 制品链环境是否就绪（如"我的制品链环境准备好了吗"、"帮我检查 artifact-chain 环境"）或要求安装制品链机械组件时，先只读检查插件闭包完整性、Node/CLI 可用性、doctor 诊断、项目 config、版本锁、registry 可用性以及表达服务配置，输出逐项 PASS/WARN/FAIL 状态报告与机械安装计划；经用户明确确认后执行机械安装步骤（安装 artifact-graph CLI、安装/更新 Git hooks、注入 AGENTS.md 极简触发块、建立 CLAUDE.md 薄指针）并复验。Registry 缺失时降级可用，诚实列出尚不可执行的标准服务。表达配置缺项只影响表达路径。
---

# artifact-chain-setup — 制品链环境诊断与机械安装

<!-- @scenario S-87 @feature ACA21 @decision D-ACA-31 -->

## 一、适用场景与不做边界

- **适用场景**：按“只读诊断 → 输出计划 → 询问用户 → 授权执行 → 复验”五段式工作，检查目标项目是否具备运行 `artifact-chain-assistant` 的环境前提，输出逐项 `PASS`/`WARN`/`FAIL` 报告与机械安装计划，并在获得用户明确确认后完成机械安装与复验。
- **不做边界**：
  - **默认只读**：诊断阶段不写配置、不装 hook、不建锁/刷锁、不修改任何文件。
  - **不复制 bootstrap 逻辑**：制品类型裁剪、`artifact-graph.config.yaml` 合同内容、版本锁 bootstrap 决策、完整工作法章节等需人工判断的事项，一律路由 `artifact-chain-bootstrap` 并说明原因。
  - **不执行版本锁操作**：本技能绝不建锁或刷锁。
  - **不猜测状态**：只报告可直接验证的事实，不推断项目生命周期或技能启用状态；图关系与覆盖健康交由 `artifact-audit`。
  - **区分采用状态与版本建议**：兼容版本说明“保持当前版本”，兼容新版说明“可选升级”，缺失或不兼容才说明“必须调整”；不得把可选升级写成安装前提，配置就绪也不等于图健康、规范通过或发布就绪。

## 二、核心对象与输入输出契约

- **权威检查脚本**：本检查序列的唯一产品实现是插件根下的 `$PLUGIN_ROOT/scripts/setup-checks.mjs`（只读诊断器，不承担任何写入）。先按已安装 adapter 的 `INSTALL.md` 宿主发现流程解析并导出 `PLUGIN_ROOT`，禁止在测试或宿主侧重复实现第二份 setup 检查逻辑：

```bash
node "$PLUGIN_ROOT/scripts/setup-checks.mjs" --install-root "$PLUGIN_ROOT" --project-root <项目根> --format json
```

- **八项只读检查对象**：
  1. **插件闭包完整性**：检查插件根 `skills/`、`family-apis/`、插件根 `scripts` 子目录、`compatibility.json`、`agent-methods/catalog.yaml` 是否存在且完整。
  2. **Node.js 可用性**：运行 `node --version`。
  3. **artifact-graph CLI 可用性**：运行 `artifact-graph --help`；不可用时从 `compatibility.json` 读取 `artifactGraph.installSpec`，将其写入安装计划第 1 步候选，严禁手写或猜测版本。
  4. **Doctor 诊断**：运行 `artifact-graph doctor --format json`，分开裁决 **结构化 `nativeBinding`（`ok` / `cause` / `failedStage` / `suggestion`）** 与 **进程退出码**：
     - CLI 不可用 → `SKIP`。
     - `nativeBinding.ok === false` → 按 `cause` 给出独立 `FAIL`（`MISSING`、`ABI_MISMATCH`、`BUILD_DISABLED`、`LOAD_ERROR`），附 `suggestion`；即使退出码为 `0` 也按合同违例判独立 `FAIL`。
     - `nativeBinding.ok === true` → 退出 `0` 且无警告为 `PASS`；否则为 `WARN`。缺字段或非 JSON 为 `WARN`。
  5. **项目 config 存在性**：检查 `artifact-graph.config.yaml`；不存在报 `WARN` 并提示路由 `artifact-chain-bootstrap`。
  6. **版本锁存在性**：检查 `artifacts/traceability-version-lock.json`；不存在报 `WARN` 并提示路由 `artifact-chain-bootstrap`。
  7. **Registry CLI 可用性**：检查 `agent-method-registry` CLI；不可用报 `WARN`（contract-backed 服务解析将返回 `NEEDS_INPUT`）。
  8. **表达服务配置**：检查 `SKILL_FAMILY_DOCS_ENDPOINT`、`SKILL_FAMILY_DOCS_MODEL`、`SKILL_FAMILY_DOCS_CREDENTIAL_ENV`（匹配 `^[A-Za-z_][A-Za-z0-9_]*$` 且对应环境变量非空），不联网、不读文稿、不调模型、不打印密钥值。缺项报 `WARN`（“缺项 …；仅影响表达路径，图查询仍可用”），凭据变量名非法报 `FAIL`。公共写作流程与配置参考已随 `spec-author` 采用 Docs 0.6.7 发布字节；参考中的示例命令不是新增检查入口，不从 `LLM_*` 自动补齐，配置存在也不等于服务可用。

- **输出报告契约**：

```
## 环境检查报告

| # | 检查项 | 状态 | 详情 |
|---|--------|------|------|
| 1 | 插件闭包完整性 | PASS | 全部路径存在 |
| 2 | Node.js | PASS | v20.11.0 |
| 3 | artifact-graph CLI | PASS | 可用 |
| 4 | Doctor 诊断 | PASS | 诊断通过 |
| 5 | 项目 config | WARN | 不存在 |
| 6 | 版本锁 | WARN | 不存在 |
| 7 | Registry CLI | WARN | 不可用 |
| 8 | 表达服务配置 | WARN | 缺项；仅影响表达路径 |

## 推荐下一步

- 项目 config 和版本锁尚未建立。config 合同内容与建锁决策属项目级判断，运行 `artifact-chain-bootstrap`（需用户授权）来初始化项目。
- Registry CLI 不可用。contract-backed 服务解析将返回 NEEDS_INPUT；可选安装 `agent-method-registry`。

## 机械安装计划（待用户确认）

| # | 步骤 | 命令/patch | 目标 |
|---|------|-----------|------|
| 1 | 安装 artifact-graph CLI | `pnpm add -D <compatibility.json 的 artifactGraph.installSpec>` | 目标项目 package.json |
| 2 | 安装 Git hooks | `artifact-graph hooks install-git --hook all` | Git 解析的 hooks 目录 |
| 3 | 注入 Artifact Chain 触发块 | 幂等 patch（已存在则跳过，过时则报差异） | 目标项目 `AGENTS.md` |
| 4 | 建立薄指针 | 幂等 patch（已存在则跳过，过时则报差异） | 目标项目 `CLAUDE.md` |

> 确认后我将按序执行并在完成后复验；任一失败即停止并报告。

## 状态摘要

- **可直接使用的能力**：artifact-chain-help（只读能力查询）、artifact-chain-where-am-i（只读项目分诊）、artifact-chain-requirements（无配置也能收集或查询需求）
- **需要初始化后使用的能力**：bootstrap、maintainer、family/service（需要项目 config）
```

## 三、分步工序与脚本/子智能体分工

1. **只读环境诊断（确定性脚本）**：
   - 解析 `PLUGIN_ROOT` 并执行 `$PLUGIN_ROOT/scripts/setup-checks.mjs`，整理八项状态表。
   - 若 Registry 缺失，在状态摘要中追加诚实降级区块（不虚报、不因部分服务缺失而拒绝整个入口）：

```
## 尚不可执行的标准服务（Registry 缺失）

| 服务 | 原因 |
|------|------|
| contract-backed 专业服务解析 | 需要 agent-method-registry 提供权威 binding |
| 动态 projection 状态渲染 | 需要 Registry v2 verifier，当前只能显示 NOT_AVAILABLE |

可选修复：安装 `agent-method-registry` 后重跑 artifact-chain-setup。修复前上述服务保持不可执行，
不得报告为可用。
```

2. **展示机械安装计划与确认授权（主控交互）**：
   - 仅把无项目级判断含量的四项机械操作列入计划（当前任务已明确授权完全相同的目标和动作时直接沿用；否则等待明确确认，禁止无感自主安装与覆盖安装）：
     1. **安装 artifact-graph CLI**：`pnpm add -D <compatibility.json 的 artifactGraph.installSpec>`。
     2. **安装/更新 Git hooks**：`artifact-graph hooks install-git --hook all`（幂等事务式 patch；非 shell 或符号链接拒绝时如实交用户裁决）。
     3. **注入 `AGENTS.md` 极简触发块**：块已存在且一致则跳过，内容过时报差异交用户裁决、**不擅自覆盖**：

        ```markdown
        ## Artifact Chain
        本项目使用 artifact-graph + artifact-chain-assistant 管理制品链。
        涉及需求、设计、决策、评审、测试等制品工作时，先调用 artifact-chain-quickstart 获取路由；
        不确定项目当前状态时用 artifact-chain-where-am-i；能力详情见 artifact-chain-help。
        ```

     4. **建立 `CLAUDE.md` 薄指针**：确保 `CLAUDE.md` 指向 `AGENTS.md`；已存在则幂等跳过或报差异，不覆盖既有内容。
3. **授权执行与幂等保护（主控执行，失败关闭）**：
   - 获得明确确认后按序执行；已有正确内容输出 `SKIP`；任一步骤失败立即停止后续写入并报告已完成项与失败原因。
4. **重新运行只读诊断复验（确定性脚本）**：
   - 所有已确认步骤完成后，重新执行 `setup-checks.mjs` 并对比前后状态。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 诊断阶段是否完全只读，且唯一通过 `$PLUGIN_ROOT/scripts/setup-checks.mjs` 完成八项检查？
- CLI 安装版本是否严格从 `compatibility.json` 的 `artifactGraph.installSpec` 读取而未硬编码？
- 写入前是否展示了完整计划与目标文件并取得了明确确认，且对过时块做到了“不擅自覆盖”？
- 是否在写入后重跑了只读诊断完成前后对比复验，并把项目级配置决策清晰路由给了 `artifact-chain-bootstrap`？

### 完成判据
- **只读体检模式**：输出八项 `PASS`/`WARN`/`FAIL`/`SKIP` 状态表、诚实降级说明（如有）及待确认机械安装计划。
- **授权安装模式**：四项机械步骤幂等执行完毕（或失败处安全停住）并附有复验前后的对比结果。
