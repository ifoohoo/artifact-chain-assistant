---
id: {SKILL_TEST_PLAN_ID}
title: {技能测试方案标题}
status: draft
related_features: []
related_scenarios: []
related_skills: []
test_family: skill-family-test
---

# {SKILL_TEST_PLAN_ID}: {技能测试方案标题}

<!-- 本模板是插件 starter 指导，项目本地模板可完全覆盖 -->
<!-- 技能与技能族测试唯一绑定 skill-family-test，绝不误绑 Web 专用 e2e-test -->

## 1. 测试目标与绑定声明

- **测试技能族**：`skill-family-test`（`skill-family-test-plan` / `skill-family-test-run`）
- **覆盖目标技能**：`{skill_name}`
- **覆盖场景范围**：`{S-xxx}`
- **宿主运行范围**：保持宿主中立（AGY、DSH、Claude Code、Codex、Kimi Code 等）

## 2. 本轮边界与划分策略

| 维度 | 说明 |
|---|---|
| **本次执行（execute）** | {需现场实测的技能行为、确定性脚本与 CLI 断言} |
| **有效复用（reuse）** | {上下文与版本未变时可复用的既有测试结果} |
| **显式跳过（skip）** | {本轮不适用或明确延后的项目与理由} |
| **未覆盖项（uncovered）** | {尚缺环境或前置的残余风险项} |

## 3. 核心测试用例矩阵

| 用例 ID | 关联场景 | 测试步骤与输入 | 预期行为与可验证断言 |
|---|---|---|---|
| `STP-TC-001` | `{S-xxx}` | {输入参数、夹具根目录与指令触发词} | {期望输出、退出码、文件状态及禁止越界行为} |
| `STP-TC-002` | `{S-xxx}` | {异常或阻断边界输入} | {失败关闭诊断、不写脏文件、不伪造成功} |

## 4. 执行收据与验收回写

- **权威命令**：`{test_command}`
- **收据输出路径**：`artifacts/tests/sft-runs.json`（及/或项目指定的 `.runs/release-testing/results.json`）
- **通过判据**：`ok: true`、`overallStatus` 为 `all_required_passed` 或 `passed_with_explicit_skips`，且所有必选需求条目均附带真实磁盘字节 SHA-256 证据。
