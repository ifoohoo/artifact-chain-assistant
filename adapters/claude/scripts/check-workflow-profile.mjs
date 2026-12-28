#!/usr/bin/env node
// @feature ACA17
// @feature ACA31
// @scenario S-51
// @scenario S-53
// @scenario S-54
// @scenario S-165
// @decision D-ACA-17
// @decision D-ACA-39
// Thin CLI wrapper. scripts/lib/workflow-profile.mjs is the single resolver.
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildCheckerOutput } from './lib/workflow-profile.mjs';
import { checkAdoptionReadiness } from './lib/adoption-readiness.mjs';

export { checkAdoptionReadiness };

export async function checkWorkflowProfile({ root = process.cwd(), action = 'review', domain, profilePath, target, phase = 'draft', now } = {}) {
  const projectRoot = resolve(root);
  const checker = await buildCheckerOutput({
    root: projectRoot,
    profilePath,
    intent: action,
    domain,
    target,
    runValidatorCommands: phase !== 'draft',
    phase,
    now,
  });
  return {
    ...checker,
    root: projectRoot,
    action,
    domain,
    profile: checker.profile_path,
    worker: checker.worker_path ? checker.worker_path.split('/').slice(-2, -1)[0] : null,
    dry_run: phase === 'draft',
    ...(phase !== 'draft' ? { phase } : {}),
  };
}

const isMain = (() => {
  if (!process.argv[1]) return false;
  if (import.meta.url === pathToFileURL(process.argv[1]).href) return true;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
})();
if (isMain) {
  const args = process.argv.slice(2);
  const value = flag => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : undefined;
  };
  if (args.includes('--help')) {
    console.log('Usage:\n  node check-workflow-profile.mjs --root <path> --action <generate|review|repair|audit|batch> --domain <type> [--profile <json|yaml>] [--target <path>] [--phase draft|handoff|execute] [--format json|text]\n  node check-workflow-profile.mjs --root <path> --project-shape <cli-library|web|desktop|skill-plugin> --adoption-stage <initial|legacy-backfill|daily-iteration> [--types <type,...>] [--profile <json|yaml>] [--format json|text]');
    process.exit(0);
  }
  let result;
  let requestedPhase = 'draft';
  try {
    const phaseFlags = args.filter(arg => arg === '--phase' || arg.startsWith('--phase='));
    if (phaseFlags.length > 1) throw new Error('Duplicate phase argument');
    if (phaseFlags.length) {
      requestedPhase = phaseFlags[0] === '--phase' ? value('--phase') : phaseFlags[0].slice('--phase='.length);
      if (!['draft', 'handoff', 'execute'].includes(requestedPhase)) throw new Error('phase requires draft, handoff or execute');
    }
    if (requestedPhase !== 'draft' && (value('--project-shape') || value('--adoption-stage'))) throw new Error('Formal phase cannot use the read-only adoption discovery branch');
    result = value('--project-shape') || value('--adoption-stage')
      ? await checkAdoptionReadiness({
          root: value('--root') ?? process.cwd(),
          projectShape: value('--project-shape'),
          adoptionStage: value('--adoption-stage'),
          profilePath: value('--profile'),
          selectedTypes: (value('--types') ?? '').split(',').map(item => item.trim()).filter(Boolean),
        })
      : await checkWorkflowProfile({
          root: value('--root') ?? process.cwd(),
          action: value('--action') ?? 'review',
          domain: value('--domain'),
          profilePath: value('--profile'),
          target: value('--target'),
          phase: requestedPhase,
        });
  } catch (error) {
    result = {
      status: 'BLOCKED', schema: null, profile_path: null, execution_mode: null,
      worker_path: null, checklist_paths: [], validators: [], template_paths: [],
      applied_waivers: [],
      diagnostics: [`Checker failed closed: ${error.message}`],
      next: 'Fix the malformed or unsafe profile and run this check again.',
      root: resolve(value('--root') ?? process.cwd()),
      action: value('--action') ?? 'review', domain: value('--domain'), profile: null,
      worker: null, dry_run: true,
    };
  }
  if ((value('--format') ?? 'json') === 'text') {
    const subject = result.project_shape
      ? `${result.project_shape}/${result.adoption_stage}`
      : `${result.action}/${result.domain ?? '(missing)'}`;
    console.log(`${result.status}: ${subject}`);
    if (result.artifacts) {
      for (const item of result.artifacts) {
        console.log(`- ${item.type}: registered=${item.registration.ready} template=${item.template.ready} generate=${item.methods.generate.status} review=${item.methods.review.status}`);
        for (const gap of item.gaps) console.log(`  gap: ${gap}`);
      }
    }
    for (const item of result.diagnostics) console.log(`- ${item}`);
    console.log(`Next: ${result.next}`);
  } else {
    console.log(JSON.stringify(result, null, 2));
  }
  process.exit(result.status === 'OK' ? 0 : 2);
}
