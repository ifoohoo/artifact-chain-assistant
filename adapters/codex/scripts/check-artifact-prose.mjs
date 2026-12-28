#!/usr/bin/env node
// @feature ACA33 @scenario S-167 @scenario S-168
// 单文件只读项目正文中文可读性与术语禁词检查脚本（严禁修改任何项目文件）
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AI_CLICHE_RE,
  BASE_DEPRECATED_JARGON_RE,
  HARDENED_ABSOLUTE_PATH_RE,
  MAX_PAREN_CJK,
  META_ECHO_RE,
  PRODUCT_MAX_SENTENCE_CJK,
  TECHNICAL_MAX_SENTENCE_CJK,
  countCjkChars,
  parseFrontmatter,
  stripMarkdownPreservingLines,
} from './lib/chinese-readability.mjs';

const FROZEN_STATUSES = new Set([
  'done',
  'accepted',
  'approved',
  'frozen',
  'archived',
  'superseded',
  'deprecated',
]);

const BUILTIN_COMMON_DOWNGRADE_TERMS = new Set([
  '禁用词列表',
  '盲审标准',
  '隔离草稿',
  '工作流画像',
]);

const TECHNICAL_GENRE_TYPES = new Set([
  'design',
  'decision',
  'spec',
  'api_contract',
  'data_contract',
  'cli_contract',
  'ui_contract',
  'ipc_contract',
  'test',
  'e2e_test',
  'skill_test_plan',
  'database_migration',
  'deployment_manifest',
]);

const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  'adapters',
  '.runs',
  '.release-skill',
]);

const ROOT_EXEMPT_FILES = new Set([
  'README.md',
  'README.zh-CN.md',
  'CHANGELOG.md',
  'AGENTS.md',
  'CLAUDE.md',
  'INSTALL.md',
  'INSTALL.zh-CN.md',
]);

/**
 * 在圆括号外按 [、，,/；;] 切分词项，同时兼容全角（...）与半角(...)。
 */
export function splitTermsOutsideParens(cellText) {
  const s = String(cellText ?? '');
  const parts = [];
  let buf = '';
  let depth = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '（' || ch === '(') {
      depth += 1;
      buf += ch;
    } else if (ch === '）' || ch === ')') {
      if (depth > 0) depth -= 1;
      buf += ch;
    } else if (depth === 0 && /[、，,/；;]/.test(ch)) {
      if (buf.trim()) parts.push(buf.trim());
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) parts.push(buf.trim());
  return parts;
}

/**
 * 解析项目 artifacts/glossary/*.md 表格，支持动态表头定位、先括号外切词后逐词项解析后缀标记。
 */
export function parseProjectGlossary(markdownText) {
  const entries = [];
  const lines = String(markdownText ?? '').split(/\r?\n/);
  let bannedCol = -1;
  let scopeCol = -1;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('|')) {
      if (line === '') {
        bannedCol = -1;
        scopeCol = -1;
      }
      continue;
    }
    const cells = line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;

    if (bannedCol === -1) {
      const bIdx = cells.findIndex((c) => /禁(?:用|止)(?:别名|旧称|词)/.test(c));
      if (bIdx !== -1) {
        bannedCol = bIdx;
        scopeCol = cells.findIndex((c) => /适用(?:范围|视角)/.test(c));
      }
      continue;
    }

    const bannedCell = cells[bannedCol] ?? '';
    const scopeCell = scopeCol >= 0 ? (cells[scopeCol] ?? '') : '';
    const rowDualPerspective = /双层分离|仅架构|开发者|研发|工程|调试/.test(scopeCell);

    for (const rawToken of splitTermsOutsideParens(bannedCell)) {
      const hasDowngradeTag = /[（(](?:口语|WARN|通用)[）)]/i.test(rawToken);
      const hasBusinessOnlyTag = /[（(]业务向[）)]/.test(rawToken);
      const cleaned = rawToken
        .replace(/[（(][^）)]*[）)]/g, '')
        .replace(/[*`]/g, '')
        .trim();
      if (!cleaned || /^[-—无暂无]+$/.test(cleaned)) continue;

      const cjkLen = countCjkChars(cleaned);
      const businessOnly = hasBusinessOnlyTag || rowDualPerspective;
      const downgradeToWarn =
        hasDowngradeTag
        || cjkLen <= 3
        || BUILTIN_COMMON_DOWNGRADE_TERMS.has(cleaned);

      entries.push({
        term: cleaned,
        cjkLen,
        businessOnly,
        severity: downgradeToWarn ? 'WARN' : 'BLOCK',
      });
    }
  }
  return entries;
}

export function loadProjectGlossaries(rootDir) {
  const gloDir = join(rootDir, 'artifacts', 'glossary');
  if (!existsSync(gloDir)) return [];
  const all = [];
  for (const ent of readdirSync(gloDir, { withFileTypes: true })) {
    if (ent.isFile() && ent.name.endsWith('.md')) {
      const text = readFileSync(join(gloDir, ent.name), 'utf8');
      all.push(...parseProjectGlossary(text));
    }
  }
  // 去重，按词长降序
  const map = new Map();
  for (const e of all) {
    const prev = map.get(e.term);
    if (!prev || (prev.severity === 'WARN' && e.severity === 'BLOCK')) {
      map.set(e.term, e);
    }
  }
  return [...map.values()].sort((a, b) => b.term.length - a.term.length);
}

/**
 * 轻量解析 artifact-graph.config.yaml 中的 types.<type>.paths 列表（无外部 YAML 依赖）。
 */
export function parseManagedMarkdownGlobs(rootDir) {
  const cfgPath = join(rootDir, 'artifact-graph.config.yaml');
  if (!existsSync(cfgPath)) {
    return [{ type: 'generic', pattern: 'artifacts/**/*.md' }];
  }
  const text = readFileSync(cfgPath, 'utf8');
  const lines = text.split(/\r?\n/);
  const result = [];
  let inTypes = false;
  let currentType = null;
  let inPathsList = false;

  for (const line of lines) {
    if (/^[A-Za-z0-9_-]+:/.test(line)) {
      inTypes = /^types:\s*$/.test(line.trim());
      currentType = null;
      inPathsList = false;
      continue;
    }
    if (!inTypes) continue;
    const typeMatch = line.match(/^  ([A-Za-z0-9_-]+):\s*$/);
    if (typeMatch) {
      currentType = typeMatch[1];
      inPathsList = false;
      continue;
    }
    if (!currentType) continue;
    const inlinePaths = line.match(/^    paths:\s*\[([^\]]+)\]/);
    if (inlinePaths) {
      inPathsList = false;
      for (const raw of inlinePaths[1].split(',')) {
        const pat = raw.trim().replace(/^['"]|['"]$/g, '');
        if (pat.endsWith('.md')) result.push({ type: currentType, pattern: pat });
      }
      continue;
    }
    if (/^    paths:\s*$/.test(line)) {
      inPathsList = true;
      continue;
    }
    if (inPathsList) {
      const item = line.match(/^      -\s+(.+)$/);
      if (item) {
        const pat = item[1].trim().replace(/^['"]|['"]$/g, '');
        if (pat.endsWith('.md')) result.push({ type: currentType, pattern: pat });
      } else if (/^    [A-Za-z0-9_-]+:/.test(line)) {
        inPathsList = false;
      }
    }
  }
  return result.length > 0 ? result : [{ type: 'generic', pattern: 'artifacts/**/*.md' }];
}

function globToRegex(glob) {
  const norm = glob.replace(/\\/g, '/').replace(/^\.\//, '');
  let out = '^';
  for (let i = 0; i < norm.length; i += 1) {
    const ch = norm[i];
    if (ch === '*' && norm[i + 1] === '*') {
      if (norm[i + 2] === '/') {
        out += '(?:.*/)?';
        i += 2;
      } else {
        out += '.*';
        i += 1;
      }
    } else if (ch === '*') {
      out += '[^/]*';
    } else if (ch === '?') {
      out += '[^/]';
    } else {
      out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`${out}$`);
}

function matchManagedType(relPath, compiledGlobs) {
  const norm = relPath.replace(/\\/g, '/');
  for (const g of compiledGlobs) {
    if (g.regex.test(norm)) return g.type;
  }
  return null;
}

function isFileExempt(rootDir, relPath) {
  const norm = relPath.replace(/\\/g, '/');
  if (extname(norm).toLowerCase() !== '.md') return true;
  if (ROOT_EXEMPT_FILES.has(norm)) return true;
  if (basename(norm) === 'SKILL.md' || basename(norm).toLowerCase() === 'readme.md') return true;
  if (norm.startsWith('artifacts/glossary/')) return true;
  if (norm.startsWith('artifacts/reviews/')) return true;
  // 伴生 .json 派生的只读 article.md
  if (basename(norm) === 'article.md') {
    const dir = dirname(join(rootDir, norm));
    if (existsSync(dir)) {
      const hasJson = readdirSync(dir).some((f) => f.endsWith('.json'));
      if (hasJson) return true;
    }
  }
  return false;
}

function isTechnicalDoc(relPath, matchedType, frontmatter) {
  const fields = frontmatter?.fields || frontmatter || {};
  if (matchedType && TECHNICAL_GENRE_TYPES.has(matchedType)) return true;
  if (fields.type && TECHNICAL_GENRE_TYPES.has(String(fields.type))) return true;
  const norm = relPath.replace(/\\/g, '/');
  return /^artifacts\/(?:design|decisions|specs|contracts|tests)\//.test(norm);
}

/**
 * 解析 git diff -U0 HEAD -- <file> 得到已修改行号（1-based），并扩展至所在非空段落范围。
 */
export function getChangedParagraphLines(rootDir, relPath, totalLines, rawLines) {
  let diffOut = '';
  try {
    diffOut = execFileSync('git', ['diff', '-U0', 'HEAD', '--', relPath], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
  const directLines = new Set();
  for (const line of diffOut.split(/\r?\n/)) {
    const m = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
    if (!m) continue;
    const start = Number(m[1]);
    const count = m[2] === undefined ? 1 : Number(m[2]);
    if (count === 0) {
      if (start >= 1 && start <= totalLines) directLines.add(start);
    } else {
      for (let ln = start; ln < start + count; ln += 1) {
        if (ln >= 1 && ln <= totalLines) directLines.add(ln);
      }
    }
  }
  if (directLines.size === 0) return directLines;

  // 仅从非空变更行扩展至所在非空段落，避免空白分隔行误把相邻旧段落拉入变更范围
  const expanded = new Set(directLines);
  for (const ln of directLines) {
    if (!rawLines[ln - 1] || rawLines[ln - 1].trim() === '') continue;
    let up = ln - 1;
    while (up >= 1 && rawLines[up - 1].trim() !== '' && !rawLines[up - 1].trim().startsWith('#')) {
      expanded.add(up);
      up -= 1;
    }
    let dn = ln + 1;
    while (dn <= totalLines && rawLines[dn - 1].trim() !== '' && !rawLines[dn - 1].trim().startsWith('#')) {
      expanded.add(dn);
      dn += 1;
    }
  }
  return expanded;
}

/**
 * 扫描单篇文档，返回结构化 findings（每条含 file, line, severity, rule, match, detail）。
 */
export function checkMarkdownDocument({
  relPath,
  content,
  matchedType = 'generic',
  glossaryEntries = [],
  changedLinesSet = null,
}) {
  const findings = [];
  const fm = parseFrontmatter(content);
  const isTech = isTechnicalDoc(relPath, matchedType, fm);
  const maxSentCjk = isTech ? TECHNICAL_MAX_SENTENCE_CJK : PRODUCT_MAX_SENTENCE_CJK;
  const strippedLines = stripMarkdownPreservingLines(content);

  const pushFinding = (lineNo, baseSeverity, rule, match, detail) => {
    let severity = baseSeverity;
    if (changedLinesSet && baseSeverity === 'BLOCK' && !changedLinesSet.has(lineNo)) {
      severity = 'WARN';
    }
    findings.push({ file: relPath, line: lineNo, severity, rule, match, detail });
  };

  for (let idx = 0; idx < strippedLines.length; idx += 1) {
    const lineNo = idx + 1;
    const line = strippedLines[idx];
    if (!line || !line.trim()) continue;
    const trimmed = line.trim();

    // 1. 本机绝对路径泄漏
    const pathMatch = line.match(HARDENED_ABSOLUTE_PATH_RE);
    if (pathMatch) {
      pushFinding(lineNo, 'BLOCK', 'absolute-path', pathMatch[0].trim(), '正文存在本机绝对路径泄漏');
    }

    // 2. 模板元指令回声
    const echoMatch = line.match(META_ECHO_RE);
    if (echoMatch) {
      pushFinding(lineNo, 'BLOCK', 'template-echo', echoMatch[0], '正文残留模板填写说明回声');
    }

    // 3. 16 个 AI 套话黑名单
    const clicheMatch = line.match(AI_CLICHE_RE);
    if (clicheMatch) {
      pushFinding(lineNo, 'BLOCK', 'ai-cliche', clicheMatch[0], `命中 AI 套话「${clicheMatch[0]}」`);
    }

    // 4. 零歧义淘汰内部黑话（含技能组误写）
    const jargonMatch = line.match(BASE_DEPRECATED_JARGON_RE);
    if (jargonMatch) {
      pushFinding(lineNo, 'BLOCK', 'deprecated-jargon', jargonMatch[0], `命中已淘汰内部黑话「${jargonMatch[0]}」`);
    }

    // 5. 项目 glossary.md 禁用词检查（按视角分层 + 词项级 BLOCK/WARN）
    for (const g of glossaryEntries) {
      if (g.businessOnly && isTech) continue;
      if (g.term === '技能组') continue; // 已由 BASE_DEPRECATED_JARGON_RE 精确排除技能组合/组织
      if (line.includes(g.term)) {
        pushFinding(
          lineNo,
          g.severity,
          'glossary-banned-term',
          g.term,
          `命中项目术语表禁用旧称「${g.term}」`,
        );
      }
    }

    // 6. 句长与括号长度（全部为 WARN，交独立审阅判断）
    if (!trimmed.startsWith('#') && !trimmed.startsWith('|') && !trimmed.startsWith('---')) {
      for (const pm of trimmed.matchAll(/（([^（）\n]*)）/g)) {
        const pc = countCjkChars(pm[1]);
        if (pc > MAX_PAREN_CJK) {
          pushFinding(
            lineNo,
            'WARN',
            'long-parenthesis',
            `（${pm[1].slice(0, 20)}...）`,
            `圆括号内纯汉字 ${pc} 字（建议 <= ${MAX_PAREN_CJK}）`,
          );
        }
      }
      for (const seg of trimmed.split(/[。！？]/)) {
        const sc = countCjkChars(seg);
        if (sc > maxSentCjk) {
          pushFinding(
            lineNo,
            'WARN',
            'long-sentence',
            `${seg.trim().slice(0, 24)}...`,
            `单句纯汉字 ${sc} 字（建议 <= ${maxSentCjk}）`,
          );
        }
      }
    }
  }

  return findings;
}

function walkMarkdownFiles(dir, rootDir, out = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const abs = join(dir, ent.name);
    if (ent.isDirectory()) {
      walkMarkdownFiles(abs, rootDir, out);
    } else if (ent.isFile() && ent.name.endsWith('.md')) {
      out.push(relative(rootDir, abs).replace(/\\/g, '/'));
    }
  }
  return out;
}

function collectTargetFiles(rootDir, { mode, explicitFiles, compiledGlobs }) {
  const targets = [];

  if (mode === 'files') {
    for (const f of explicitFiles) {
      const rel = relative(rootDir, resolve(rootDir, f)).replace(/\\/g, '/');
      if (!existsSync(join(rootDir, rel)) || isFileExempt(rootDir, rel)) continue;
      const matchedType = matchManagedType(rel, compiledGlobs) || 'generic';
      targets.push({ relPath: rel, matchedType, isModifiedTracked: false });
    }
    return targets;
  }

  if (mode === 'all') {
    for (const rel of walkMarkdownFiles(rootDir, rootDir)) {
      if (isFileExempt(rootDir, rel)) continue;
      const matchedType = matchManagedType(rel, compiledGlobs);
      if (!matchedType) continue;
      const content = readFileSync(join(rootDir, rel), 'utf8');
      const fm = parseFrontmatter(content);
      const status = fm?.fields?.status;
      if (status && FROZEN_STATUSES.has(String(status).toLowerCase())) {
        const norm = rel.replace(/\\/g, '/');
        if (/^artifacts\/(?:specs|decisions)\//.test(norm)) continue;
      }
      targets.push({ relPath: rel, matchedType, isModifiedTracked: false });
    }
    return targets;
  }

  // 默认 --changed-only
  const trackedSet = new Map();
  try {
    const out = execFileSync(
      'git',
      ['diff', '--name-status', '--diff-filter=ACMR', 'HEAD'],
      { cwd: rootDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    for (const line of out.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const cols = line.split('\t');
      const st = cols[0][0];
      const rel = (cols[2] || cols[1] || '').replace(/\\/g, '/');
      if (rel) trackedSet.set(rel, st);
    }
  } catch {
    // 非 Git 目录或无 HEAD 时跳过 git diff
  }

  try {
    const untracked = execFileSync(
      'git',
      ['ls-files', '--others', '--exclude-standard'],
      { cwd: rootDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    for (const line of untracked.split(/\r?\n/)) {
      const rel = line.trim().replace(/\\/g, '/');
      if (rel && !trackedSet.has(rel)) trackedSet.set(rel, 'A');
    }
  } catch {
    // 忽略
  }

  for (const [rel, st] of [...trackedSet.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const abs = join(rootDir, rel);
    if (!existsSync(abs) || !statSync(abs).isFile()) continue;
    if (isFileExempt(rootDir, rel)) continue;
    const matchedType = matchManagedType(rel, compiledGlobs);
    if (!matchedType) continue;
    targets.push({
      relPath: rel,
      matchedType,
      isModifiedTracked: st === 'M' || st === 'R',
    });
  }
  return targets;
}

export function runProseCheck({
  rootDir = process.cwd(),
  mode = 'changed-only',
  explicitFiles = [],
} = {}) {
  const absRoot = resolve(rootDir);
  const compiledGlobs = parseManagedMarkdownGlobs(absRoot).map((g) => ({
    ...g,
    regex: globToRegex(g.pattern),
  }));
  const glossaryEntries = loadProjectGlossaries(absRoot);
  const targets = collectTargetFiles(absRoot, { mode, explicitFiles, compiledGlobs });

  const allFindings = [];
  for (const t of targets) {
    const content = readFileSync(join(absRoot, t.relPath), 'utf8');
    const rawLines = content.split(/\r?\n/);
    const changedLinesSet =
      mode === 'changed-only' && t.isModifiedTracked
        ? getChangedParagraphLines(absRoot, t.relPath, rawLines.length, rawLines)
        : null;
    const docFindings = checkMarkdownDocument({
      relPath: t.relPath,
      content,
      matchedType: t.matchedType,
      glossaryEntries,
      changedLinesSet,
    });
    allFindings.push(...docFindings);
  }

  const blockCount = allFindings.filter((f) => f.severity === 'BLOCK').length;
  const warnCount = allFindings.filter((f) => f.severity === 'WARN').length;

  return {
    ok: blockCount === 0,
    root: absRoot,
    mode,
    filesChecked: targets.length,
    glossaryTermsLoaded: glossaryEntries.length,
    blockCount,
    warnCount,
    findings: allFindings,
  };
}

function parseCliArgs(argv) {
  let rootDir = process.cwd();
  let mode = 'changed-only';
  let format = 'text';
  const explicitFiles = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--root' && argv[i + 1]) {
      rootDir = argv[++i];
    } else if (arg === '--changed-only') {
      mode = 'changed-only';
    } else if (arg === '--all') {
      mode = 'all';
    } else if (arg === '--files') {
      mode = 'files';
      while (argv[i + 1] && !argv[i + 1].startsWith('--')) {
        explicitFiles.push(argv[++i]);
      }
    } else if (arg === '--format' && argv[i + 1]) {
      format = argv[++i];
    }
  }
  return { rootDir, mode, format, explicitFiles };
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const result = runProseCheck(opts);
  if (opts.format === 'json') {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    process.stdout.write(
      `check-artifact-prose (${result.mode}): files=${result.filesChecked}, glossaryTerms=${result.glossaryTermsLoaded}, BLOCK=${result.blockCount}, WARN=${result.warnCount}\n`,
    );
    for (const f of result.findings) {
      process.stdout.write(`  [${f.severity}] ${f.file}:${f.line} (${f.rule}) ${f.detail}\n`);
    }
  }
  if (!result.ok) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
