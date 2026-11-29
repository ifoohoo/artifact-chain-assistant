# Agent Method Registry（智能体方法注册表）

[English](AGENT-METHOD-REGISTRY.md)

`artifact-chain-assistant` 内置了确定性的 `agent-method-registry` 集成，用于解析技能目录、校验方法提供方真实可用性，并输出结构化的命令行诊断。

## 默认方法目录

插件默认目录位于 `<plugin-root>/agent-methods/catalog.yaml`，共登记 **18 个方法条目**：其中 **15 个工作流入口（`kind: workflow`）** 涵盖 8 个功能/场景专业闭环入口、5 个通用工作流入口以及 2 个需求与增量规格编写入口；另有 **3 个只读操作入口（`kind: operation`）**（`artifact.help`、`artifact.setup`、`artifact.quickstart`）专门负责能力发现与环境体检（v2 整族服务目录不计入上述 v1 目录条目数）。

15 个工作流入口对照如下：

| 方法标识（`ref`） | 所属技能族 | 职责说明 |
|-----|--------|------|
| `artifact.prd-feature.default` | `prd-feature` | 功能特性默认路由入口 |
| `artifact.prd-feature.author` | `prd-feature` | 编写功能特性制品 |
| `artifact.prd-feature.review` | `prd-feature` | 独立审阅功能特性制品 |
| `artifact.prd-feature.repair` | `prd-feature` | 按审阅结论修复功能特性制品 |
| `artifact.scenario-script.default` | `scenario-script` | 场景剧本默认路由入口 |
| `artifact.scenario-script.author` | `scenario-script` | 编写可测试场景剧本 |
| `artifact.scenario-script.review` | `scenario-script` | 独立审阅场景剧本 |
| `artifact.scenario-script.repair` | `scenario-script` | 按审阅结论修复场景剧本 |
| `artifact.review` | `artifact-review` | 非 PRD/场景类制品通用审阅路由 |
| `artifact.repair` | `artifact-repair` | 非 PRD/场景类制品通用修复路由 |
| `artifact.batch` | `artifact-batch` | 大目录确定性分片与审阅结果归并 |
| `artifact.audit` | `artifact-audit` | 只读图健康度、类型覆盖与发布门材料检查 |
| `artifact.generate` | `artifact-generate` | 非 PRD/场景类制品模板初始化与生成 |
| `artifact.requirement.manage` | `artifact-chain-requirements` | 需求收集、查重、双维状态维护与迭代承接 |
| `artifact.spec.author` | `spec-author` | 前置就绪后编写增量 SPEC 与分层执行输入 |

## 独立安装注册表 CLI

若其他脚本或工程仅需使用注册表解析与校验能力，可单独安装 `agent-method-registry`：

```bash
npm install agent-method-registry@0.2.0
```

安装后即可直接调用 `agent-method-registry` 命令行入口。

## v1 项目覆盖层与 v2 整族绑定边界

`agent-method-registry` 同时提供 v1 与 v2 两套互不混用的公开输入合同，调用方须按协议版本分别传参：

- **v1 目录与项目覆盖层**：消费 `catalog.yaml` 与可选的 `ProjectOverlayData`（通常来自目标项目的 `agent-methods/project.yaml`），通过 `overrides[ref]`、`entries` 与 `disabled` 构建单方法级有效索引；它不属于 v2 绑定文档。
- **v2 整族契约与绑定文档**：消费调用方显式选定并解析的 `BindingData` 原始文档（可包含整族 `bindings` 与单服务 `serviceBindings`）。调用方须将完整文档作为 `bindings` 参数传入包根函数，不能把单条 v1 覆盖项或项目内部执行脚本（worker）伪装成 v2 绑定。

v2 最小公开调用示例如下（`familyApi`、`implementations`、`inventory`、`bindings` 与 `methodQueryCandidate` 均由调用方从各自权威文件读取构造）：

```js
import { buildEffectiveIndex, queryEffectiveIndex } from 'agent-method-registry';

const built = buildEffectiveIndex({
  familyApi,
  implementations,
  inventory,
  bindings,
});
if (!built.ok || !built.index) throw new Error('Registry v2 index build failed');

const recommendation = queryEffectiveIndex({
  index: built.index,
  methodQueryCandidate,
  purpose: 'recommendation',
});
```

制品入口消费 `recommendation` 查询结果时，只保存绑定源引用与服务契约身份（`serviceId`、`apiId`、`apiMajor`、`apiRevisionDigest`），并直接读取注册表返回的 `executable`、`installation`、`enablement`、`compatibility`、`trust`、`resolution` 与 `selectionSource` 状态字段；严禁将 `familyImplementationId`、`serviceImplementationId` 或提供方本地物理路径复制写死进 `artifact-graph.config.yaml`、工作流画像或制品正文。

## 构建 v1 有效索引

在市场安装模式下，插件位于宿主专属缓存目录而非目标业务仓库的 `node_modules`，因此**严禁**使用 `require.resolve` 探测插件路径。请先通过对应宿主的 CLI 解析 `PLUGIN_ROOT`：

**Codex** —— 读取 `codex plugin list --json` 与 `CODEX_HOME` 缓存目录：

```bash
export CODEX_HOME="${CODEX_HOME:-$HOME/.codex}"
PLUGIN_ROOT=$(codex plugin list --json 2>/dev/null \
  | node -e "
    let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{
      const data=JSON.parse(d);
      const p=data.installed.find(x=>x.pluginId==='artifact-chain-assistant@artifact-skill-set');
      if(!p||!p.installed||!p.enabled||!p.marketplaceName||!p.name||!p.version){process.stderr.write('artifact-chain-assistant record incomplete\n');process.exit(1);}
      console.log(require('path').join(process.env.CODEX_HOME,'plugins','cache',p.marketplaceName,p.name,p.version));
    });
  ")
[ -f "$PLUGIN_ROOT/agent-methods/catalog.yaml" ] || { echo "catalog not found at $PLUGIN_ROOT"; exit 1; }
```

**Claude Code** —— 读取 `claude plugin list --json` 返回的 `installPath`：

```bash
PLUGIN_ROOT=$(claude plugin list --json 2>/dev/null \
  | node -e "
    let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{
      const p=JSON.parse(d).find(x=>x.id==='artifact-chain-assistant@artifact-skill-set');
      if(!p||!p.enabled||!p.installPath){process.stderr.write('artifact-chain-assistant not found, not enabled, or installPath missing\n');process.exit(1);}
      console.log(p.installPath);
    });
  ")
[ -f "$PLUGIN_ROOT/agent-methods/catalog.yaml" ] || { echo "catalog not found at $PLUGIN_ROOT"; exit 1; }
```

> 仅在本工作区源码仓库内联调时，插件根目录才是相对路径 `plugins/artifact-chain-assistant`；外部业务仓库一律通过上述宿主 CLI 定位。

拿到 `PLUGIN_ROOT` 后，在启动通用审阅、修复或生成工作流前，先执行只读配置检查：

```bash
node "$PLUGIN_ROOT/scripts/check-workflow-profile.mjs" \
  --root . --action review --domain design-spec --format json
```

退出码 `0` 代表项目标记与执行器映射齐备；退出码 `2` 返回 `NEEDS_INPUT`，此时应先按诊断补齐缺失的画像配置或执行器，不得宣称工作流已跑通。

批量分片与结果归并同样从 `PLUGIN_ROOT` 调用确定性脚本：

```bash
# 将大目录切分为稳定字符预算批次（向标准输出打印 JSON 数组）
node "$PLUGIN_ROOT/scripts/batch-split.mjs" ./artifacts/design --batch-size 40000

# 校验并归并各批次审阅结果（向标准输出打印合并后的 Review Result JSON）
node "$PLUGIN_ROOT/scripts/batch-merge.mjs" ./batch-results --run-id my-run
```

接着构建 v1 有效方法索引：

```bash
# 仅基于插件默认目录构建（目标项目未声明本地覆盖层）
agent-method-registry index \
  --catalog "$PLUGIN_ROOT/agent-methods/catalog.yaml" \
  --out .agent-method-registry/effective-index.json
```

当目标项目没有本地覆盖需求时，注册表**不会**在项目内生成空白覆盖文件；只有项目确实维护了本地覆盖或禁用规则时，才附加 `--project` 参数：

```bash
# 插件默认目录 + 项目本地覆盖层合并构建
agent-method-registry index \
  --catalog "$PLUGIN_ROOT/agent-methods/catalog.yaml" \
  --project agent-methods/project.yaml \
  --out .agent-method-registry/effective-index.json
```

## 项目级方法覆盖与默认测试衔接

当业务项目拥有自主维护的领域技能时，可在仓库根目录编写 `agent-methods/project.yaml` 接管默认入口。例如将 `prd-feature` 默认路由指向项目本地技能：

```yaml
schemaVersion: 1
overrides:
  artifact.prd-feature.default:
    provider:
      scope: project
      skill: prd-feature
```

项目覆盖层还支持通过 `entries` 注册项目专属新方法、通过 `disabled` 显式停用不需要的插件入口。

### 默认测试规划与执行的严格解析规则

在 `codex` 与 `claude-code` 宿主上，测试规划与执行通过 v1 注册表做严格解析：未配置项目覆盖时，默认读取公开测试技能包的 `agent-methods/catalog.yaml`，按 `testing`、`skill-family` 以及 `plan` 或 `run` 查询唯一候选，并结合当前真实宿主标识与 `strictProvider: true` 核验技能文件存在性；改用项目自有技能时配置 `entries` / `overrides` 与真实 `projectRoots`；改用第三方外部插件时显式指定对应目录并禁用原默认 `ref`。唯有校验结果为 `verified` 的入口才允许调用；一旦遇到显式禁用、非法覆盖、缺少目录或技能文件、多候选歧义或同 `ref` 冲突，一律原样保留诊断并阻断，绝不静默回退至默认测试技能。其他宿主保持既有公开契约不变。

## 有效索引属于派生缓存

无论是 v1 生成的 `.agent-method-registry/effective-index.json`，还是 v2 通过公开函数构建的内存/落盘索引，都属于**由权威输入派生的构建产物**，而非人工维护的事实源：

- 切勿手动修改有效索引 JSON；
- 上游目录或项目 `agent-methods/project.yaml` 发生变更后，须重新运行构建命令刷新；
- 除非团队明确要求锁定提交，否则默认将其加入 `.gitignore`，不纳入常规源码版本控制。

## 面向规划器的紧凑查询与二阶段解析

外层规划器选型时，先用 `--format compact` 拉取精简列表（仅含 `ref`、`kind` 与 `summary`），避免把整包冗余元数据塞进上下文；选定具体 `ref` 后，再调用 `resolve` 解析真实技能路径：

```bash
# 第一步：紧凑查询，仅向规划器展示 ref / kind / summary
agent-method-registry query \
  --index .agent-method-registry/effective-index.json \
  --domain artifact --artifact-type prd-feature \
  --kind workflow --format compact

# 第二步：选定目标方法后解析并校验提供方路径
agent-method-registry resolve \
  --index .agent-method-registry/effective-index.json \
  --ref artifact.prd-feature.author \
  --host claude-code \
  --plugin-root "$PLUGIN_ROOT/skills"
```

## 专业闭环工作流边界

`prd-feature` 与 `scenario-script` 旗下的 8 个专业入口在进入后会自动跑完“检查上下文 → 起草/审阅 → 校验 → 修复”整套内部闭环，属于**自包含叶节点**；外层编排器委派后无需再为它们额外拆出重复的外部审阅或修复步骤。其余通用工作流入口则按各自协议独立执行审阅与复审。

## 注册表不可用时的降级边界

当目标环境尚未安装 `agent-method-registry`、有效索引尚未生成或缺少必需的契约绑定时，`artifact-chain-where-am-i` 遵循以下失败关闭规则：

1. 如实输出 `"registry unavailable"` 诊断提示；
2. 对于依赖强契约绑定的动态专业服务，直接返回 `NEEDS_INPUT` 并列出缺失条件，**绝不静默回退到内置脚本或静态配置路由**；
3. 静态帮助（`artifact-chain-help`）、常规图谱查询以及不依赖动态绑定的固定入口继续正常工作；
4. **绝不**私自手工拼接 YAML 目录，也不伪造空白有效索引。

## 宿主插件根路径速查与解析示例

再次强调：通过公开市场安装的插件不在业务项目的 `node_modules` 内，请统一使用宿主 CLI 提取 `PLUGIN_ROOT`。

**Codex**：

```bash
export CODEX_HOME="${CODEX_HOME:-$HOME/.codex}"
PLUGIN_ROOT=$(codex plugin list --json 2>/dev/null \
  | node -e "
    let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{
      const data=JSON.parse(d);
      const p=data.installed.find(x=>x.pluginId==='artifact-chain-assistant@artifact-skill-set');
      if(!p||!p.installed||!p.enabled||!p.marketplaceName||!p.name||!p.version){process.stderr.write('plugin record incomplete\n');process.exit(1);}
      console.log(require('path').join(process.env.CODEX_HOME,'plugins','cache',p.marketplaceName,p.name,p.version));
    });
  ")
```

**Claude Code**：

```bash
PLUGIN_ROOT=$(claude plugin list --json 2>/dev/null \
  | node -e "
    let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{
      const p=JSON.parse(d).find(x=>x.id==='artifact-chain-assistant@artifact-skill-set');
      if(!p||!p.enabled||!p.installPath){process.stderr.write('plugin not found, not enabled, or installPath missing\n');process.exit(1);}
      console.log(p.installPath);
    });
  ")
```

随后将 `"$PLUGIN_ROOT/skills"` 传入 `resolve` 即可在对应宿主下完成严格路径核验：

```bash
agent-method-registry resolve \
  --index .agent-method-registry/effective-index.json \
  --ref artifact.prd-feature.author \
  --host codex \
  --plugin-root "$PLUGIN_ROOT/skills"

agent-method-registry resolve \
  --index .agent-method-registry/effective-index.json \
  --ref artifact.prd-feature.author \
  --host claude-code \
  --plugin-root "$PLUGIN_ROOT/skills"
```
