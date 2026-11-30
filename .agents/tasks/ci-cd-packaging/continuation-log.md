
## CI remediation (P0), PR #12

Failed run inspected: 46420178725 (head a416ff2). Final green run: 46440402895 (head e6c5990): Quality, Dependency audit, Windows, macOS and Linux build/platform tests/e2e all success.

- Windows Node 22 (commit b745fc0): .nvmrc (24) resolved correctly; setup-node installed v24.22.3. `corepack enable` ran before setup-node and wrote pnpm shims into the runner's preinstalled Node 22 directory, so pnpm ran on Node 22. Fix: shims go into `/corepack-bin` added to GITHUB_PATH, in ci.yml (3 jobs) and release.yml (2 jobs). kiro-review.yml does not use corepack, so it needed no change.
- macOS unit tests (b745fc0): skin-third-party-disabled.integration.test.ts built paths from os.tmpdir() (/var/...), the service touches realpaths (/private/var/...), so the prefix check failed. Fix: realpath the temp base.
- macOS symlink gate (b745fc0): the gate counted the win32-only "Windows junction" test. It now excludes tests titled "Windows junction". Run 46440402895: 0 skipped symlink tests on macOS.
- Linux e2e (b745fc0): getUserMedia rejected with NotFoundError (the runner has no audio input) before the permission handler ran. The test now enumerates audio inputs, expects NotAllowedError when one exists and NotFoundError otherwise, and also asserts that the microphone permission state is not 'granted'.
- Lint (30cdee6): scripts/kiro-review.mjs had no Node globals in ESLint. Added a scripts/**/*.mjs block.
- macOS e2e (96624c8, 8d6b11b, 3a65dba, afc4882): macOS has no in-app menu bar (ADR 0009). switchSkinViaMenu now uses the native View > Skin item on darwin. The 3 in-app-menubar-only tests skip on darwin (9 skipped instead of 6). Axe reported contrast failures in the middle of a transition after the skin switch, so the scan now waits for finite animations. The first version of that wait also waited for looping animations and hung (3a65dba), which was fixed in afc4882.
- Flaky afterEach in necrogit rate-limit test (e6c5990): server.close() waited for Chromium keep-alive sockets. Now closeAllConnections() runs first.
- Local checks: only prettier, tsc -b and eslint on the changed files. No full local suite was run.
- Human acceptance checks stay unconfirmed. No merge, tag or release was done.

## Packaged-artifact follow-ups
- Icons were already committed (d1e921e, f4ecfc9); nothing staged remained.
- Added test:e2e:packaged script and tsconfig.tests.json include. PK-3 resolved; PK-1 and PK-2 left open (need a security decision, product frozen).
- app.asar (333 entries) has no wasm-media-encoders, tests, fixtures, docs, .agents, .kiro, __fixtures__. No extra negative patterns added.
- Rebuilt with pnpm package; pnpm test:e2e:packaged: 11 passed, 0 failed.

## Release dry-run and CI check (2026-11-30T16:22:28)
- release.yml supports workflow_dispatch (input expected_version, must equal package.json version 1.0.0-beta.1). It is non-publishing: contents:read only, no tag, no release.
- `gh workflow run release.yml --ref feature/ci-cd-packaging -f expected_version=1.0.0-beta.1` failed: HTTP 404, workflow release.yml not found on the default branch. GitHub only dispatches workflows that exist on the default branch. Merging is not authorized, so NO release run was triggered. No artifacts downloaded, no SHA-256 comparison possible.
- CI run 46443210074 (head 5e3e1264cafe364be4b4454ef8c8d11662b146a4): Dependency audit, Quality (Linux), Windows, Linux = success. macos-15 job 141934609230 failed twice (attempt 1 and rerun attempt 2): "The job was not acquired by Runner of type hosted even after multiple attempts" (macOS arm64 capacity). No step executed; not a code defect, no fix applicable.
- Artifacts path .agents/tasks/ci-cd-packaging/artifacts is covered by /.agents/ in .gitignore (git check-ignore confirmed); nothing downloaded or staged.
- Signing status: not observed (no build run). Workflow metadata declares win-x64 unsigned, mac ad-hoc not notarized, linux unsigned.
