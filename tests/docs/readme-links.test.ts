import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Every relative link and image path in README.md must resolve to a file or directory in the repository.
const ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const README = readFileSync(path.join(ROOT, 'README.md'), 'utf8');

function relativeTargets(markdown: string): string[] {
  // Fenced code blocks hold commands, not links.
  const text = markdown.replace(/```[\s\S]*?```/g, '');
  const targets: string[] = [];
  for (const match of text.matchAll(/!?\[[^\]]*\]\(\s*(<[^>]+>|[^)\s]+)(?:\s+"[^"]*")?\s*\)/g)) {
    targets.push((match[1] ?? '').replace(/^<|>$/g, ''));
  }
  for (const match of text.matchAll(/<img\s[^>]*src="([^"]+)"/g)) targets.push(match[1] ?? '');
  return targets.filter((t) => t !== '' && !/^([a-z][a-z0-9+.-]*:|#)/i.test(t));
}

describe('README.md relative links and images', () => {
  const targets = relativeTargets(README);

  it('finds relative targets to check', () => {
    expect(targets.length).toBeGreaterThan(10);
  });

  it('resolves every relative target inside the repository', () => {
    const missing: string[] = [];
    for (const target of targets) {
      const clean = decodeURIComponent(target.split('#')[0] ?? '').split('?')[0] ?? '';
      const resolved = path.resolve(ROOT, clean);
      const inside = resolved === ROOT || resolved.startsWith(ROOT + path.sep);
      if (!inside || !existsSync(resolved)) missing.push(target);
    }
    expect(missing).toEqual([]);
  });

  it('references the five skin screenshots and the NecroGit screenshots', () => {
    for (const name of [
      'foundation',
      'analog-1984',
      'morgul-revenant',
      'biomechanical-nightmare',
      'necrotic-laboratory',
      'necrogit-search',
      'necrogit-repository',
      'necrogit-source',
    ]) {
      expect(README).toContain(`docs/screenshots/readme/${name}.png`);
    }
  });
});
