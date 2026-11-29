---
name: artifact-chain-maintainer
description: 维护 artifact-graph 项目的制品链版本锁、环境诊断与 Git Hook 装卸流程。用于代码或制品变更后审计 traceability-version-lock 新鲜度、执行 changed-only 增量刷新，以及安装或幂等卸载受管 Git Hook。
---

# artifact-chain-maintainer — 日常维护、版本锁与 Git Hook 管理

<!-- @scenario S-02 @feature ACA2 -->
<!-- @scenario S-03 @feature ACA2 -->
<!-- @scenario S-04 @feature ACA4 -->
<!-- @scenario S-06 @feature ACA3 -->

## 一、适用场景与不做边界

- **适用场景**：在日常开发修改制品、代码追溯注释、测试追溯注释或验证文件后，刷新并审计 `artifacts/traceability-version-lock.json`、执行跨仓/单仓双向对齐检查（`alignment-audit` / `alignment-lock`）、管理受管 Git Hook，以及承接插件升级后的锁刷新和 `artifact-chain-restructure` 应用完成后的精确锁收尾。
- **不做边界**：
  - 不负责修改 `artifact-graph.config.yaml` 类型定义、扩充制品类型、重分类项目形态、首次建立版本锁或补丁 `AGENTS.md`/`CLAUDE.md`（以上路由至 `artifact-chain-bootstrap`）。
  - 不负责制品拆分、身份拆分、跨文件移动或重编号（路由至 `artifact-chain-restructure`）。
  - **严禁**自动运行 `artifact-graph version-lock bootstrap --force`（仅在用户明确授权接受新基线时方可使用）。
  - 不把项目本地的 `artifacts/**`、`artifact-graph.config.yaml` 或锁文件放入插件目录。

## 二、核心对象与输入输出契约

- **输入与维护对象**：
  - 项目配置与锁文件：`artifact-graph.config.yaml`、`artifacts/traceability-version-lock.json`。
  - 双向对齐清单：单仓 `implementationSurface`、高阶规划 `artifacts/portfolio-allocations.json` 与子项目 `artifacts/upstream-bindings.json`。
  - 插件兼容诊断入口：`<plugin-root>/scripts/doctor.mjs` 与 `compatibility.json`。
- **Git Hook 安装与卸载契约**：
  - 安装用 `artifact-graph hooks install-git --hook all`，停用/解绑用 `artifact-graph hooks uninstall --hook all`（兼容 `hooks install-git --uninstall`），由 Git 解析真实路径（兼容普通仓库、linked worktree 与 `core.hooksPath`），不硬编码 `.git/hooks`。
  - 缺失或空 hook 安装后首行为 `#!/bin/sh` 且具执行权限；已有 shell hook 缺执行位仅补齐 owner execute；卸载精确移除受管块并保留用户自定义脚本与权限，重复卸载保持幂等（`unchanged`，退出 `0`）。
  - `--hook all` 事务预检：任一目标失败绝不留下半安装状态；symlink（含 dangling）结构化拒绝并保留原样；非 POSIX shell hook 非零安全失败且字节、权限、mtime 不变，须按 `INSTALL.md` 的 Python/Node 独立 argv 示例人工接入。
  - `pre-commit` 刷新后仅检查工作区相对暂存区差异（`git diff --quiet -- artifacts/traceability-version-lock.json`），有未暂存改动则非零失败提示人工审查暂存（绝不自动暂存、提交或 `bootstrap --force`）；`pre-push` 顺序调用 `artifact-graph validate --warning-only` 与 `artifact-graph version-lock audit --strict-missing-lock`。
  - 报 `CONCURRENT_HOOK_MODIFICATION` 时先保留并审阅当前 hook 再重试，不得覆盖绕过；Claude Stop hook 与其他助手 hook 不替代 Git hard gate 或 CI。
- **输出报告契约（价值叙事五维）**：每次维护结束必须交代业务目的、项目价值、链路价值、风险变化以及来自 `validate` / `audit` / `doctor` 的真实验证证据。

## 三、分步工序与脚本/子智能体分工

1. **插件与运行时环境预检（确定性脚本 + CLI）**：
   - 从当前 `SKILL.md` 所在插件根定位并运行 `node <plugin-root>/scripts/doctor.mjs --root <project-root> --format json`（不硬编码本机绝对路径）；诊断不通过先修复依赖。
   - 运行 `artifact-graph doctor --format json` 确认 CLI、Node、配置与锁路径。
2. **版本锁刷新与严格审计（确定性 CLI）**：
   - 日常暂存变更：`artifact-graph version-lock refresh --changed-only --staged --format markdown`（工作区检查用 `--worktree`）。
   - 配置文件变化：`artifact-graph version-lock refresh --all`。
   - 严格审计：`artifact-graph version-lock audit --strict-missing-lock` 与 `artifact-graph validate --root . --warning-only`。
   - 出现 orphan lock 默认保留供人工审阅，仅在明确清理时加 `--remove-orphans`。
3. **双向对齐检查与锁定（`alignment-audit` / `alignment-lock`）**：

<!-- @feature ACA29 @scenario S-159 @scenario S-160 @scenario S-161 -->

   - 只读检查：`artifact-graph alignment-audit --root . [--strict] [--json]`（子项目核对高阶来源加 `--portfolio-root <高阶规划仓目录>`）。
   - 常见阻断项处置：
     - `UNCLAIMED_IMPLEMENTATION_ENTRY` / `MISSING_CODE_LOCKS`：补齐 `feature`/`design` 制品并在入口加 `// @feature <ID>`（或 `<!-- @feature <ID> -->`），再 `version-lock refresh --all`。
     - `UNALLOCATED_ACTIVE_DEMAND` / `MISSING_DISPOSITION_REASON`：在 `artifacts/portfolio-allocations.json` 补齐分配或说明。
     - `UPSTREAM_DESIGN_CHANGED` / `DOWNSTREAM_DESIGN_EVOLVED` / `LOCAL_DESIGN_UNSYNCED`：先人工比对对齐设计正文，再执行 `artifact-graph alignment-lock --root . [--portfolio-root <目录>] [--json]`。
     - `UNRECIPROCATED_ALLOCATION`：在对应清单建立对称条目，不得靠刷锁伪造。
4. **特殊场景衔接与收尾**：
   - **`artifact-chain-restructure` 应用后锁收尾**：仅在真实文件集合已提交且消费者核对完成后，使用 `version-lock refresh --changed-only --worktree --remove-orphan-edge <edgeId>` 清理计划明确授权的孤儿边；禁止用全局 `--remove-orphans` 或 `bootstrap --force`，编号不明确匹配时保留全部锁并报告；文件迁移、精确锁收尾与全项目严格审计分别汇报。
   - **插件升级后维护**：bootstrap 完成配置补丁后，依次执行 `version-lock refresh --all --format markdown`、`version-lock audit --root . --strict-missing-lock`、按需 `hooks install-git --hook all` 及 `validate --root . --warning-only`。
   - **与 `where-am-i` 协同前检查**：若发现缺少 `artifact-graph.config.yaml`、目录脱节或锁无法审计，报告具体问题并建议路由至 `artifact-chain-bootstrap`，不越权自行修配置。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 是否未在任何脚本、钩子或恢复分支中执行 `version-lock bootstrap --force`？
- 若涉及文字润色 vs 业务契约变更：纯文字润色走轻量刷锁；涉及接口/规则实质改动是否已提醒并核对下游对齐？
- `restructure` 锁收尾是否仅传了计划派生的 `--remove-orphan-edge <edgeId>`，而未误用全局 `--remove-orphans`？
- 报告是否覆盖价值叙事五维并附带真实命令退出码与输出？

### 完成判据
- **正常完成**：`artifact-graph validate --root . --warning-only` 与 `artifact-graph version-lock audit --root . --strict-missing-lock` 均通过，Git hook 与双向对齐状态清晰可查。
- **路由与阻断**：发现配置文件损坏、形态演进或类型扩充需求时停止并路由 `artifact-chain-bootstrap`；存在未对齐变更或孤儿锁待裁决时如实保留并报告。
