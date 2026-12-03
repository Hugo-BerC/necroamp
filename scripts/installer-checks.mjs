// Pure checks used by scripts/verify-installers.mjs (kept separate so they can be unit tested without an installer).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

/** Credential shapes that must never appear in the shipped application. */
export const SECRET_PATTERNS = [
  { name: 'private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'GitHub token (gh*_)', re: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { name: 'GitHub fine-grained token', re: /\bgithub_pat_[A-Za-z0-9_]{36,}\b/ },
  {
    name: 'client secret assignment',
    re: /client[_-]?secret["']?\s*[:=]\s*["'][A-Za-z0-9_-]{20,}["']/i,
  },
];

/** Returns the names of the secret patterns found in the text. */
export function findSecrets(text) {
  return SECRET_PATTERNS.filter((p) => p.re.test(text)).map((p) => p.name);
}

const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

/**
 * Checks an unpacked resources/demo-music directory against docs/demo-music/provenance.json.
 * Returns a list of problems; an empty list means the bundled demo music is complete and unaltered.
 */
export function checkDemoResources(demoDir, provenance) {
  const problems = [];
  if (!existsSync(demoDir)) return [`${demoDir} is missing`];
  for (const name of ['manifest.json', 'LICENSES.md', 'provenance.json', 'cover.png']) {
    if (!existsSync(path.join(demoDir, name))) problems.push(`${name} is missing`);
  }
  const manifestFile = path.join(demoDir, 'manifest.json');
  if (!existsSync(manifestFile)) return problems;
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  } catch {
    return [...problems, 'manifest.json is not valid JSON'];
  }
  const entries = Array.isArray(manifest.tracks) ? manifest.tracks : [];
  const expected = provenance.tracks;
  if (entries.length !== expected.length) {
    problems.push(`manifest lists ${entries.length} tracks, provenance lists ${expected.length}`);
  }
  for (const track of expected) {
    const entry = entries.find((e) => e.file === `tracks/${track.distributedFileName}`);
    if (entry === undefined) {
      problems.push(`manifest does not list ${track.distributedFileName}`);
      continue;
    }
    if (entry.sha256 !== track.originalSha256) {
      problems.push(`manifest sha256 for ${track.distributedFileName} differs from provenance`);
    }
    const file = path.join(demoDir, 'tracks', track.distributedFileName);
    if (!existsSync(file)) {
      problems.push(`${track.distributedFileName} is missing`);
    } else if (sha256File(file) !== track.originalSha256) {
      problems.push(`${track.distributedFileName} does not match its recorded SHA-256`);
    }
  }
  const tracksDir = path.join(demoDir, 'tracks');
  if (existsSync(tracksDir)) {
    const known = new Set(expected.map((t) => t.distributedFileName));
    for (const name of readdirSync(tracksDir)) {
      if (!known.has(name)) problems.push(`unexpected file tracks/${name}`);
    }
  }
  return problems;
}
