#!/usr/bin/env node
// Bounded, read-only Kiro CLI review. Optional: ordinary CI never calls this.
// Usage: node scripts/kiro-review.mjs [release|security|packaging]
// Auth: `kiro-cli login` (stored login) or KIRO_API_KEY in the environment. Nothing is stored here.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const PROMPTS = {
  release:
    'Review release readiness of this repository (package.json build config, .github/workflows, docs/release). List concrete blocking issues with file paths. Do not modify files.',
  security:
    'Review Electron security of src/main, src/preload and the build config in package.json: sandbox, contextIsolation, IPC sender validation, protocols, fuses, CSP. List concrete findings with file paths. Do not modify files.',
  packaging:
    'Validate the electron-builder config in package.json: files excluded from the package (test fixtures, wasm-media-encoders, .agents, docs), skins included as extraResources, asar and fuses. List concrete issues. Do not modify files.',
};

const kind = process.argv[2] ?? 'release';
const prompt = PROMPTS[kind];
if (!prompt) {
  console.error(`Unknown review "${kind}". Use: ${Object.keys(PROMPTS).join(', ')}`);
  process.exit(2);
}

// Read-only tools only. No write, delete or shell tools are trusted.
const args = [
  'chat',
  '--v3',
  '--no-interactive',
  '--trust-tools=read_file,grep_search',
  '--output-format',
  'stream-json',
  prompt,
];

// Hard wall-clock limit bounds credit use. Override with KIRO_REVIEW_TIMEOUT_MS.
const timeout = Number(process.env.KIRO_REVIEW_TIMEOUT_MS ?? 600_000);
const result = spawnSync('kiro-cli', args, { encoding: 'utf8', timeout, shell: false });

if (result.error) {
  console.error(`kiro-cli failed to run: ${result.error.message}`);
  process.exit(3);
}

mkdirSync('.agents/kiro-review', { recursive: true });
const out = `.agents/kiro-review/${kind}-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`;
writeFileSync(out, result.stdout ?? '');
console.log(`exit=${result.status} output=${out}`);
if (result.stderr) console.error(result.stderr.slice(0, 2000));
process.exit(result.status ?? 1);
