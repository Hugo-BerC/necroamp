# Final gate validation

Date: 2026-11-30. Branch feature/ci-cd-packaging, Windows, PowerShell, pnpm.cmd. One local run, base commit 8496011.

| Command | Result | Counts |
|---|---|---|
| pnpm.cmd typecheck | pass | exit 0 |
| pnpm.cmd lint | pass | exit 0 |
| pnpm.cmd format:check | fail first run, pass after fix | pnpm-workspace.yaml was not Prettier-formatted; fixed with prettier --write; rerun exit 0 |
| pnpm.cmd test:coverage | pass | 186 files passed, 1 skipped; 2582 tests passed, 9 skipped; statements 93.49%, branches 88%, functions 90.52%, lines 94.61% |
| pnpm.cmd build | pass | exit 0 |
| pnpm.cmd test:e2e | pass | 131 passed |
| pnpm.cmd audit --audit-level high (CI gate) | pass | exit 0; 2 moderate, 0 high or critical |
| pnpm.cmd audit (all severities) | exit 1 | 2 moderate, both minimatch (>=7.0.0 <11.0.1, GHSA-g3hv-75wg-m249) via electron-builder>app-builder-lib (dev tooling) |
| pnpm.cmd audit --prod | pass | no known vulnerabilities |

Notes: the moderate minimatch advisories are dev-only (packaging toolchain) and below the CI threshold (high). They were not suppressed or overridden. The e2e run regenerated screenshots under docs/; those were reverted and not committed.

## RC closure run (2026-12-01)
Branch feature/ci-cd-packaging, Windows, PowerShell, pnpm.cmd. Code identical to head 7630ae0. Full table and CI run ids: `docs/release/final-report.md`.
| Command | Result |
|---|---|
| pnpm.cmd install --frozen-lockfile | exit 0 |
| pnpm.cmd typecheck, lint, format:check | exit 0 each (format fixed once for pnpm-workspace.yaml) |
| pnpm.cmd test:coverage | first run exit 1 (one renderer test failed, cause not captured); rerun exit 0: 2615 passed, 9 skipped |
| pnpm.cmd build | exit 0 |
| pnpm.cmd test:e2e | exit 0: 125 passed, 6 skipped |
| pnpm.cmd package | exit 1: EBUSY on dist/win-unpacked app.asar (file held by another process on this machine). Equivalent `electron-builder --dir --win` into a temp directory exit 0 |
| pnpm.cmd package:harness | exit 0 |
| pnpm.cmd test:e2e:packaged | exit 0: 22 passed, 1 skipped |
| pnpm.cmd audit | exit 1 at d4b2479 (critical cross-spawn advisory, new that day); exit 0 at 7630ae0 after override |
| pnpm.cmd audit --prod | exit 0 |
