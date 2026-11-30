import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createSkinPreference } from '@main/skins/skin-preference';
import { validateSvg } from '@main/skins/svg-safety';
import {
  isSafeAssetPath,
  readSchemaVersion,
  skinIdSchema,
  skinManifestSchema,
  skinToCssVariables,
} from '@shared/skins';
import { makeManifest } from '@shared/skins/test-manifest';

// Skin Engine QA: property tests required by tech.md "Testing" (skin manifest validation: arbitrary
// input never throws and never allows path escape). Deterministic: fast-check runs with a fixed seed.
const RUNS = { numRuns: 300, seed: 20_260_101 } as const;
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const SAFE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4"/></svg>';

const jsonValue = fc.jsonValue();

describe('manifest schema', () => {
  it('the fixture manifest is valid (guard for the properties below)', () => {
    expect(skinManifestSchema.safeParse(makeManifest()).success).toBe(true);
  });

  it('never throws on arbitrary input and only accepts objects', () => {
    fc.assert(
      fc.property(fc.anything(), (input) => {
        const result = skinManifestSchema.safeParse(input);
        if (result.success) expect(typeof input).toBe('object');
      }),
      RUNS,
    );
    fc.assert(
      fc.property(jsonValue, (input) => {
        expect(() => readSchemaVersion(input)).not.toThrow();
        expect(() => skinManifestSchema.safeParse(input)).not.toThrow();
      }),
      RUNS,
    );
  });

  it('rejects any unknown top-level field added to a valid manifest', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }).filter((k) => !(k in makeManifest())),
        jsonValue,
        (key, value) => {
          const bad = { ...makeManifest(), [key]: value };
          expect(skinManifestSchema.safeParse(bad).success).toBe(false);
        },
      ),
      RUNS,
    );
  });

  it('rejects a changed or non-integer schemaVersion', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.integer().filter((n) => n !== 1),
          fc.double(),
          fc.string(),
          fc.constant(null),
        ),
        (version) => {
          expect(
            skinManifestSchema.safeParse({ ...makeManifest(), schemaVersion: version }).success,
          ).toBe(false);
        },
      ),
      RUNS,
    );
  });

  it('rejects every manifest whose asset path escapes the skin root', () => {
    const escapes = fc.oneof(
      fc.constantFrom(
        '../secret.svg',
        'assets/../../x.svg',
        '/etc/passwd',
        'C:\\Windows\\x.svg',
        '\\\\server\\share\\x.svg',
        'assets\\bg.svg',
        'assets/%2e%2e/x.svg',
        'assets/./bg.svg',
        'https://example.com/x.svg',
        'file:///x.svg',
        'assets/con.svg',
        'assets/bg.svg\u0000.png',
      ),
      fc
        .tuple(fc.constantFrom('..', '.', '', '%2e%2e'), fc.string({ maxLength: 8 }))
        .map(([a, b]) => `assets/${a}/${b}.svg`),
    );
    fc.assert(
      fc.property(escapes, (bad) => {
        const manifest = makeManifest();
        const mutated = {
          ...manifest,
          assets: { ...manifest.assets, bg: { path: bad, type: 'svg' } },
        };
        expect(skinManifestSchema.safeParse(mutated).success).toBe(false);
      }),
      RUNS,
    );
  });
});

describe('asset path confinement', () => {
  it('never throws for any input and accepts only strings', () => {
    fc.assert(
      fc.property(fc.anything(), (input) => {
        const verdict = isSafeAssetPath(input);
        if (verdict) expect(typeof input).toBe('string');
      }),
      RUNS,
    );
  });

  it('accepted paths are lower-case relative paths under assets/ with no traversal or separators of other kinds', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 140 }), (input) => {
        if (!isSafeAssetPath(input)) return;
        expect(input.startsWith('assets/')).toBe(true);
        expect(input.split('/')).not.toContain('..');
        expect(input.split('/')).not.toContain('.');
        expect(/[\\:%]/.test(input) || input.includes(String.fromCharCode(0))).toBe(false);
        expect(input).toBe(input.toLowerCase());
        expect(/\.(svg|png|webp|woff2)$/.test(input)).toBe(true);
      }),
      { ...RUNS, numRuns: 2000 },
    );
  });

  it('rejects any path that contains a traversal segment or a backslash, wherever it is inserted', () => {
    const segment = fc.stringMatching(/^[a-z0-9]{1,8}$/);
    fc.assert(
      fc.property(
        fc.array(segment, { maxLength: 3 }),
        fc.constantFrom('..', '.', '%2e%2e', 'a\\b'),
        fc.nat(3),
        (segments, bad, at) => {
          const parts = [...segments];
          parts.splice(Math.min(at, parts.length), 0, bad);
          expect(isSafeAssetPath(`assets/${parts.join('/')}/x.svg`)).toBe(false);
        },
      ),
      RUNS,
    );
  });

  it('accepts well-formed paths (guards against an over-strict validator)', () => {
    const segment = fc
      .stringMatching(/^[a-z][a-z0-9_-]{0,10}$/)
      .filter((s) => !/^(con|prn|aux|nul)$/.test(s));
    fc.assert(
      fc.property(
        fc.array(segment, { minLength: 1, maxLength: 3 }),
        fc.constantFrom('svg', 'png', 'webp', 'woff2'),
        (dirs, ext) => {
          expect(isSafeAssetPath(`assets/${dirs.join('/')}.${ext}`)).toBe(true);
        },
      ),
      RUNS,
    );
  });
});

describe('skin id', () => {
  it('never throws and accepts only lower-case kebab identifiers', () => {
    fc.assert(
      fc.property(fc.anything(), (input) => {
        const result = skinIdSchema.safeParse(input);
        if (result.success) {
          expect(String(result.data)).toMatch(/^[a-z0-9][a-z0-9-]*$/);
        }
      }),
      RUNS,
    );
  });
});

describe('css variable mapping', () => {
  it('only emits --na- variables and never lets an arbitrary asset URL into a url() value', () => {
    fc.assert(
      fc.property(
        fc.dictionary(fc.string({ maxLength: 12 }), fc.string({ maxLength: 60 })),
        (urls) => {
          const vars = skinToCssVariables(makeManifest(), urls);
          for (const [name, value] of Object.entries(vars)) {
            expect(name.startsWith('--na-')).toBe(true);
            for (const match of value.matchAll(/url\(([^)]*)\)/g)) {
              expect(match[1]).toMatch(/^"media:\/\/skin\/[0-9a-f-]+"$/);
            }
            expect(value).not.toMatch(/@import|javascript:|expression\(/i);
          }
        },
      ),
      RUNS,
    );
  });

  it('produces the same variables for the same input (deterministic)', () => {
    fc.assert(
      fc.property(fc.constant(null), () => {
        const a = skinToCssVariables(makeManifest(), {});
        const b = skinToCssVariables(makeManifest(), {});
        expect(a).toEqual(b);
      }),
      { numRuns: 5, seed: 1 },
    );
  });
});

describe('SVG safety validator', () => {
  it('accepts a minimal safe SVG (guard)', () => {
    expect(validateSvg(enc(SAFE_SVG)).ok).toBe(true);
  });

  it('never throws on arbitrary bytes and arbitrary text', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 512 }), (bytes) => {
        expect(() => validateSvg(bytes)).not.toThrow();
      }),
      RUNS,
    );
    fc.assert(
      fc.property(fc.string({ maxLength: 300 }), (text) => {
        expect(() =>
          validateSvg(enc(`<svg xmlns="http://www.w3.org/2000/svg">${text}</svg>`)),
        ).not.toThrow();
      }),
      RUNS,
    );
  });

  it('rejects active content injected into an otherwise safe SVG', () => {
    const payloads = fc.constantFrom(
      '<script>alert(1)</script>',
      '<foreignObject><div/></foreignObject>',
      '<rect width="1" height="1" onload="x()"/>',
      '<rect width="1" height="1" onclick="x()"/>',
      '<image href="https://example.com/a.png"/>',
      '<use href="https://example.com/a.svg#x"/>',
      '<a href="javascript:alert(1)"><rect width="1" height="1"/></a>',
      '<style>@import url(https://example.com/a.css);</style>',
      '<iframe src="x"/>',
      '<animate attributeName="href" to="javascript:x()"/>',
    );
    fc.assert(
      fc.property(payloads, (payload) => {
        const svg = SAFE_SVG.replace('</svg>', `${payload}</svg>`);
        expect(validateSvg(enc(svg)).ok).toBe(false);
      }),
      { numRuns: 50, seed: 3 },
    );
  });
});

describe('skin preference file', () => {
  const silent = { debug() {}, info() {}, warn() {}, error() {} } as never;
  it('returns a valid skin id or null for any stored content and never throws', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.string(),
          jsonValue.map((v) => JSON.stringify(v)),
        ),
        async (content) => {
          const pref = createSkinPreference({
            filePath: 'pref.json',
            log: silent,
            fs: {
              readFile: () => Promise.resolve(content),
              writeFile: () => Promise.resolve(),
              rename: () => Promise.resolve(),
              rm: () => Promise.resolve(),
            },
          });
          const loaded = await pref.load();
          expect(loaded === null || skinIdSchema.safeParse(loaded).success).toBe(true);
        },
      ),
      RUNS,
    );
  });

  it('round-trips any valid id through save then load', async () => {
    await fc.assert(
      fc.asyncProperty(fc.stringMatching(/^[a-z][a-z0-9-]{0,30}[a-z0-9]$/), async (id) => {
        let stored = '';
        const pref = createSkinPreference({
          filePath: 'pref.json',
          log: silent,
          fs: {
            readFile: () => Promise.resolve(stored),
            writeFile: (_p, data) => {
              stored = data;
              return Promise.resolve();
            },
            rename: () => Promise.resolve(),
            rm: () => Promise.resolve(),
          },
        });
        if (!skinIdSchema.safeParse(id).success) return;
        expect(await pref.save(id)).toBe(true);
        expect(await pref.load()).toBe(id);
      }),
      RUNS,
    );
  });

  it('a failing read (missing file) gives null', async () => {
    const pref = createSkinPreference({
      filePath: 'pref.json',
      log: silent,
      fs: {
        readFile: () => Promise.reject(Object.assign(new Error('x'), { code: 'ENOENT' })),
        writeFile: () => Promise.resolve(),
        rename: () => Promise.resolve(),
        rm: () => Promise.resolve(),
      },
    });
    expect(await pref.load()).toBeNull();
  });
});
