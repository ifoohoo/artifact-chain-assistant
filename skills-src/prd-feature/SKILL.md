---
name: prd-feature
description: 为 artifact-graph 项目的 PRD 功能特性制品提供编写、审阅与修复的统一调度入口，按用户意图路由到对应子流程并执行后台自检与闭环收敛。
---

<!-- @feature ACA12 @scenario S-36 -->
<!-- @feature ACA27 @scenario S-152 -->

# prd-feature — PRD 功能特性制品统一入口

## 一、适用场景与不做边界

- **适用场景**：为 `artifact-graph` 项目的 PRD 功能特性（`prd-feature`）制品提供起草、独立审阅与问题修复的统一分流入口，确保每个子流程跑通至终态。
- **不做边界**：
  - 本技能族只处理 PRD 功能特性制品，不处理场景剧本（`scenario-script`）、详细设计、契约或其他类型制品。
  - 上层规划器不得把 `author` 内部的 `review` / `repair` 拆成外部独立步骤；进入子流程后须自行闭环。
  - 严禁未经 `review` 发现凭空修改（`repair` 必须消费有效 `Review Result`），也严禁跳过修复后的独立 `re-review` 终态确认。
  - 插件不覆盖目标项目既定规范，字段、ID、状态与章节结构必须从项目配置、模板与同类制品派生。

## 二、核心对象与输入输出契约

- **细则参考**：编写、检查与验收细则分别见 `references/compose.md`、`references/inspect.md`、`references/validate.md`。
- **制品规范来源**：优先读取目标项目的 `artifact-graph.config.yaml`、项目模板、`artifacts/README.md`、`AGENTS.md` / `CLAUDE.md` 与已有同类制品；仅在项目未明示规则时补充通用 PRD 质量维度（业务目标清晰、验收标准可验证、关键约束可追溯）。
- **默认入口路由输出契约**：

| 字段 | 说明 |
|------|------|
| `target_flow` | `author` \| `review` \| `repair` |
| `reason` | 一句话说明路由依据 |
| `artifact_id` | 目标制品 ID（若已知） |
| `artifact_path` | 目标制品路径（若已知） |

- **子流程契约**：分别遵循 `author/SKILL.md`、`review/SKILL.md`（含机读 `verdict`/`findings`）与 `repair/SKILL.md`（含 `re-review` 终态）。

## 三、分步工序与脚本/子智能体分工

1. **意图分流决策**：
   - **路由到 `author`**：要求“编写/起草/新建/创建”PRD 功能特性，或提供业务目标从零产出、项目尚无对应 PRD 制品。
   - **路由到 `review`**：要求“审阅/检查/审查/评估”已有 PRD 制品、提供现有文件路径/ID，或 `author` 产出后验收。
   - **路由到 `repair`**：`review` 产出 `findings` 需修复、用户明确要求修复某 PRD 制品，或前一轮给出 `repair_entry` 建议。
2. **制作分支的方法选择（仅 `author` 转交前）**：
   - 仅在 `author` 分支转交前，按 `<plugin-root>/skills/artifact-review/references/method-selection.md` 查询 `artifact / prd-feature / author`。将原业务目标、项目模板、关联制品与权限交付唯一 `verified` 作者。`prd-feature/author` 为默认入口，选择不同 Skill 时停止默认作者，不再运行公共或项目 worker。查询失败保留诊断并停止依赖制作。`review` / `repair` 分支沿原专业合同执行。
3. **子流程闭环与后台 AI 首轮双检**：
   - **`author` 流程**：`inspect → compose → validate → 后台双检（确定性校验 + 独立只读 SubAgent 首轮语义自审，检出缺口后台自动返工最多 2 轮） → review`。若 `review` 产生 `findings`，进入 `repair → re-review` 循环（外层最多 3 轮）直至终态 `verdict`（`pass`/`warning`/`BLOCKED`/`NEEDS_INPUT`）。
   - **`review` 流程**：`inspect → review`（由不同身份独立只读 `SubAgent` 完成）。存在可修 `findings` 且非只读模式时进入 `repair → re-review`；只读审阅或禁止修改时输出 `findings` 与 `repair_entry` 并标注受用户约束。
   - **`repair` 流程**：基于 `review` 的 `findings` 修复 → 确定性复验 → 独立只读 `SubAgent` `re-review` 确认终态。
   - **变更后刷锁提示**：若后续仅为纯文字润色走轻量刷锁（`version-lock refresh --changed-only`）；若涉及业务规则、验收口径或契约实质变更，明确提示下游场景/设计/测试关联制品增量同步。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 是否已按意图准确路由到单一子流程，且 `author` 分支已完成宿主中立的 Registry 方法选择？
- 呈现给人类审签前，是否已确保子流程完成 **① 确定性校验（`check-workflow-profile.mjs` 与 `artifact-graph validate`）** 与 **② 独立只读 `SubAgent` 首轮双检闭环**？
- 是否严守“作者不自审、修复不自验、未获终态 `re-review` 不宣布完成”的职责边界？

### 完成判据
- **路由阶段**：输出包含 `target_flow`、`reason`、`artifact_id`、`artifact_path` 的明确路由结论并移交子流程。
- **闭环阶段**：由目标子流程交付通过 `validate-review-result` 校验的终态结果与紧凑审签摘要。
