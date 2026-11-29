---
name: artifact-batch
description: 当非 PRD、非场景剧本的通用制品工作流需要按字符数确定性切分批次、受控并发执行任务，并把多个执行结果汇总为标准 Review Result 时使用。
argument-hint: "<action> <domain> <target-path> [--batch-size N] [--max-concurrency N] [--run-dir <path>]"
---

<!-- @feature ACA16 @scenario S-49 -->

# artifact-batch — 通用批处理编排

## 一、适用场景与不做边界

- **适用场景**：面向大量非 PRD、非场景剧本的制品目录，按字符规模切分为确定性批次，受控并发调起审阅、修复或生成任务，并将各批次结果合并为统一的 `Review Result Protocol v1.0` 报告。
- **不做边界**：
  - 不用于单文件或少量文件即可直接完成审修的任务。
  - 不直接在 `batch` 层修改被审源文件（尤其 `action=review` 时保持源文件只读）。
  - worker 内禁止再派生子智能体，所有并发粒度统一由本技能族编排层控制。
  - 缺少 `artifact-profiles/project.yaml` 或对应 `domain` 的 worker 时立即返回 `NEEDS_INPUT`，不兜底猜测或跳过。

## 二、核心对象与输入输出契约

- **输入参数**：

| 参数 | 说明 |
|------|------|
| `action` | `review`、`repair`、`generate` |
| `domain` | 制品类型（同 `artifact-review`） |
| `target-path` | 目标制品目录 |
| `--batch-size` | 每批最大字符数，默认 `40000` |
| `--max-concurrency` | 最大并发数，默认 `3` |
| `--run-dir` | 批次中间产物与汇总结果输出目录 |

- **配置与脚本契约**：
  - 依赖项目 `artifact-profiles/project.yaml` 定义 `domain -> worker` 映射（`public-worker` 或 `project-worker`）。
  - 消费确定性脚本前，须按已安装 adapter 的 `INSTALL.md` 宿主发现流程解析并导出 `PLUGIN_ROOT`；若变量未定义，或 `check-workflow-profile.mjs`、`batch-split.mjs`、`batch-merge.mjs` 任一脚本缺失，直接返回 `NEEDS_INPUT` 并停止当前批次。
- **输出契约（Review Result Protocol v1.0）**：

```json
{
  "schema_version": "1.0",
  "run_id": "...",
  "status": "SUCCEEDED",
  "decision": "PASS",
  "summary": "Batch completed: 21 batches, 83 files, 0 findings.",
  "producer": { "executor": "worker", "name": "artifact-batch", "skill": "artifact-batch" },
  "review": {
    "batches": [
      { "id": "batch-001", "files": ["artifacts/design/example.md"], "chars": 39207 }
    ],
    "metrics": {
      "batch_count": 21,
      "files_scanned": 83,
      "findings_count": 0,
      "block_count": 0,
      "warn_count": 0,
      "info_count": 0
    },
    "findings": []
  }
}
```

## 三、分步工序与脚本/子智能体分工

1. **环境与配置预检（确定性脚本）**：
   - 使用 `node "$PLUGIN_ROOT/scripts/check-workflow-profile.mjs" --root <project-root> --action batch --domain <domain>` 执行只读检查；调起 `review`/`repair` worker 前仍须分别执行对应 `action` 的 checker；任何 `NEEDS_INPUT` 立即停止批次。
2. **目标扫描与确定性分批（`batch-split.mjs`）**：
   - 运行分批脚本（严禁使用工作目录相对路径或动态 import 推导插件根）：

```bash
node "$PLUGIN_ROOT/scripts/batch-split.mjs" <target-dir> [--batch-size N]
```

   - 规则：按文件字符数累计，超过 `--batch-size`（默认 `40000`）时开启新批次；单个超长文件独占一批；相关分片文件（如同一 `batch-*.md` 的 `part-1`/`part-2`）保持在同一批次。输出 `{ id, files, chars }` JSON 数组。
3. **受控并发调度（子智能体 / worker）**：
   - 每波最多并发 `--max-concurrency`（默认 `3`）个无数据依赖的 worker（对应 `artifact-workflow-worker` 或项目定制 worker），各自独立输出符合 `Review Result Protocol v1.0` 的 `result.json`。
4. **确定性汇总合并（`batch-merge.mjs`）**：
   - 运行合并脚本按 `batch_id` 确定性排序并聚合全部批次 `*.json`：

```bash
node "$PLUGIN_ROOT/scripts/batch-merge.mjs" <results-dir> [--run-id <id>]
```

5. **结果校验与故障处理（确定性 CLI）**：
   - 合并后可对单批或汇总结果运行 `artifact-graph validate-review-result --file <path>` 核验 schema 合法性；若报 `No JSON files found` 检查 `results-dir`，若输出不稳定则核实输入文件与 `batch_id` 排序。

## 四、AI 首轮自审清单与完成判据

### AI 首轮自审清单
- 是否已通过 `$PLUGIN_ROOT` 定位脚本并完成 `batch` 及对应 `action` 的只读预检？
- 各并发批次之间是否确无共享写入冲突（尤其 `review` 阶段零写入）？
- 每个批次产物及最终汇总 JSON 是否均通过 `Review Result Protocol v1.0` 校验，且保留了所有原始 `open` findings？
- 如存在未收敛或 `NEEDS_INPUT` 批次，是否在汇总状态中如实传播而未折叠为 `PASS`？

### 完成判据
- **正常完成**：所有切分批次执行完毕，汇总 JSON 经 `validate-review-result` 校验合法，指标与发现数完全可追溯。
- **失败关闭**：任一必要脚本缺失、profile 缺失或批次结果校验失败时停止推进，返回 `NEEDS_INPUT` 或 `BLOCKED` 与具体诊断。
