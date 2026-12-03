import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Production packaging security config (electron-builder `build` field in package.json). These
 * tests pin the release-security settings so a later edit cannot silently weaken them.
 */
interface BuildConfig {
  readonly asar?: unknown;
  readonly publish?: unknown;
  readonly files?: readonly string[];
  readonly extraResources?: readonly { from: string; to: string }[];
  readonly electronFuses?: Readonly<Record<string, unknown>>;
  readonly mac?: Readonly<Record<string, unknown>>;
  readonly nsis?: Readonly<Record<string, unknown>>;
}

interface PackageJson {
  readonly version: string;
  readonly main: string;
  readonly scripts: Readonly<Record<string, string>>;
  readonly build: BuildConfig;
}

const pkg = JSON.parse(
  readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
) as PackageJson;
const build = pkg.build;

describe('packaging security config', () => {
  it('packages the app into an ASAR archive and never publishes', () => {
    expect(build.asar).toBe(true);
    expect(build.publish).toBeNull();
    expect(pkg.scripts['package']).toContain('--publish never');
    for (const body of Object.values(pkg.scripts)) {
      expect(body).not.toMatch(/--publish\s+(always|onTag|onTagOrDraft)|\bgh\b|\bcurl\b/);
    }
  });

  it('flips the Electron fuses required for a production build', () => {
    expect(build.electronFuses).toEqual({
      runAsNode: false,
      enableCookieEncryption: true,
      enableNodeOptionsEnvironmentVariable: false,
      enableNodeCliInspectArguments: false,
      enableEmbeddedAsarIntegrityValidation: true,
      onlyLoadAppFromAsar: true,
      loadBrowserProcessSpecificV8Snapshot: false,
      grantFileProtocolExtraPrivileges: false,
      resetAdHocDarwinSignature: true,
    });
  });

  it('ships only built output and the one runtime package main requires', () => {
    expect(pkg.main).toBe('./out/main/index.js');
    expect(build.files).toEqual([
      'out/**/*',
      'package.json',
      '!**/*.map',
      '!node_modules/**/*',
      'node_modules/zod/**/*',
      '!node_modules/zod/src/**/*',
      '!node_modules/**/*.d.{ts,cts,mts}',
    ]);
    const joined = JSON.stringify((build.files ?? []).filter((p) => !p.startsWith('!')));
    for (const forbidden of ['tests', 'docs', '.agents', '.worktrees', 'src', 'wasm-media']) {
      expect(joined).not.toContain(forbidden);
    }
  });

  it('copies the built-in skins, the staged demo music and the license notices outside the archive', () => {
    expect(build.extraResources).toEqual([
      { from: 'skins', to: 'skins', filter: ['**/*'] },
      { from: 'build-demo/demo-music', to: 'demo-music', filter: ['**/*'] },
      { from: 'LICENSE', to: 'LICENSE' },
      { from: 'THIRD_PARTY_NOTICES.md', to: 'THIRD_PARTY_NOTICES.md' },
    ]);
  });

  it('declares the signing state honestly: macOS ad-hoc, no notarization', () => {
    expect(build.mac?.['identity']).toBe('-');
    expect(build.mac?.['notarize']).toBe(false);
  });

  it('keeps user data on uninstall (playlists, skin preference, credential ciphertext)', () => {
    expect(build.nsis?.['deleteAppDataOnUninstall']).toBe(false);
  });
});
