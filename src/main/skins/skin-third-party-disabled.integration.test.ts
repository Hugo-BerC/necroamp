import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IPC_CHANNELS,
  IPC_EVENT_CHANNELS,
  skinSummarySchema,
  skinsSetActiveRequestSchema,
} from '@shared/ipc';
import { skinManifestSchema, type SkinManifest } from '@shared/skins';
import type { SkinFs } from './asset-files';
import { FOUNDATION_MANIFEST } from './foundation-manifest';
import { createSkinPreference } from './skin-preference';
import { resolveSkinRoots } from './skin-roots';
import { createSkinService } from './skin-service';
import { createSkinTokenStore } from './skin-tokens';

// Task 7 regression: third-party skin discovery and loading stay disabled and cannot be switched
// on by untrusted configuration. Sources checked: renderer input (IPC), persisted preferences,
// environment variables, manifest content. Authority: ADR 0008 item 2, docs/security/
// skin-engine-review.md and skin-engine-recheck.md (SK-02..SK-07 are mandatory before any
// third-party root). Offline and deterministic: temporary directories only.

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const SVG_OK = `<svg ${NS} viewBox="0 0 8 8"><rect width="8" height="8"/></svg>`;
const PNG = (() => {
  const bytes = new Uint8Array(40);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  bytes.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8);
  new DataView(bytes.buffer).setUint32(16, 10);
  new DataView(bytes.buffer).setUint32(20, 10);
  return bytes;
})();

function manifest(id: string): SkinManifest {
  const m = structuredClone(FOUNDATION_MANIFEST);
  m.id = id;
  m.name = id;
  m.assets = {
    bg: { path: 'assets/bg.svg', type: 'svg' },
    tex: { path: 'assets/tex.png', type: 'png' },
  };
  m.preview = 'tex';
  m.surfaces['app'] = {
    layers: [{ asset: 'bg', size: 'cover', position: 'center', opacity: 1, blend: 'normal' }],
    shadow: 'none',
  };
  return m;
}

async function writeSkin(parent: string, id: string): Promise<void> {
  const dir = path.join(parent, id);
  await fs.mkdir(path.join(dir, 'assets'), { recursive: true });
  await fs.writeFile(path.join(dir, 'skin.json'), JSON.stringify(manifest(id)));
  await fs.writeFile(path.join(dir, 'assets', 'bg.svg'), SVG_OK);
  await fs.writeFile(path.join(dir, 'assets', 'tex.png'), PNG);
}

const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
let base: string;
let builtin: string;
let userData: string;
let touched: string[];

function spyFs(): SkinFs {
  const note = (p: string): string => {
    touched.push(path.resolve(p));
    return p;
  };
  return {
    lstat: (p) => fs.lstat(note(p)),
    realpath: (p) => fs.realpath(note(p)),
    readdir: (p) => fs.readdir(note(p)),
    readFile: (p) => fs.readFile(note(p)),
  };
}

function build(prefFile: string) {
  const save = vi.fn(() => Promise.resolve(true));
  const real = createSkinPreference({
    fs: {
      readFile: (p) => fs.readFile(p, 'utf8'),
      writeFile: (p, d) => fs.writeFile(p, d, 'utf8'),
      rename: (a, b) => fs.rename(a, b),
      rm: (p) => fs.rm(p, { force: true }),
    },
    filePath: prefFile,
    log,
  });
  const service = createSkinService({
    fs: spyFs(),
    pathApi: path,
    roots: [builtin],
    preference: { load: () => real.load(), save },
    tokens: createSkinTokenStore(),
    log,
  });
  return { service, save };
}

beforeEach(async () => {
  // realpath: on macOS tmpdir() is under the /var -> /private/var symlink and the service reports real paths.
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'necroamp-tp-')));
  builtin = path.join(base, 'resources', 'skins');
  userData = path.join(base, 'userData');
  touched = [];
  await fs.mkdir(builtin, { recursive: true });
  await fs.mkdir(userData, { recursive: true });
  vi.clearAllMocks();
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await fs.rm(base, { recursive: true, force: true });
});

const underBuiltin = (p: string): boolean =>
  p === builtin || p.startsWith(builtin + path.sep) || p === path.dirname(builtin);

function expectOnlyBuiltinTouched(): void {
  expect(touched.length).toBeGreaterThan(0);
  expect(touched.every(underBuiltin)).toBe(true);
  expect(touched.some((p) => p.startsWith(userData))).toBe(false);
}

describe('skin roots', () => {
  it('always resolves to at most one built-in root, whatever the inputs are', () => {
    fc.assert(
      fc.property(
        fc.boolean(),
        fc.string(),
        fc.option(fc.string(), { nil: undefined }),
        (isPackaged, appPath, resourcesPath) => {
          const roots = resolveSkinRoots({ isPackaged, appPath, resourcesPath, join: path.join });
          expect(roots.length).toBeLessThanOrEqual(1);
          const expected = isPackaged
            ? resourcesPath === undefined || resourcesPath === ''
              ? []
              : [path.join(resourcesPath, 'skins')]
            : [path.join(appPath, 'skins')];
          expect(roots).toEqual(expected);
        },
      ),
      { numRuns: 200, seed: 20261129 },
    );
  });

  it('does not read the environment: hostile variables change nothing', () => {
    const inputs = {
      isPackaged: true,
      appPath: path.join(base, 'app'),
      resourcesPath: path.join(base, 'resources'),
      join: path.join,
    };
    const before = resolveSkinRoots(inputs);
    for (const name of [
      'NECROAMP_SKINS',
      'NECROAMP_SKIN_DIR',
      'NECROAMP_SKIN_ROOTS',
      'NECROAMP_THIRD_PARTY_SKINS',
      'SKINS_DIR',
      'SKIN_PATH',
    ]) {
      vi.stubEnv(name, path.join(base, 'evil'));
    }
    expect(resolveSkinRoots(inputs)).toEqual(before);
  });

  it('ignores appPath when packaged, so a user-writable app path adds no root', () => {
    expect(
      resolveSkinRoots({
        isPackaged: true,
        appPath: path.join(userData, 'skins'),
        resourcesPath: builtin,
        join: path.join,
      }),
    ).toEqual([path.join(builtin, 'skins')]);
  });
});

describe('source guards', () => {
  const skinsDir = path.resolve(__dirname);
  const production = readdirSync(skinsDir).filter(
    (n) => n.endsWith('.ts') && !n.includes('.test.'),
  );

  it('no production module under src/main/skins reads process.env', () => {
    expect(production.length).toBeGreaterThan(5);
    for (const name of production) {
      const text = readFileSync(path.join(skinsDir, name), 'utf8');
      expect(text, name).not.toMatch(/process\.env|import\.meta\.env/);
    }
  });

  it('main/index.ts feeds the skin service roots only from resolveSkinRoots and reads no skin env', () => {
    const text = readFileSync(path.resolve(skinsDir, '..', 'index.ts'), 'utf8');
    const rootsUses = text.match(/roots:\s*[^\n]+/g) ?? [];
    expect(rootsUses).toEqual(['roots: resolveSkinRoots({']);
    const envReads = [...text.matchAll(/process\.env\[?\.?([A-Za-z_'"]+)/g)].map((m) => m[1]);
    for (const read of envReads) expect(read ?? '').not.toMatch(/SKIN/i);
  });

  it('only the allow-listed main modules read the environment, and never a skin variable', () => {
    const mainDir = path.resolve(skinsDir, '..');
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.ts') && !entry.name.includes('.test.')) files.push(full);
      }
    };
    walk(mainDir);
    expect(files.length).toBeGreaterThan(10);
    const envForms =
      /process\s*(?:\.|\[\s*['"])\s*env|import\.meta\.env|\{[^}]*\benv\b[^}]*\}\s*=\s*process\b|from\s+['"](?:node:)?process['"]/;
    const allowed = new Set([path.join(mainDir, 'index.ts')]);
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      if (!envForms.test(text)) continue;
      expect(allowed.has(file), file).toBe(true);
      const reads = [...text.matchAll(/process\s*\.\s*env\s*(?:\.\s*|\[\s*)([A-Za-z_0-9.]+)/g)].map(
        (m) => m[1] ?? '',
      );
      for (const read of reads) expect(read, file).not.toMatch(/SKIN|THIRD_?PARTY|ROOT/i);
      // Passing the whole environment object is allowed only to the load-target resolver.
      expect(text.match(/process\.env(?![\s.[])/g)?.length ?? 0, file).toBeLessThanOrEqual(1);
    }
  });

  it('every createSkinService call in production source passes roots from resolveSkinRoots', () => {
    const mainDir = path.resolve(skinsDir, '..');
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.ts') && !entry.name.includes('.test.')) files.push(full);
      }
    };
    walk(mainDir);
    let calls = 0;
    for (const file of files) {
      if (path.basename(file) === 'skin-service.ts') continue;
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/createSkinService\(/g)) {
        calls += 1;
        const window = text.slice(match.index, match.index + 600);
        expect(window, file).toMatch(/roots:\s*resolveSkinRoots\(/);
      }
    }
    expect(calls).toBeGreaterThanOrEqual(1);
  });

  it('no skin module scans userData or any directory other than the roots it is given', () => {
    for (const name of production) {
      const text = readFileSync(path.join(skinsDir, name), 'utf8');
      expect(text, name).not.toMatch(/getPath\(|homedir|tmpdir/);
    }
  });
});

describe('positive controls (the hostile cases fail for the intended reason)', () => {
  it('a clean manifest parses and a clean skin scans as ok', async () => {
    expect(skinManifestSchema.safeParse(manifest('alpha')).success).toBe(true);
    await writeSkin(builtin, 'alpha');
    const { service } = build(path.join(userData, 'skin-preference.json'));
    await service.initialize();
    expect(service.list().skins.find((s) => s.id === 'alpha')).toMatchObject({ status: 'ok' });
  });

  it('a clean preference file makes the built-in skin active', async () => {
    await writeSkin(builtin, 'alpha');
    const prefFile = path.join(userData, 'skin-preference.json');
    await fs.writeFile(prefFile, JSON.stringify({ schemaVersion: 1, skinId: 'alpha' }));
    const { service } = build(prefFile);
    await service.initialize();
    expect(service.getActive().activeId).toBe('alpha');
  });
});

describe('persisted preference', () => {
  it('cannot add a root or point at a path: extra keys make the file corrupt and Foundation stays active', async () => {
    await writeSkin(builtin, 'alpha');
    await writeSkin(path.join(userData, 'skins'), 'thirdparty');
    const prefFile = path.join(userData, 'skin-preference.json');
    for (const body of [
      { schemaVersion: 1, skinId: 'alpha', roots: [path.join(userData, 'skins')] },
      { schemaVersion: 1, skinId: 'alpha', root: path.join(userData, 'skins') },
      { schemaVersion: 1, skinId: 'alpha', thirdParty: true },
      { schemaVersion: 1, skinId: 'alpha', origin: 'third-party' },
    ]) {
      await fs.writeFile(prefFile, JSON.stringify(body));
      touched = [];
      const { service } = build(prefFile);
      await service.initialize();
      expect(service.getActive().activeId).toBe('foundation');
      expectOnlyBuiltinTouched();
    }
  });

  it('a stored id naming a skin that exists only outside the built-in root is reported missing', async () => {
    await writeSkin(builtin, 'alpha');
    await writeSkin(path.join(userData, 'skins'), 'thirdparty');
    const prefFile = path.join(userData, 'skin-preference.json');
    await fs.writeFile(prefFile, JSON.stringify({ schemaVersion: 1, skinId: 'thirdparty' }));
    const { service } = build(prefFile);
    await service.initialize();
    expect(service.getActive()).toMatchObject({
      activeId: 'foundation',
      requestedId: 'thirdparty',
      fallbackReason: 'missing',
    });
    expect(service.list().skins.map((s) => s.id)).toEqual(['foundation', 'alpha']);
    expectOnlyBuiltinTouched();
  });

  it.each([
    '../thirdparty',
    '..\\thirdparty',
    'C:\\skins\\thirdparty',
    '/etc/skins/thirdparty',
    'https://example.com/skin',
    'file:///tmp/skin',
    '',
  ])('a stored path-like id %j is rejected without touching the file system', async (skinId) => {
    const prefFile = path.join(userData, 'skin-preference.json');
    await fs.writeFile(prefFile, JSON.stringify({ schemaVersion: 1, skinId }));
    const { service } = build(prefFile);
    await service.initialize();
    expect(service.getActive().activeId).toBe('foundation');
    expectOnlyBuiltinTouched();
  });
});

describe('manifest content', () => {
  it.each([
    'origin',
    'root',
    'roots',
    'trusted',
    'thirdParty',
    'enableThirdParty',
    'allowScripts',
    'scripts',
    'script',
    'include',
    'extends',
    'import',
    'remote',
    'url',
  ])('a manifest carrying the key %s is rejected', (key) => {
    const hostile: unknown = {
      ...manifest('alpha'),
      [key]: key === 'origin' ? 'third-party' : true,
    };
    expect(skinManifestSchema.safeParse(hostile).success).toBe(false);
  });

  it('a skin whose manifest claims an unknown schemaVersion or foreign origin is never selectable', async () => {
    await fs.mkdir(path.join(builtin, 'beta'), { recursive: true });
    await fs.writeFile(
      path.join(builtin, 'beta', 'skin.json'),
      JSON.stringify({ ...manifest('beta'), origin: 'third-party', roots: ['/x'] }),
    );
    const { service, save } = build(path.join(userData, 'skin-preference.json'));
    await service.initialize();
    expect(await service.setActive('beta', 'renderer')).toEqual({
      applied: false,
      reason: 'invalid',
    });
    expect(save).not.toHaveBeenCalled();
    expect(service.getActive().activeId).toBe('foundation');
  });

  it('a built-in skin declaring schemaVersion 2 is incompatible and never selectable', async () => {
    await fs.mkdir(path.join(builtin, 'gamma'), { recursive: true });
    await fs.writeFile(
      path.join(builtin, 'gamma', 'skin.json'),
      JSON.stringify({ ...manifest('gamma'), schemaVersion: 2 }),
    );
    const { service, save } = build(path.join(userData, 'skin-preference.json'));
    await service.initialize();
    expect(service.list().skins.find((s) => s.id === 'gamma')).toMatchObject({
      status: 'incompatible',
    });
    expect(await service.setActive('gamma', 'renderer')).toEqual({
      applied: false,
      reason: 'incompatible',
    });
    expect(save).not.toHaveBeenCalled();
    expect(service.getActive().activeId).toBe('foundation');
  });
});

describe('renderer input over IPC', () => {
  it('exposes no channel that scans, installs, imports or adds a skin root', () => {
    const names = [...Object.values(IPC_CHANNELS), ...Object.values(IPC_EVENT_CHANNELS)].filter(
      (name) => name.startsWith('skins:'),
    );
    expect(names.sort()).toEqual([
      'skins:changed',
      'skins:get-active',
      'skins:list',
      'skins:set-active',
    ]);
    for (const name of Object.values(IPC_CHANNELS)) {
      expect(name).not.toMatch(/install|import|scan|add-root|root|enable|third/i);
    }
  });

  it('summaries can only claim an embedded or built-in origin', () => {
    const summary = {
      id: 'alpha',
      name: 'Alpha',
      version: '1.0.0',
      author: 'A',
      description: 'd',
      origin: 'third-party',
      status: 'ok',
      errorCodes: [],
    };
    expect(skinSummarySchema.safeParse(summary).success).toBe(false);
    expect(skinSummarySchema.safeParse({ ...summary, origin: 'builtin' }).success).toBe(true);
  });

  it('set-active accepts a bare id only: paths, URLs and extra keys are refused', () => {
    for (const bad of [
      [{ skinId: 'alpha', root: userData }],
      [{ skinId: 'alpha', thirdParty: true }],
      [{ skinId: '../alpha' }],
      [{ skinId: 'C:\\skins\\alpha' }],
      [{ skinId: 'https://example.com/a' }],
      [{ path: userData }],
      [{ skinId: 'alpha' }, { extra: 1 }],
      [],
      [null],
    ]) {
      expect(skinsSetActiveRequestSchema.safeParse(bad).success).toBe(false);
    }
    expect(skinsSetActiveRequestSchema.safeParse([{ skinId: 'alpha' }]).success).toBe(true);
  });

  it('the service refuses any id the built-in scan did not register and never persists it', async () => {
    await writeSkin(builtin, 'alpha');
    await writeSkin(path.join(userData, 'skins'), 'thirdparty');
    const { service, save } = build(path.join(userData, 'skin-preference.json'));
    await service.initialize();
    await fc.assert(
      fc.asyncProperty(fc.string({ maxLength: 40 }), async (candidate) => {
        fc.pre(candidate !== 'alpha' && candidate !== 'foundation');
        const result = await service.setActive(candidate, 'renderer');
        expect(result).toEqual({ applied: false, reason: 'unknown-skin' });
      }),
      { numRuns: 100, seed: 20261129 },
    );
    expect(await service.setActive('thirdparty', 'renderer')).toEqual({
      applied: false,
      reason: 'unknown-skin',
    });
    expect(save).not.toHaveBeenCalled();
    expect(service.getActive().activeId).toBe('foundation');
    expectOnlyBuiltinTouched();
  });
});
