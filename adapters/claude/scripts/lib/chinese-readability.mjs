// @feature ACA33 @scenario S-167 @scenario S-168
// 共享中文可读性、Frontmatter 解析与去噪纯函数库（同时服务 check-templates.mjs 与 check-artifact-prose.mjs）

export const HARDENED_ABSOLUTE_PATH_RE =
  /(?:^|[\s`'"()[\]<>:]|file:\/\/\/?)(?:\/(?:Users|home|opt|var|tmp|etc|Volumes)\b|[A-Za-z]:\\Users\\)/;
export const STYLE_CARD_MAX_CJK = 750;
export const RUBRIC_MAX_CJK = 1800;
export const PRODUCT_MAX_SENTENCE_CJK = 58;
export const TECHNICAL_MAX_SENTENCE_CJK = 68;
export const MAX_PAREN_CJK = 28;
export const META_ECHO_RE = /请在此处填写|在此补充|替换为实际|填写说明：/;
export const AI_CLICHE_RE =
  /抓手|闭环|全方位|至关重要|综上所述|不言而喻|显而易见|总而言之|值得注意的是|不可否认|深度融合|降本增效|重塑|范式转移|由此可见|换言之/;
// 供模板目录红线检查保持 100% 向后兼容（含「冷读」）
export const TEMPLATE_DEPRECATED_JARGON_RE =
  /带\s*[123]|冷读|约束情态|约束力度|排队词|硬锚点|机器锚点/;
// 供业务项目变更正文硬阻断（零歧义造词黑话 + 技能组误写）
export const BASE_DEPRECATED_JARGON_RE =
  /带\s*[123]|约束情态|约束力度|排队词|硬锚点|机器锚点|技能组(?!合|织)/;

/**
 * 统计纯中文汉字数（[\u4e00-\u9fff]），直观精确控制中文篇幅与单句长度。
 */
export function countCjkChars(text) {
  return (String(text ?? '').match(/[\u4e00-\u9fff]/g) || []).length;
}

/**
 * 无外部依赖的确定性保守 Token 估算（兼容既有调用方）：CJK 字符数 + ASCII 连续词元数。
 */
export function estimateTokens(text) {
  const s = String(text ?? '');
  const cjk = (s.match(/[\u3400-\u9FFF\uF900-\uFAFF\u3000-\u303F\uFF00-\uFFEF]/g) || []).length;
  const ascii = (s.match(/[A-Za-z0-9_./-]+/g) || []).length;
  return cjk + ascii;
}

function stripOuterQuotes(val) {
  const trimmed = String(val ?? '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2)
    || (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * 轻量解析 YAML Frontmatter 顶层标量键值对（兼容既有 check-templates.mjs 调用方）。
 */
export function parseFrontmatter(content) {
  const match = String(content ?? '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { raw: null, fields: {} };
  const raw = match[1];
  const fields = {};
  for (const line of raw.split(/\r?\n/)) {
    const kv = line.match(/^(\w[\w-]*):\s*(.*)$/);
    if (kv) fields[kv[1]] = stripOuterQuotes(kv[2]);
  }
  return { raw, fields };
}

/**
 * 替换匹配段为空行，严格保留原始行号以便精准对齐 git diff 行号。
 */
function blankPreservingNewlines(match) {
  return match.replace(/[^\r\n]/g, '');
}

/**
 * 剥离显式反例/元讨论语境下的引号词（如「禁用「…」」「不再称“…”」「改为「…」」），全受检文档统一生效。
 */
export function stripMetaCounterexampleQuotes(line) {
  return String(line ?? '').replace(
    /(禁用|禁止|不再称|原称|改为|替代|误写|反例|旧称|忌用|淘汰|避免写|不要写|禁写)([^。\n]{0,18}?)(「[^」\n]*」|“[^”\n]*”|"[^"\n]*")/g,
    '$1$2「」',
  );
}

/**
 * 6 项通用内容去噪剥离（严格保留原始 1-based 行号）：
 * 1) YAML frontmatter；2) 围栏代码块 ``` / ~~~；3) HTML 注释；
 * 4) 行内代码 `...` -> X；5) Markdown 链接目标 ](...) -> ]()；
 * 6) 引用块行 ^\s*>... 与显式反例引号词。
 */
export function stripMarkdownPreservingLines(content) {
  let s = String(content ?? '');
  s = s.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, blankPreservingNewlines);
  s = s.replace(/```[\s\S]*?```/g, blankPreservingNewlines);
  s = s.replace(/~~~[\s\S]*?~~~/g, blankPreservingNewlines);
  s = s.replace(/<!--[\s\S]*?-->/g, blankPreservingNewlines);
  const lines = s.split(/\r?\n/);
  return lines.map((rawLine) => {
    if (/^\s*>/.test(rawLine)) return '';
    let line = rawLine.replace(/`[^`\n]+`/g, 'X');
    line = line.replace(/\]\([^)\n]+\)/g, ']()');
    line = stripMetaCounterexampleQuotes(line);
    return line;
  });
}

/**
 * 零误报中文可读性 4 项硬检（保持 check-templates.mjs 100% 向后兼容）。
 */
export function checkChineseReadability(
  relPath,
  content,
  { isRegister = false, maxSentenceCjk = PRODUCT_MAX_SENTENCE_CJK } = {},
) {
  const violations = [];
  const body = String(content ?? '')
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/`[^`\n]+`/g, 'X');

  const forLexical = isRegister
    ? body.replace(/「[^」\n]*」/g, '「」').replace(/“[^”\n]*”/g, '“”')
    : body;

  const clicheMatch = forLexical.match(AI_CLICHE_RE);
  if (clicheMatch) {
    violations.push(`${relPath}: contains AI cliche "${clicheMatch[0]}"`);
  }
  const jargonMatch = forLexical.match(TEMPLATE_DEPRECATED_JARGON_RE);
  if (jargonMatch) {
    violations.push(`${relPath}: contains deprecated internal jargon "${jargonMatch[0]}"`);
  }

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('|') || line.startsWith('---')) continue;

    for (const pm of line.matchAll(/（([^（）\n]*)）/g)) {
      const parenCjk = countCjkChars(pm[1]);
      if (parenCjk > MAX_PAREN_CJK) {
        violations.push(
          `${relPath}: parenthesis has ${parenCjk} CJK chars (max ${MAX_PAREN_CJK}): （${pm[1].slice(0, 24)}...）`,
        );
      }
    }

    for (const seg of line.split(/[。！？]/)) {
      const cjk = countCjkChars(seg);
      if (cjk > maxSentenceCjk) {
        violations.push(
          `${relPath}: sentence has ${cjk} CJK chars (max ${maxSentenceCjk}): ${seg.trim().slice(0, 32)}...`,
        );
      }
    }
  }
  return violations;
}
