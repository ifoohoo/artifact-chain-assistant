#!/usr/bin/env node
// @scenario S-01 @feature ACA1 @feature ACA33 @scenario S-167
// 模板目录完整性与正例/语域卡合规检查
import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AI_CLICHE_RE,
  HARDENED_ABSOLUTE_PATH_RE,
  MAX_PAREN_CJK,
  META_ECHO_RE,
  PRODUCT_MAX_SENTENCE_CJK,
  RUBRIC_MAX_CJK,
  STYLE_CARD_MAX_CJK,
  TECHNICAL_MAX_SENTENCE_CJK,
  TEMPLATE_DEPRECATED_JARGON_RE as DEPRECATED_JARGON_RE,
  checkChineseReadability,
  countCjkChars,
  estimateTokens,
  parseFrontmatter,
} from './lib/chinese-readability.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const templatesDir = join(root, 'templates');
const REQUIRED_FILES = ['starter.md', 'review-checklist.md'];
const CATALOG_FILES = [
  join(root, 'templates/extended/README.md'),
  join(root, 'EXTENDED-ARTIFACT-CATALOG.md'),
  join(root, 'EXTENDED-ARTIFACT-CATALOG.zh-CN.md'),
];

/** 判断路径是否为目录 */
async function isDir(path) {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

/** 获取目录下的子目录名列表 */
async function subdirs(path) {
  if (!(await isDir(path))) return [];
  const entries = await readdir(path, { withFileTypes: true });
  return entries.filter((e) => e.isDirectory()).map((e) => e.name);
}

/** 检查单个类型目录，返回缺失文件列表 */
async function checkTypeDir(dirPath) {
  const missing = [];
  for (const file of REQUIRED_FILES) {
    try {
      await stat(join(dirPath, file));
    } catch {
      missing.push(file);
    }
  }
  return missing;
}

// ── Professional skill family contract checks ──────────────────────────────

const PROFESSIONAL_ENTRY_FILES = ['SKILL.md', 'author/SKILL.md', 'review/SKILL.md', 'repair/SKILL.md'];
const PROFESSIONAL_REFERENCE_FILES = ['references/inspect.md', 'references/compose.md', 'references/validate.md'];

/**
 * Prohibited literal patterns (case-insensitive for first group).
 * Absolute path patterns are checked separately.
 */
const PROHIBITED_LITERALS = [
  /\bheimdall\b/i,
  /\btauri\b/i,
  /\bquick\s+check\b/i,
  /\bopen\s+core\b/i,
  /\bsqlite\b/i,
];
const ABSOLUTE_PATH_RE = /(?:^|\s)\/(?:Users|home|opt|var|tmp|etc)\b/;
const ECHO_STARTER_TYPES = ['scenario', 'feature', 'design'];

/**
 * Detect professional families under skills-src: a directory is a professional
 * family if it contains an `author/` subdirectory.
 */
async function discoverProfessionalFamilies(skillsSrcDir) {
  const families = [];
  const entries = await readdir(skillsSrcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const familyDir = join(skillsSrcDir, entry.name);
    try {
      await stat(join(familyDir, 'author'));
      families.push({ name: entry.name, dir: familyDir });
    } catch {
      // not a professional family
    }
  }
  return families;
}

/**
 * Recursively collect all .md files under a directory.
 */
async function collectMarkdownFiles(dir) {
  const files = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectMarkdownFiles(full));
    } else if (entry.name.endsWith('.md')) {
      files.push(full);
    }
  }
  return files;
}

/**
 * 校验 templates/_registers/*.md：写作规范卡 <= 750 汉字、盲审标准 <= 1800 汉字，
 * 且全量无绝对路径、无禁用字面量并通过 4 项中文可读性硬红线。
 */
export async function checkRegisterCards(targetTemplatesDir = templatesDir) {
  const violations = [];
  const registersDir = join(targetTemplatesDir, '_registers');
  if (!(await isDir(registersDir))) {
    violations.push('templates/_registers: directory is missing');
    return violations;
  }
  const files = await collectMarkdownFiles(registersDir);
  for (const filePath of files) {
    const relPath = relative(targetTemplatesDir, filePath);
    const content = await readFile(filePath, 'utf8');
    const fileName = filePath.split(/[/\\]/).pop() || '';
    const cjkTotal = countCjkChars(content);
    if (/rubric/i.test(fileName)) {
      if (cjkTotal > RUBRIC_MAX_CJK) {
        violations.push(`${relPath}: CJK char count ${cjkTotal} exceeds ${RUBRIC_MAX_CJK}`);
      }
    } else if (/style\.md$/i.test(fileName)) {
      if (cjkTotal > STYLE_CARD_MAX_CJK) {
        violations.push(`${relPath}: CJK char count ${cjkTotal} exceeds ${STYLE_CARD_MAX_CJK}`);
      }
    }
    if (HARDENED_ABSOLUTE_PATH_RE.test(content)) {
      violations.push(`${relPath}: contains absolute path`);
    }
    for (const pattern of PROHIBITED_LITERALS) {
      if (pattern.test(content)) {
        violations.push(`${relPath}: contains prohibited literal matching ${pattern}`);
      }
    }
    const maxSentenceCjk = /(?:technical|design|rubric)/i.test(fileName)
      ? TECHNICAL_MAX_SENTENCE_CJK
      : PRODUCT_MAX_SENTENCE_CJK;
    violations.push(...checkChineseReadability(relPath, content, { isRegister: true, maxSentenceCjk }));
  }
  return violations;
}

/**
 * 校验指定 core 类型的 starter.md 在剥离 HTML 注释后不含元指令回声句。
 */
export async function checkStarterNoEcho(
  targetTemplatesDir = templatesDir,
  types = ECHO_STARTER_TYPES,
) {
  const violations = [];
  for (const typeName of types) {
    const starterPath = join(targetTemplatesDir, 'core', typeName, 'starter.md');
    let content;
    try {
      content = await readFile(starterPath, 'utf8');
    } catch {
      violations.push(`core/${typeName}/starter.md: missing starter file`);
      continue;
    }
    const stripped = content.replace(/<!--[\s\S]*?-->/g, '');
    const m = stripped.match(META_ECHO_RE);
    if (m) {
      violations.push(`core/${typeName}/starter.md: contains meta-instruction echo "${m[0]}" outside HTML comments`);
    }
  }
  return violations;
}

/**
 * 递归扫描 templates 下全部 exemplar*.md，校验合规文头字段、绝对路径与禁用字面量。
 */
export async function checkExemplars(targetTemplatesDir = templatesDir) {
  const violations = [];
  const allMd = await collectMarkdownFiles(targetTemplatesDir);
  const exemplars = allMd.filter((p) => /^exemplar.*\.md$/i.test(p.split(/[/\\]/).pop() || ''));
  for (const filePath of exemplars) {
    const relPath = relative(targetTemplatesDir, filePath);
    const content = await readFile(filePath, 'utf8');
    const { raw, fields } = parseFrontmatter(content);
    if (raw === null) {
      violations.push(`${relPath}: missing YAML frontmatter`);
    } else {
      if (!fields.copyright_holder) {
        violations.push(`${relPath}: missing non-empty frontmatter field "copyright_holder"`);
      }
      if (!fields.origin) {
        violations.push(`${relPath}: missing non-empty frontmatter field "origin"`);
      }
      if (fields.license !== 'Apache-2.0') {
        violations.push(`${relPath}: frontmatter field "license" must equal "Apache-2.0" (got "${fields.license || ''}")`);
      }
    }
    if (HARDENED_ABSOLUTE_PATH_RE.test(content)) {
      violations.push(`${relPath}: contains absolute path`);
    }
    for (const pattern of PROHIBITED_LITERALS) {
      if (pattern.test(content)) {
        violations.push(`${relPath}: contains prohibited literal matching ${pattern}`);
      }
    }
    if (/\.zh-CN\.md$/i.test(filePath)) {
      const maxSentenceCjk = relPath.includes('design/')
        ? TECHNICAL_MAX_SENTENCE_CJK
        : PRODUCT_MAX_SENTENCE_CJK;
      violations.push(...checkChineseReadability(relPath, content, { isRegister: false, maxSentenceCjk }));
    }
  }
  return violations;
}

/**
 * Check professional family contract compliance.
 * Returns array of error strings.
 */
export async function checkProfessionalFamilies(skillsSrcDir) {
  const errors = [];
  const families = await discoverProfessionalFamilies(skillsSrcDir);

  for (const family of families) {
    // 1. Entry completeness
    for (const entry of PROFESSIONAL_ENTRY_FILES) {
      const entryPath = join(family.dir, entry);
      try {
        await stat(entryPath);
      } catch {
        errors.push(`family ${family.name}: missing required entry ${entry}`);
      }
    }

    // 1b. Internal reference completeness
    for (const ref of PROFESSIONAL_REFERENCE_FILES) {
      const refPath = join(family.dir, ref);
      try {
        await stat(refPath);
      } catch {
        errors.push(`family ${family.name}: missing required internal reference ${ref}`);
      }
    }

    // 2. Closed-loop keywords
    const readSafe = async (rel) => {
      try { return await readFile(join(family.dir, rel), 'utf8'); } catch { return ''; }
    };

    const authorContent = await readSafe('author/SKILL.md');
    const reviewContent = await readSafe('review/SKILL.md');
    const repairContent = await readSafe('repair/SKILL.md');

    // Default SKILL.md must contain routing keywords: author, review, repair
    const defaultContent = await readSafe('SKILL.md');
    if (defaultContent) {
      for (const kw of ['author', 'review', 'repair']) {
        if (!defaultContent.includes(kw)) {
          errors.push(`family ${family.name}/SKILL.md: missing routing keyword "${kw}"`);
        }
      }
    }

    // Author must contain: inspect, compose, validate, review (as steps)
    if (authorContent) {
      for (const kw of ['inspect', 'compose', 'validate', 'review']) {
        if (!authorContent.includes(kw)) {
          errors.push(`family ${family.name}/author: missing closed-loop keyword "${kw}"`);
        }
      }
    }

    // Review must contain: inspect, review, findings
    if (reviewContent) {
      for (const kw of ['inspect', 'review', 'findings']) {
        if (!reviewContent.includes(kw)) {
          errors.push(`family ${family.name}/review: missing closed-loop keyword "${kw}"`);
        }
      }
    }

    // Repair must contain: findings, repair, re-review
    if (repairContent) {
      for (const kw of ['findings', 'repair', 're-review']) {
        if (!repairContent.includes(kw)) {
          errors.push(`family ${family.name}/repair: missing closed-loop keyword "${kw}"`);
        }
      }
    }

    // Internal references: inspect.md must contain "inspect" and "config"
    //                     compose.md must contain "compose" and "frontmatter"
    //                     validate.md must contain "validate"
    const inspectRef = await readSafe('references/inspect.md');
    if (inspectRef) {
      for (const kw of ['inspect', 'config']) {
        if (!inspectRef.includes(kw)) {
          errors.push(`family ${family.name}/references/inspect.md: missing keyword "${kw}"`);
        }
      }
    }
    const composeRef = await readSafe('references/compose.md');
    if (composeRef) {
      for (const kw of ['compose', 'frontmatter']) {
        if (!composeRef.includes(kw)) {
          errors.push(`family ${family.name}/references/compose.md: missing keyword "${kw}"`);
        }
      }
    }
    const validateRef = await readSafe('references/validate.md');
    if (validateRef) {
      for (const kw of ['validate']) {
        if (!validateRef.includes(kw)) {
          errors.push(`family ${family.name}/references/validate.md: missing keyword "${kw}"`);
        }
      }
    }

    // 3. Prohibited literals in all family .md files
    const allFiles = await collectMarkdownFiles(family.dir);
    for (const filePath of allFiles) {
      const relPath = relative(root, filePath);
      const content = await readFile(filePath, 'utf8');
      for (const pattern of PROHIBITED_LITERALS) {
        if (pattern.test(content)) {
          errors.push(`${relPath}: contains prohibited literal matching ${pattern}`);
        }
      }
      if (ABSOLUTE_PATH_RE.test(content)) {
        errors.push(`${relPath}: contains absolute path`);
      }
    }

    // 4. References as non-entry: reference .md files must not have frontmatter
    const refsDir = join(family.dir, 'references');
    try {
      const refEntries = await readdir(refsDir, { withFileTypes: true });
      for (const ref of refEntries) {
        if (!ref.isFile() || !ref.name.endsWith('.md')) continue;
        const refContent = await readFile(join(refsDir, ref.name), 'utf8');
        if (refContent.startsWith('---')) {
          errors.push(
            `family ${family.name}/references/${ref.name}: reference file must not have frontmatter`
          );
        }
      }
    } catch {
      // no references dir — that's OK
    }

    // 5. Frontmatter shape: SKILL.md files must only have name + description
    for (const entry of PROFESSIONAL_ENTRY_FILES) {
      const entryPath = join(family.dir, entry);
      let content;
      try {
        content = await readFile(entryPath, 'utf8');
      } catch {
        continue; // already reported as missing
      }
      const { fields } = parseFrontmatter(content);
      const allowed = new Set(['name', 'description']);
      for (const key of Object.keys(fields)) {
        if (!allowed.has(key)) {
          errors.push(
            `family ${family.name}/${entry}: unexpected frontmatter field "${key}"`
          );
        }
      }
      // description must be third-person (should not start with first-person)
      if (fields.description && /^(I|We)\s/i.test(fields.description)) {
        errors.push(
          `family ${family.name}/${entry}: description must be third-person`
        );
      }
    }
  }

  return errors;
}

async function main() {
  const errors = [];
  const extendedTypes = [];

  for (const requiredRoot of ['core', 'extended']) {
    const path = join(templatesDir, requiredRoot);
    if (!(await isDir(path)) || (await subdirs(path)).length === 0) {
      errors.push({ type: `templates/${requiredRoot}`, missing: ['non-empty directory'] });
    }
  }

  // 1. core 目录：每个子目录即一个类型
  const coreDir = join(templatesDir, 'core');
  for (const typeName of await subdirs(coreDir)) {
    const missing = await checkTypeDir(join(coreDir, typeName));
    if (missing.length > 0) {
      errors.push({ type: `core/${typeName}`, missing });
    }
  }

  // 2. extended 目录：每类（contracts, domain, ops, governance, agent）下各有类型子目录
  const extendedDir = join(templatesDir, 'extended');
  for (const category of await subdirs(extendedDir)) {
    for (const typeName of await subdirs(join(extendedDir, category))) {
      extendedTypes.push(typeName);
      const missing = await checkTypeDir(join(extendedDir, category, typeName));
      if (missing.length > 0) {
        errors.push({ type: `extended/${category}/${typeName}`, missing });
      }
    }
  }

  for (const catalogFile of CATALOG_FILES) {
    let text = '';
    try {
      text = await readFile(catalogFile, 'utf8');
    } catch {
      errors.push({ type: catalogFile, missing: ['catalog file'] });
      continue;
    }
    for (const typeName of extendedTypes) {
      if (!text.includes(typeName)) {
        errors.push({ type: catalogFile, missing: [`catalog entry for ${typeName}`] });
      }
    }
  }

  const policyViolations = [
    ...(await checkRegisterCards(templatesDir)),
    ...(await checkStarterNoEcho(templatesDir)),
    ...(await checkExemplars(templatesDir)),
  ];

  if (errors.length > 0 || policyViolations.length > 0) {
    for (const err of errors) {
      console.error(
        `Template integrity violation: ${err.type} is missing ${err.missing.join(', ')}`
      );
    }
    if (errors.length > 0) {
      console.error(
        `\n${errors.length} type(s) have incomplete templates. ` +
          `Each type directory must contain: ${REQUIRED_FILES.join(', ')}`
      );
    }
    for (const msg of policyViolations) {
      console.error(`Template policy violation: ${msg}`);
    }
    process.exitCode = 1;
  } else {
    console.log(
      `Template integrity check passed: ${extendedTypes.length} extended type(s) have ` +
        'required files, catalog coverage, and register/starter/exemplar policy compliance.'
    );
  }
}

export {
  AI_CLICHE_RE,
  DEPRECATED_JARGON_RE,
  HARDENED_ABSOLUTE_PATH_RE,
  MAX_PAREN_CJK,
  META_ECHO_RE,
  PRODUCT_MAX_SENTENCE_CJK,
  RUBRIC_MAX_CJK,
  STYLE_CARD_MAX_CJK,
  TECHNICAL_MAX_SENTENCE_CJK,
  checkChineseReadability,
  countCjkChars,
  estimateTokens,
  parseFrontmatter,
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
