import { afterAll, describe, expect, it, vi } from 'vitest';
import { createGithubService } from './github-service';

/**
 * LIVE smoke test against the public Hugo-BerC/necroamp repository. Skipped unless
 * NECROGIT_LIVE=1, so the default suite stays offline and deterministic. No token is used.
 */
const live = process.env['NECROGIT_LIVE'] === '1';
const id = (): string => crypto.randomUUID();

describe.skipIf(!live)('NecroGit live smoke (public repository, unauthenticated)', () => {
  // Opt-in only: lift the offline guard for this file, restore it afterwards.
  vi.unstubAllGlobals();
  const service = createGithubService({ fetch: globalThis.fetch, clientId: null });
  afterAll(() => {
    const blocked = (): never => {
      throw new Error('Network access is blocked in tests.');
    };
    for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource']) {
      vi.stubGlobal(name, blocked);
    }
  });
  const loc = { owner: 'Hugo-BerC', repo: 'necroamp', ref: 'main' } as const;

  it('lists nested directories and opens a source file', async () => {
    const root = await service.listDir({ requestId: id(), scope: 'dir:root', ...loc, path: '' });
    expect(root.ok, JSON.stringify(root)).toBe(true);
    const nested = await service.listDir({
      requestId: id(),
      scope: 'dir:src_main:1a2b',
      ...loc,
      path: 'src/main',
    });
    expect(nested.ok, JSON.stringify(nested)).toBe(true);
    if (!nested.ok) return;
    const file = nested.data.entries.find((entry) => entry.type === 'file');
    expect(file).toBeDefined();
    if (file === undefined) return;
    const content = await service.getFile({
      requestId: id(),
      scope: 'file',
      ...loc,
      path: file.path,
    });
    expect(content.ok && content.data.kind, JSON.stringify(content)).toBe('text');
  }, 30_000);
});
