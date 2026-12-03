import { Spec, Validation } from '@cyclonedx/cyclonedx-library';
import { describe, expect, it } from 'vitest';
import {
  buildSbomJson,
  flattenInventory,
  serialNumberFromCommit,
  type BuildSbomInput,
} from '../../scripts/sbom-lib.mjs';

const COMMIT = '0123456789abcdef0123456789abcdef01234567';

const input: BuildSbomInput = {
  inventory: [
    {
      name: 'necroamp',
      version: '1.0.0-beta.1',
      dependencies: {
        zod: { from: 'zod', version: '4.6.7', path: '/x/zod' },
        '@scope/leaf': { from: '@scope/leaf', version: '1.2.3', path: '/x/leaf' },
        'react-dom': {
          from: 'react-dom',
          version: '19.3.1',
          path: '/x/react-dom',
          dependencies: {
            scheduler: { from: 'scheduler', version: '0.28.0', path: '/x/scheduler' },
          },
        },
      },
    },
  ],
  licenses: {
    MIT: [
      { name: 'zod', versions: ['4.6.7'], author: 'Colin McDonnell', homepage: 'https://zod.dev' },
      { name: 'react-dom', versions: ['19.3.1'] },
      { name: 'scheduler', versions: ['0.28.0'] },
    ],
    '(MIT OR Apache-2.0)': [{ name: '@scope/leaf', versions: ['1.2.3'] }],
  },
  app: { name: 'necroamp', version: '1.0.0-beta.1', license: 'MIT' },
  electron: { name: 'electron', version: '45.5.0', license: 'MIT' },
  commit: COMMIT,
  sourceDateEpoch: 1_700_000_000,
  toolVersion: '10.5.1',
};

describe('generate-sbom', () => {
  it('produces a CycloneDX 1.6 document that passes the strict schema validator', async () => {
    const json = buildSbomJson(input);
    const error = await new Validation.JsonStrictValidator(Spec.Version.v1dot6).validate(json);
    expect(error).toBeNull();
  });

  it('lists the production dependencies and the Electron runtime with npm purls', () => {
    const bom = JSON.parse(buildSbomJson(input)) as {
      metadata: { timestamp: string; component: { name: string } };
      components: { name: string; purl: string; type: string }[];
      dependencies: { ref: string; dependsOn?: string[] }[];
    };
    expect(bom.metadata.timestamp).toBe('2023-11-14T22:13:20.000Z');
    expect(bom.metadata.component.name).toBe('necroamp');
    const byName = new Map(bom.components.map((c) => [c.name, c]));
    expect([...byName.keys()].sort()).toEqual([
      '@scope/leaf',
      'electron',
      'react-dom',
      'scheduler',
      'zod',
    ]);
    expect(byName.get('electron')).toMatchObject({
      type: 'framework',
      purl: 'pkg:npm/electron@45.5.0',
    });
    expect(byName.get('@scope/leaf')?.purl).toBe('pkg:npm/%40scope/leaf@1.2.3');
    const root = bom.dependencies.find((d) => d.ref === 'pkg:npm/necroamp@1.0.0-beta.1');
    expect(root?.dependsOn).toContain('pkg:npm/electron@45.5.0');
    expect(root?.dependsOn).toContain('pkg:npm/zod@4.6.7');
    const reactDom = bom.dependencies.find((d) => d.ref === 'pkg:npm/react-dom@19.3.1');
    expect(reactDom?.dependsOn).toEqual(['pkg:npm/scheduler@0.28.0']);
  });

  it('is stable across runs and the serial number derives from the commit', () => {
    expect(buildSbomJson(input)).toBe(buildSbomJson(input));
    const serial = serialNumberFromCommit(COMMIT);
    expect(serial).toMatch(
      /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(JSON.parse(buildSbomJson(input)).serialNumber).toBe(serial);
    expect(serialNumberFromCommit('f'.repeat(40))).not.toBe(serial);
  });

  it('lists demo music tracks as CC0 data components with source URL and SHA-256', async () => {
    const demoTracks = [
      {
        id: 'the-world-fell-silent',
        title: 'The World Fell Silent',
        artist: 'Tsorthan Grove',
        sourceUrl: 'https://opengameart.org/content/the-world-fell-silent',
        licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        originalSha256: '913f08686683a064dfadaf5804927366f27db0d939d0f2201874f46a66dd2981',
        distributedFileName: '01-tsorthan-grove-the-world-fell-silent.flac',
        format: 'FLAC',
      },
      {
        id: 'second',
        title: 'Second',
        artist: 'Someone',
        sourceUrl: 'https://opengameart.org/content/second',
        licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        originalSha256: 'a'.repeat(64),
        distributedFileName: '02-someone-second.mp3',
        format: 'MP3',
      },
    ];
    const json = buildSbomJson({ ...input, demoTracks });
    expect(await new Validation.JsonStrictValidator(Spec.Version.v1dot6).validate(json)).toBeNull();
    const bom = JSON.parse(json) as {
      components: {
        type: string;
        name: string;
        'bom-ref': string;
        author?: string;
        licenses?: { license: { id: string } }[];
        hashes?: { alg: string; content: string }[];
        externalReferences?: { type: string; url: string }[];
      }[];
      dependencies: { ref: string; dependsOn?: string[] }[];
    };
    const data = bom.components.filter((c) => c.type === 'data');
    expect(data).toHaveLength(2);
    const first = data.find((c) => c['bom-ref'] === 'demo-music:the-world-fell-silent');
    expect(first?.author).toBe('Tsorthan Grove');
    expect(first?.licenses?.[0]?.license.id).toBe('CC0-1.0');
    expect(first?.hashes).toEqual([{ alg: 'SHA-256', content: demoTracks[0]?.originalSha256 }]);
    expect(first?.externalReferences?.map((r) => r.url)).toContain(demoTracks[0]?.sourceUrl);
    const root = bom.dependencies.find((d) => d.ref === 'pkg:npm/necroamp@1.0.0-beta.1');
    expect(root?.dependsOn).toContain('demo-music:second');
  });
  it('lists no data component when no demo tracks are given', () => {
    const bom = JSON.parse(buildSbomJson(input)) as { components: { type: string }[] };
    expect(bom.components.filter((c) => c.type === 'data')).toHaveLength(0);
  });
  it('flattens the pnpm tree into unique nodes', () => {
    const { nodes, roots } = flattenInventory(input.inventory);
    expect(nodes.size).toBe(4);
    expect(roots).toHaveLength(3);
  });
});
