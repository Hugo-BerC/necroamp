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
