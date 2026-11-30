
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

## Release rehearsal via pull_request trigger (2026-11-30T17:31:59)
Orchestrator decision: no merge; add a path-filtered pull_request trigger to release.yml (contents: read, no secrets, tag/main-ancestry checks only on tag push, PR run uses package.json version, uploads artifacts only).
Commits pushed to feature/ci-cd-packaging:
- f7a8ae0 ci: pull_request rehearsal trigger + header comment + docs/release/release-process.md.
- 57905bf fix: linux artifactName `NecroAmp-<v>-linux-x64.<ext>` (electron-builder produced linux-x86_64.AppImage / linux-amd64.deb, validate expected linux-x64). Local: electron-vite build OK, pnpm test 2582 passed / 9 skipped.
- 048354c fix(ci): macOS jobs build `--mac dmg:<arch>`; bare --<arch> was overridden by the mac target arch list, so each mac job built both DMGs and validate saw two mismatching copies (sha256sum -c FAILED).
- 268e079 fix(ci): coverage check accepts Windows `hash *name` binary-mode lines (portable.exe was reported as not covered).
Release runs: 46449739819 (fail: linux naming), 46451629584 (fail: duplicate mac DMGs), 46454739275 attempt 1 (mac-x64 "Download Electron binary": TypeError fetch failed, transient network) / attempt 2 (fail: coverage check), 46457758609 SUCCESS on head 268e079 (all 6 jobs success; metadata commit 489c557 is the PR merge ref; published=false; trigger=pull_request).
CI run 46457758578 on head 268e079: SUCCESS (all 5 jobs incl. macos-15). Earlier macOS "job not acquired" (run 46443210074, 2 attempts) was GitHub runner capacity, not code; later runs acquired macOS runners.
Artifacts downloaded to .agents/tasks/ci-cd-packaging/artifacts/run-46457758609 (gitignored via /.agents/). Local Get-FileHash SHA256 matches bundle SHA256SUMS.txt for all 6 installers:
| File | Bytes | SHA-256 |
|---|---|---|
| NecroAmp-1.0.0-beta.1-linux-x64.AppImage | 127056651 | eceb528fc4aefc825410f876809b98a2240e6cad06ccb2472c763375a7a545b2 |
| NecroAmp-1.0.0-beta.1-linux-x64.deb | 101728776 | d833ed549265c7f0121e9ee4d84655d46a71eb1c503d7f8af607f6e8028089a0 |
| NecroAmp-1.0.0-beta.1-mac-arm64.dmg | 123014683 | 68be95aaa982a421635ccb90dc974f2b8b705bf61134f9976a03370efe3c267b |
| NecroAmp-1.0.0-beta.1-mac-x64.dmg | 128963668 | 42a132df6863d9af3b2856c260e3e8712e80d7037c0eb9edae45a56d7033534f |
| NecroAmp-1.0.0-beta.1-win-x64-portable.exe | 111460926 | e746a5ca5f447dc32ab5180464d839dcb06b7118a93b900c2b25d1165aa9aa67 |
| NecroAmp-Setup-1.0.0-beta.1-win-x64.exe | 122552027 | d89ceca6fab1ba1ea0118432a8da639d1cb0cd500f703ef10e202d8de0f9fd03 |
Signing: Windows exes Get-AuthenticodeSignature = NotSigned (observed). macOS = ad-hoc, not notarized per workflow metadata/config identity "-" (not verified with codesign; no macOS host). Linux unsigned.
Packaged smoke: win-x64 success (required), linux-x64 success, mac-arm64 and mac-x64 failure (non-required): static package-contents tests (fuses offset -1; app.asar/skins layout check) assume the win/linux resources layout. Open follow-up, not fixed (out of scope, product frozen).


## HOOKS (P1) and MCP/Powers (P2)
- Hooks: schema valid (v1). Enabled only post-task-quality-typecheck (PostTaskExec, 300 s timeout); lint, test and ipc-security-check set enabled:false. Manual run of the action: pnpm.cmd run --if-present typecheck, exit 0, 1 s. PostTaskExec was not fired by Kiro (configured, trigger not fired).
- MCP: none configured (no workspace or user mcp.json); kiro-cli mcp list shows no servers. Powers: none installed. Neither used.
- Details: docs/kiroween/kiro-journal.md (2026-11-30 entry).


## DOCS (P0)
- Staged governance docs: nothing was staged and the working tree was clean at start (only .worktrees/ untracked), HEAD 912c686 already contained them. Nothing to commit for that item.
- Rebuilt: pnpm.cmd package exit 0. NECROAMP_CAPTURE_SCREENSHOTS=1 pnpm.cmd test:e2e:packaged: 11 passed. Screenshots refreshed in docs/screenshots (only analog-1984 differed, by 1 byte).
- Commits pushed (plain push): 80b3191 chore (scripts/generate-third-party-notices.mjs, THIRD_PARTY_NOTICES.md with 71 prod packages, .prettierignore entry), 8496011 docs (README, docs/assets.md, docs/release/{install,known-limitations,packaging-validation-report,ci-execution-evidence,release-readiness-report}.md, screenshot).
- CI facts used: CI run 46457758578 and Release run 46457758609 (268e079). Runs on head 912c686 (CI 46464221815, Release 46464221776) were unfinished when checked: recorded as pending.
- Local Windows rebuild hashes differ from CI hashes; documented, no reproducibility claim.
- Not done / noted: pnpm format:check warns on pnpm-workspace.yaml locally (pre-existing, not touched). Release notes reference SECURITY.md which does not exist (not touched). All human acceptance checks remain unconfirmed.

## FINAL GATE (first iteration)
- Ran typecheck, lint, format:check, test:coverage, build, test:e2e, audit. Only real failure: format:check on pnpm-workspace.yaml (fixed). Audit: 2 moderate dev-only minimatch advisories, CI gate (high) passes. Details: docs/release/final-gate-validation.md.

## Fix round: release readiness review (RR-1 to RR-4)
Commands run: `pnpm.cmd format:check` (see commit). Docs and workflow edits only, no product code.
- RR-1: release notes and SECURITY.md state macOS and Linux fuses and package contents are unverified. Adapting the macOS static tests is not done (no macOS host); stays in backlog.
- RR-2: README and release notes reworded: ASAR integrity on Windows and macOS only, app.asar only, no tamper test yet.
- RR-3: added SECURITY.md. A human must enable private vulnerability reporting in repository settings.
- RR-4: kiro-review.yml now runs on main only and is bound to the kiro-review Environment. A human must create that Environment with required reviewers and move KIRO_API_KEY into it. The CLI installer remains unpinned.
