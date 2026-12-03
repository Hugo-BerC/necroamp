import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';
import type { Plugin } from 'vite';
import { resolveBuildClientId } from './src/main/github/client-id-build';
import { buildMetaCspTag } from './src/main/security/meta-csp-tag';

// Single alias table. tsconfig `paths` and vitest.config.ts mirror it (R2.2).
const alias = {
  '@shared': fileURLToPath(new URL('./src/shared', import.meta.url)),
  '@main': fileURLToPath(new URL('./src/main', import.meta.url)),
  '@renderer': fileURLToPath(new URL('./src/renderer', import.meta.url)),
};

// Injects the production meta CSP into the built index.html only (T2.7). The source index.html has
// no meta CSP, so the dev server is not blocked. The dev policy is delivered by a header hook.
const metaCspPlugin = (): Plugin => ({
  name: 'necroamp-meta-csp',
  apply: 'build',
  transformIndexHtml: () => {
    const tag = buildMetaCspTag();
    return [{ ...tag, attrs: { ...tag.attrs } }];
  },
});

// Official GitHub App client ID (ADR 0018). Public identifier, embedded in the main bundle only.
// Official release builds (NECROAMP_RELEASE_BUILD=true, set by the release workflow) fail without it.
const clientIdBuild = resolveBuildClientId(
  process.env['NECROAMP_GITHUB_CLIENT_ID'],
  process.env['NECROAMP_RELEASE_BUILD'] === 'true',
  'NECROAMP_GITHUB_CLIENT_ID',
);
if (!clientIdBuild.ok) throw new Error(clientIdBuild.error);
if (clientIdBuild.warning !== null) console.warn(`[necroamp] ${clientIdBuild.warning}`);

export default defineConfig({
  main: {
    resolve: { alias },
    define: { __NECROAMP_GITHUB_CLIENT_ID__: JSON.stringify(clientIdBuild.value) },
    build: {
      outDir: 'out/main',
      // music-metadata and @octokit/request are ESM-only and the main bundle is CommonJS (ADR 0002 section 6), so it is
      // bundled instead of required at runtime. Its transitive packages are bundled with it.
      externalizeDeps: { exclude: ['music-metadata', '@octokit/request'] },
      rollupOptions: {
        input: { index: fileURLToPath(new URL('./src/main/index.ts', import.meta.url)) },
        output: { format: 'cjs', entryFileNames: '[name].js' },
      },
    },
  },
  preload: {
    resolve: { alias },
    build: {
      outDir: 'out/preload',
      // A sandboxed preload cannot require() packages from node_modules, so bundle them.
      externalizeDeps: false,
      rollupOptions: {
        input: { index: fileURLToPath(new URL('./src/preload/index.ts', import.meta.url)) },
        // Sandboxed preload must be a single CommonJS script (design section 1).
        output: { format: 'cjs', entryFileNames: '[name].js' },
      },
    },
  },
  renderer: {
    root: 'src/renderer',
    resolve: { alias },
    plugins: [react(), metaCspPlugin()],
    build: {
      outDir: 'out/renderer',
      emptyOutDir: true,
      rollupOptions: {
        input: { index: fileURLToPath(new URL('./src/renderer/index.html', import.meta.url)) },
      },
    },
  },
});
