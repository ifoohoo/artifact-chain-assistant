---
name: scenario-script
description: 为 artifact-graph 项目的场景剧本（scenario-script）制品提供编写、审阅与修复的统一调度入口，按用户意图路由到对应子流程并完成结构化验收闭环。
---

<!-- @feature ACA12 @scenario S-36 -->
<!-- @feature ACA27 @scenario S-152 -->

# scenario-script — 场景剧本制品统一入口

## 一、适用场景与不做边界

- **适用场景**：为结构化发现级场景剧本（`scenario-script`，先于并驱动 PRD 与功能特性）提供编写、独立审阅与问题修复的统一入口，确保从起草到终态的完整闭环。
- **不做边界**：
  - 本技能族只处理场景剧本制品，不处理 PRD 功能特性、设计文档或其他类型制品。
  - 所有项目专属配置（路径、字段、ID pattern、status、章节结构）从目标项目 `artifact-graph.config.yaml`、同类制品、项目模板和治理文档派生，不硬编码。
  - 上层规划器不得拆出独立的 `review`/`repair` 外部步骤；`repair` 必须消费 `review` 的 findings；修复后必须执行独立 `re-review` 确认终态。

## 二、核心对象与输入输出契约

- **细则参考**：检查与验证见 `references/inspect.md` 与 `references/validate.md`；去 AI 味、词汇可懂性与写作惯性见 `references/writing-style.md`；项目无模板时默认格式见 `references/compose.md` 与 `references/default-template.md`。
- **通用质量维度**：
  - **节点结构**：主场景 `## S-NN：<名>`（H2），变体 `### S-NNa：<名>`（H3），编号匹配 `^S-\d+[a-z]?$`（允许前导零），节点标题是图解析锚点（`^#{2,3}\s+(S-\d+[a-z]?)\s*[:：]`）。
  - **字段块完整性**：`**关联功能**` 与 `**关联决策**` 为机器锚点、必需；`**场景代码**` 为稳定交叉引用 slug、推荐；允许项目模板扩展字段。
  - **前提/动作/结果可验证性**：`### 前提条件`（可构造具体前置状态）、`### 触发动作`（编号动作步骤）、`### 预期结果`（可观察、可验证事实）。
  - **变体覆盖（含交互逆向支线）**：关键分支、边界与异常紧随主场景写成变体节点，复用主场景语境只写差异并声明字段块；交互类核心场景除正向条件、动作与结果外，必须配对**「误触辅助页原路退出、中途取消/反悔撤回不丢上下文」**逆向支线。
  - **追溯一致（暂缺不判 fail）**：允许发现级场景先于功能制品存在，`ORPHAN_SCENARIO` 为预期 warning 不阻断；关联功能存在时须只引用图中已有 ID 且功能制品 `scenarios` 双向回列；场景→决策边仅对 `D-XXX-数字` 生效，`ADR-\d{4}` 只作文档级追溯。
  - **语体、标题与路径**：结构化验收场景语体，场景标题与步骤严禁使用自造浓缩暗号或把多件事用顿号硬塞单句，正文严禁出现机器私有路径（使用项目相对路径或占位符）。
- **默认入口输出契约**：包含 `target_flow`（`author` \| `review` \| `repair`）、`reason`、`artifact_id`、`artifact_path`；各子流程遵循 `author/SKILL.md`、`review/SKILL.md`（含机读 verdict/findings）与 `repair/SKILL.md`（含 re-review 终态）。

## 三、分步工序与脚本/子智能体分工

1. **意图分流决策**：
   - **路由到 `author`**：要求“编写/起草/新建/创建”场景剧本，或提供业务目标需从零产出、项目尚无对应场景剧本。
   - **路由到 `review`**：要求“审阅/检查/审查/评估”已有场景剧本、提供路径/ID，或 `author` 完成后验收。
   - **路由到 `repair`**：`review` 产出 findings 需修复、用户明确要求修复或前轮给出 `repair_entry` 建议。
2. **制作分支的方法选择（仅 `author` 转交前）**：
   - 仅在 `author` 分支转交前，按 `<plugin-root>/skills/artifact-review/references/method-selection.md` 查询 `artifact / scenario-script / author`。将原业务目标、项目模板、关联制品与权限交付唯一 `verified` 作者。`scenario-script/author` 为默认入口，选择不同 Skill 时停止默认作者，不再运行公共或项目 worker。查询失败保留诊断并停止依赖制作。`review` / `repair` 分支沿原专业合同执行。
3. **子流程闭环与后台 AI 首轮双检**：
   - **`author` 流程**：`inspect → compose → validate → 后台双检（① 确定性校验 + ② 独立只读 SubAgent 首轮语义与质量维度自审，检出缺口后台返工最多 2 轮） → review`；若 `review` 产生 findings，进入 `repair → re-review`（外层最多 3 轮）直至终态（`pass`/`warning`/`BLOCKED`/`NEEDS_INPUT`）。
   - **`review` 流程**：`inspect → review`（由不同身份独立只读 `SubAgent` 执行）；非只读模式且有可修 findings 时进 `repair → re-review`；只读模式输出 `findings` 与 `repair_entry` 并标注受用户约束。
   - **`repair` 流程**：基于 findings 修复 → 确定性复验 → 独立只读 `SubAgent` `re-review` 确认终态。
   - **刷锁提示**：后续纯文字润色走轻量刷锁；若改动涉及触发动作、预期结果或关联功能/决策实质变更，提示同步下游功能与测试制品。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 是否已按意图路由到唯一子流程，且 `author` 分支已完成宿主中立的 Registry 方法选择？
- 呈交人工前是否已完成 **① 确定性校验（`check-workflow-profile.mjs`、`artifact-graph validate`）** 与 **② 独立只读 `SubAgent` 首轮语义/风格/追溯双检**？
- 交互类核心场景是否已配对“误触辅助页原路退出、中途取消/反悔撤回不丢上下文”逆向支线，且场景标题与步骤未出现自造浓缩暗号或把多件事用顿号硬塞单句？
- 发现级暂缺功能是否诚实按暂态处理，未编造不存在的关联 ID 或强行消灭 `ORPHAN_SCENARIO`？

### 完成判据
- **路由阶段**：输出 `target_flow`、`reason`、`artifact_id`、`artifact_path` 并移交目标子流程。
- **闭环阶段**：由目标子流程交付通过 `validate-review-result` 校验的终态结果与紧凑审签摘要。
