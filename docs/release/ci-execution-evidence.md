# CI execution evidence: PR #12

Source: `gh run list`, `gh run view` and downloaded run artifacts on 2026-11-30. Repository `Hugo-BerC/necroamp`, branch `feature/ci-cd-packaging`, PR #12 (open, not merged). Only the pull request trigger ran. No tag, no GitHub Release, no `workflow_dispatch` run exists (the release workflow is not on the default branch, so dispatch returned HTTP 404).

## Runs that decided the outcome

| Run ID | Workflow | Head | Result |
|---|---|---|---|
| 46440402895 | CI | e6c5990 | success. First green run after the remediation commits |
| 46457758578 | CI | 268e079 | success. All 5 jobs: Quality (Linux), Dependency audit, Windows, macOS, Linux |
| 46457758609 | Release build | 268e079 | success. All 6 jobs, no publication. Bundle `release-bundle-1.0.0-beta.1` |
| 46464221815 | CI | 912c686 (branch head when this was written) | not concluded when checked: Quality, Dependency audit and Linux success, macOS and Windows not finished. Pending |
| 46464221776 | Release build | 912c686 | queued when checked. Pending |

Head 912c686 only adds documentation. The reports above and below will not be updated automatically when those runs finish.

## CI run 46457758578 (head 268e079)

| Job | Result | Detail from the log |
|---|---|---|
| Quality (Linux) | success | typecheck, lint, format and coverage-gated tests. Vitest: 186 files passed, 1 skipped. 2589 tests passed, 2 skipped (a Windows-junction test and the live NecroGit smoke test) |
| Dependency audit | success | `pnpm audit --audit-level high` reported 2 moderate vulnerabilities and passed the high gate. Production dependencies: "No known vulnerabilities found" |
| Windows (windows-2025) | success | Vitest 2590 passed, 1 skipped. Playwright e2e 125 passed, 6 skipped |
| macOS (macos-15) | success | Vitest 2589 passed, 2 skipped. Playwright e2e 122 passed, 9 skipped (3 tests need the in-app menu bar, which macOS does not use) |
| Linux (ubuntu-24.04) | success | Playwright e2e on a virtual display: 125 passed, 6 skipped |

The 6 skipped e2e tests on Windows and Linux are the screenshot capture specs gated by `NECROAMP_CAPTURE_SCREENSHOTS=1`.

## Release build run 46457758609 (head 268e079, `pull_request` trigger)

| Job | Result |
|---|---|
| Resolve and check version | success |
| Build win-x64 | success |
| Build mac-x64 | success |
| Build mac-arm64 | success |
| Build linux-x64 | success |
| Validate and bundle | success |

Packaged smoke test: win-x64 success (required), linux-x64 success, mac-arm64 failure, mac-x64 failure (both not required). The run published nothing (`published=false`). The metadata commit 489c557 is the pull request merge ref.

### Artifact SHA-256

Downloaded from run 46457758609. Local `Get-FileHash` SHA-256 matched the bundle `SHA256SUMS.txt` for all six files.

| File | Bytes | SHA-256 |
|---|---|---|
| NecroAmp-1.0.0-beta.1-linux-x64.AppImage | 127056651 | `eceb528fc4aefc825410f876809b98a2240e6cad06ccb2472c763375a7a545b2` |
| NecroAmp-1.0.0-beta.1-linux-x64.deb | 101728776 | `d833ed549265c7f0121e9ee4d84655d46a71eb1c503d7f8af607f6e8028089a0` |
| NecroAmp-1.0.0-beta.1-mac-arm64.dmg | 123014683 | `68be95aaa982a421635ccb90dc974f2b8b705bf61134f9976a03370efe3c267b` |
| NecroAmp-1.0.0-beta.1-mac-x64.dmg | 128963668 | `42a132df6863d9af3b2856c260e3e8712e80d7037c0eb9edae45a56d7033534f` |
| NecroAmp-1.0.0-beta.1-win-x64-portable.exe | 111460926 | `e746a5ca5f447dc32ab5180464d839dcb06b7118a93b900c2b25d1165aa9aa67` |
| NecroAmp-Setup-1.0.0-beta.1-win-x64.exe | 122552027 | `d89ceca6fab1ba1ea0118432a8da639d1cb0cd500f703ef10e202d8de0f9fd03` |

## Failed runs and causes

Release build runs (cause recorded per run in the continuation log):

| Run ID | Head | Result | Cause |
|---|---|---|---|
| 46449739819 | f7a8ae0 | failure | Linux artifacts were named `linux-x86_64.AppImage` and `linux-amd64.deb`, validation expected `linux-x64`. Fixed in 57905bf |
| 46451629584 | 57905bf | failure | each macOS job built both DMGs (`--<arch>` was overridden by the target arch list), so `sha256sum -c` failed on mismatching copies. Fixed in 048354c |
| 46454739275 | 048354c | failure | attempt 1: mac-x64 "Download Electron binary" `TypeError: fetch failed` (transient network). Attempt 2: the coverage check did not accept Windows `hash *name` lines. Fixed in 268e079 |

CI runs. Run IDs of failed runs on this branch, oldest first: 46420178725, 46423666333, 46424302301, 46424901574, 46425128718, 46430600851, 46433229207, 46435008684, 46437425158, 46443210074. Causes found and fixed across them (the exact run for each cause was not re-derived for this report):

- Windows job ran pnpm on Node 22 because `corepack enable` wrote shims into the preinstalled Node directory. Fixed by putting shims in `/corepack-bin` (b745fc0).
- macOS unit test built paths from `os.tmpdir()` (`/var/...`) while the service used realpaths (`/private/var/...`). Fixed (b745fc0).
- macOS symlink-skip gate counted a Windows-only junction test. Fixed (b745fc0).
- Linux e2e: `getUserMedia` returned NotFoundError on a runner with no audio input before the permission handler ran. Test now handles both outcomes (b745fc0).
- Lint: `scripts/kiro-review.mjs` had no Node globals (30cdee6).
- macOS e2e: no in-app menu bar on macOS (ADR 0009), skin switching through the native menu, three in-app-menu tests skipped on darwin, axe scan waited on animations and then hung on looping animations (96624c8, 8d6b11b, 3a65dba, afc4882).
- Flaky necrogit rate-limit test teardown: `server.close()` waited for keep-alive sockets (e6c5990).
- Run 46443210074 (head 5e3e126): Dependency audit, Quality, Windows and Linux succeeded. The macos-15 job failed twice with "The job was not acquired by Runner of type hosted even after multiple attempts" (runner capacity, no step ran, not a code defect). Later runs acquired macOS runners.

Runs with result `cancelled` (superseded by a newer push): 46423344060, 46442621157, 46442678315, 46443191879, 46449739629, 46464198093 and others; see `gh run list`. They carry no evidence.

## Commands that reproduce this table

```
gh run list --repo Hugo-BerC/necroamp --branch feature/ci-cd-packaging --limit 40
gh run view <run-id> --repo Hugo-BerC/necroamp --json status,conclusion,jobs
gh run download <run-id> --repo Hugo-BerC/necroamp -n release-bundle-1.0.0-beta.1
```