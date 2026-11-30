import { defineConfig } from '@playwright/test';
// PACKAGED-EXECUTABLE tests: drive the electron-builder output (dist/win-unpacked by default), not out/ and not a dev server.
// Run "pnpm package" first, then "pnpm test:e2e:packaged". No globalSetup: staleness is judged by the packaged exe itself.
export default defineConfig({
  testDir: './tests/e2e-packaged',
  testMatch: '**/*.spec.ts',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  // verify-installers.mjs points this elsewhere so its runs do not wipe the traces of the main smoke run.
  outputDir: process.env['NECROAMP_PW_OUTPUT_DIR'] ?? 'test-results-packaged',
  use: { trace: 'retain-on-failure' },
});
