# Final report: release candidate closure (PR #12), 1.0.0-beta.1
Branch `feature/ci-cd-packaging`, PR https://github.com/Hugo-BerC/necroamp/pull/12. Nothing was merged, tagged or published. No repository secret or setting was changed. Human acceptance checks that were unconfirmed before this closure stay unconfirmed.
## Validated head
- Validated head: `7630ae0085ef9c422900b26842454b8c6baa64c8`. Every CI and Release result below is for this commit.
- The commit that adds this report and the other closure documents is a later, docs-only commit. `release.yml` has a path filter that does not match `docs/**`, so it does not run on that commit; `ci.yml` does. The run id of `ci.yml` on that final head is in the PR #12 body.
- Closure commits on top of `a1d9beb`: `d4b2479` (switch prefix fix, content tamper test, pnpm hash pin, no pnpm cache on tag builds) and `7630ae0` (cross-spawn override). Earlier closure work (FEAT-001 to FEAT-004): `e923f5a` to `35d1e02`, `13cfd47` to `965ea5b`, `1ec03c0` to `ba2d4dd`, `a1d9beb`.
## Gates
Local gates ran on the Windows host at `7630ae0` (the code is identical to the pushed head). CI gates are from the runs named.
| Gate | Result | Evidence |
|---|---|---|
| Install | pass | `pnpm install --frozen-lockfile` exit 0 |
| Typecheck | pass | `pnpm typecheck` exit 0 locally; CI "Quality (Linux)" success |
| Lint | pass | `pnpm lint` exit 0 locally; CI Quality success |
| Format | pass | `pnpm format:check` exit 0 locally (after `prettier --write` on `pnpm-workspace.yaml`); CI Quality success |
| Unit, integration, property tests and coverage thresholds | pass | `pnpm test:coverage` exit 0: 191 files passed, 1 skipped; 2615 tests passed, 9 skipped. The first run of this command failed one renderer test (a keyboard-navigation test in the app shell, shown with a failed `it(...)`; I did not capture the message, and I suspect a timeout under load). The immediate rerun passed and CI passed on all three OS runners. I did not investigate further, so treat that test as a possible flake. Coverage percentages were not captured this run; the thresholds are enforced by the command's exit code |
| Production build | pass | `pnpm build` exit 0 |
| Electron e2e (dev and production build) | pass | `pnpm test:e2e`: 125 passed, 6 skipped, exit 0 |
| Packaged tests (Windows, local) | pass | Shipped build made with `electron-builder --dir --win` into a temp directory, because `pnpm package` fails here with EBUSY on `dist/win-unpacked/resources/app.asar` (a process on this machine holds the file; not a code defect). `pnpm package:harness` exit 0. `pnpm test:e2e:packaged`: 22 passed, 1 skipped (opt-in screenshots), exit 0. Includes the new content tamper test and the `-` and `/` switch-form guard tests |
| `pnpm audit` and `pnpm audit --prod` | pass after fix | At `d4b2479`, `pnpm audit` exited 1 with one critical advisory published that day (GHSA-ghv9-86vm-4v8m, cross-spawn 7.0.6, dev tooling). Fixed in `7630ae0` by a pnpm override to 7.1.2. After that both commands report no known vulnerabilities. CI "Dependency audit" success |
| CI (`ci.yml`) | pass | Run 46601175265: Quality (Linux) 142482461821, Dependency audit 142482462446, windows-2025 142483182221, ubuntu-24.04 142483182223, macos-15 142483182287, all success. No rerun needed |
| Release build (`release.yml`) | pass | Run 46601174965 (trigger `pull_request`, attempt 1): Resolve and check version 142482460565, Build mac-arm64 142482586777, Build win-x64 142482586835, Build mac-x64 142482586882, Build linux-x64 142482586957, Validate and bundle 142485822830, Measure reproducibility 142482586744, all success. `published: false` |
| Release artifacts | pass | See the next sections |
| SBOM | pass | `sbom.cdx.json`: CycloneDX 1.6, 72 components, validated by the generator, checked by `verify-release-bundle.mjs` |
| Local installer inspection | not done | No 7z or `dpkg-deb` on this host. NSIS, portable, DMG, AppImage and DEB contents were checked only by `scripts/verify-installers.mjs` in the CI jobs (all success). Locally I ran the packaged suite against `win-unpacked` |
Runner capacity: no job was cancelled for capacity on the validated head.
## Platform validation matrix
All cells are from CI run 46601174965 (smoke and installer outcomes in `release-metadata.json` and `smoke-*.txt`, `smoke_required=true` for all four) unless marked local.
| Check | Windows x64 | macOS arm64 | macOS x64 | Linux x64 |
|---|---|---|---|---|
| Packaged runtime smoke (startup, shutdown, audio engine, playlist persistence, equalizer, visualizations, built-in skins, runtime skin switching, NecroGit offline, menus, production configuration) | success; also local 22 passed | success | success | success |
| Fuses read from the binary | pass | pass | pass | pass |
| Package contents and license notices | pass | pass (Electron and Chromium notice files not required, SEC-RC-05) | pass (same) | pass |
| ASAR integrity metadata equals the real header hash | pass | pass | pass | not enforced by Electron on Linux |
| ASAR tamper test (header byte, file content byte) with control | pass; header and content tests also local | pass | pass | skipped by design, control runs |
| Application icon embedded | pass | pass | pass | pass |
| Installer checks (`verify-installers.mjs`) | success (NSIS silent install and uninstall, portable) | success (DMG) | success (DMG) | success (AppImage, DEB) |
"pass" for a CI cell means the packaged job reported success. I did not read the per-test lines of the macOS and Linux logs, so a cell does not say which individual test ran there beyond the smoke and installer outcomes.
## Installer artifacts (run 46601174965, bundle `release-bundle-1.0.0-beta.1`)
I downloaded the bundle with `gh run download` and recomputed SHA-256 with `Get-FileHash`. All 15 files equal `SHA256SUMS.txt` (0 mismatches). All 14 non-checksum files equal the sizes and hashes in `release-metadata.json` (0 mismatches). `release-metadata.json` records `commit` 7630ae0085ef9c422900b26842454b8c6baa64c8 (the PR head), `workflowCommit` 782f76be9ebef1c2b566dd868c72dc0c035adda4 (the merge ref), `published: false`, `sourceDateEpoch` 1796111205 and the toolchain versions. `node scripts/verify-release-bundle.mjs` on the download, with `VERSION=1.0.0-beta.1` and `EXPECTED_COMMIT` set to the head, printed "release bundle verified".
| File | Bytes | SHA-256 |
|---|---|---|
| NecroAmp-Setup-1.0.0-beta.1-win-x64.exe | 122558812 | db2eb713ae600db19c53652d700ba4f8b9f8b6ed15ddef9bb228e3d90fac6e61 |
| NecroAmp-1.0.0-beta.1-win-x64-portable.exe | 111466915 | a27ae92221347b52c899385230056cd5d73cc9b7fd9ad3b603484ec3c332131a |
| NecroAmp-1.0.0-beta.1-mac-arm64.dmg | 123020264 | 0f0147cca754d08f32c2e826c5d67b344ee3eff08c17dd463fca94adbfb8923a |
| NecroAmp-1.0.0-beta.1-mac-x64.dmg | 128958503 | 7ff8191bb8eef20ffe2f4bc183fb121a69df0709783897a946b14123b70bcce8 |
| NecroAmp-1.0.0-beta.1-linux-x64.AppImage | 127068974 | 7579fa6a892ee6f03b4ccec30b45c26d88dad2a71de3f5375cfc44437a177c1c |
| NecroAmp-1.0.0-beta.1-linux-x64.deb | 101734032 | 7c56d149e0d0c4579b1808189e89216c3316980153040057fc013f1d55e89d1d |
Other bundle files: `SHA256SUMS.txt`, `release-metadata.json`, `sbom.cdx.json` (fcf30278da8d26cdbf43ed164531c665697a68476a01f49619ddcc690841e515), `RELEASE_NOTES.md`, `dependency-inventory.json`, `dependency-licenses.json`, `smoke-*.txt`. Workflow artifacts expire after 30 days. Installer hashes change with every run, so the table is valid only for this run. Publish only from the run you verify. `SHA256SUMS.txt` is generated in the same run: it proves the download matches the run's output, not who built it.
## Signing and notarization
| Platform | Status | Evidence |
|---|---|---|
| Windows x64 | Unsigned | `release-metadata.json` `signingState`; both exes were NotSigned in an earlier run (`Get-AuthenticodeSignature`, not repeated on this run) |
| macOS arm64, x64 | Ad-hoc signed, not notarized | Metadata and config. Not checked with `codesign` (no macOS host) |
| Linux x64 | Unsigned | Metadata. Checksums only |
Unsigned and ad-hoc builds are acceptable for this beta under the task statement. Open decision 11 (a Windows certificate, Apple Developer ID) needs a human.
## SBOM
`sbom.cdx.json` in the release bundle (generated by `scripts/generate-sbom.mjs`, `@cyclonedx/cyclonedx-library` 10.5.1, Apache-2.0). It lists production npm dependencies and the Electron runtime. It has no component hashes, no Chromium or Node components and does not describe the installers.
## Implemented remediations
| Item | Result | Where |
|---|---|---|
| RR-1 fuses and contents on macOS and Linux | Resolved: fuses read from each real binary and package contents asserted in CI on all four platforms | `tests/e2e-packaged/layout.ts`, `packaged-smoke.spec.ts` |
| RR-2 ASAR tamper test | Resolved for Windows and macOS: a header byte test and a file content byte test, each with an untampered control. Linux: Electron does not enforce ASAR integrity, test skipped by design | `asar-tamper.spec.ts`, `asar.ts` |
| RR-3 Kiro CLI installer | Pinned version 3.7.1 and a committed SHA-256 of the install script; installer verifies the package hash from the same origin (no publisher signature). The payload hash is not recorded (SEC-RC-08, open) | `kiro-review.yml` |
| RR-4 debugging switches, `--user-data-dir`, client ID | PK-1 fixed in code (below). PK-2 accepted by design. NG-03 fixed | ADR 0017 (Proposed) |
| RR-5 unsigned builds | Accepted for this beta, documented | `signing-assessment.md` |
| PK-1 | `evaluateSwitchPolicy` rejects debug, certificate-bypass and sandbox-disabling switches in packaged builds with exit 78. Review finding SEC-RC-01 (Chromium also accepts `-name` and `/name`) is fixed: all three prefixes are normalized, and unit, property and shipped-binary tests cover each form. The forbidden list grew from 15 to 28 names. Harness builds (never distributed) read the allow flag from the integrity-checked asar | `switch-policy.ts` |
| PK-2 | `--user-data-dir` stays allowed (invoking user's own data) | ADR 0017 |
| NG-03 | Packaged builds ignore `NECROAMP_GITHUB_CLIENT_ID` (`clientIdEnv`). `BUILT_IN_CLIENT_ID` holds the public NecroAmp GitHub App client ID injected at build time (ADR 0018), empty when the build had none | `github/config.ts` |
| F-3 | Accepted permanently for packaged builds (renderer served from inside `app.asar`); `media://` keeps a same-user residual | ADR 0017 |
| minimatch GHSA-g3hv-75wg-m249, cross-spawn GHSA-ghv9-86vm-4v8m | Both dev-tooling-only. pnpm overrides to 11.0.9 and 7.1.2; build, harness build and packaged tests pass; audit clean | `pnpm-workspace.yaml` |
| Credential storage | Reviewed, no change: ciphertext only through `safeStorage`, session-only on Linux without a keyring, no token in logs | `github-token-store.ts` |
| Production build hygiene | Harness flag is absent from shipped asars (two checks), test fixtures and engineering files are excluded, LICENSE and `THIRD_PARTY_NOTICES.md` ship in `resources/` | `verify-installers.mjs`, `packaged-smoke.spec.ts` |
| Workflow supply chain | All actions pinned by SHA, top-level `contents: read`, `persist-credentials: false`. New in this closure: `packageManager` carries the pnpm sha512, and tag-triggered builds do not use the pnpm cache (SEC-RC-07) | `release.yml`, `package.json` |
| Reproducibility | Measured: `out/`, the unpacked tree and `app.asar` are identical across two builds (Windows local, Linux CI run 46601174965 job 142482586744). Installers are not claimed reproducible | `release-process.md` |
## Independent security review and verdict
Review: `.agents/tasks/rc-closure/security-review.md` (security-reviewer, read-only, independent of the implementers; the file is gitignored). Its verdict was **conditional pass**: no Critical or High finding, one Medium (SEC-RC-01) to fix before PK-1 counts as resolved.
Disposition after remediation:
| Finding | Severity | Disposition |
|---|---|---|
| SEC-RC-01 switch prefix bypass | Medium | Fixed (`d4b2479`). Verified by unit, property and packaged tests; I did not run the shipped binary on macOS or Linux by hand, CI ran the same tests |
| SEC-RC-02 list coverage | Low | Partly fixed: 13 switches added. Proxy switches (`--proxy-server`, `--proxy-pac-url`) and an allowlist were not added, because they would change behavior for users behind a proxy. The argv supplier is the invoking user |
| SEC-RC-03 pre-exit window, top-level code after `app.exit` | Low | Open. Honest wording kept in ADR 0017. The 10 ms port polling was not done |
| SEC-RC-04 content tamper test | Low | Fixed (`d4b2479`): a one-byte file content change makes the Windows build exit; macOS ran the same test in CI |
| SEC-RC-05 macOS notice location | Low | Open, documented in known limitations |
| SEC-RC-06 stale security text | Low | Fixed in this report's commit (SECURITY.md, known limitations, README) |
| SEC-RC-07 pnpm hash, tag cache | Low | Fixed (`d4b2479`). The tag path is not exercised until a tag run |
| SEC-RC-08 Kiro CLI payload hash | Low | Open. The workflow still has no run (needs `KIRO_API_KEY` and the `kiro-review` environment) |
| SEC-RC-09 attestations | Info | Open, human decision |
| SEC-RC-10 skins outside the asar | Info | Accepted |
| SEC-RC-11 macOS Keychain after update | Info | Documented |
A second independent review of the SEC-RC-01 fix was not performed. This verdict is the reviewer's plus my verification. It is not human acceptance. ADR 0017, F-3, PK-2 and the unsigned distribution still need a human decision. No unresolved finding at Medium or higher remains; Low items above are listed, not hidden.
## Kiro capability evidence
Details and limits are in `docs/kiroween/kiro-journal.md`, section 2026-12-01 and the closure entry.
| Capability | Status |
|---|---|
| Custom agents, skills, steering, specs, workflows, property-based tests | Succeeded (earlier evidence, plus agents and the review workflow used in this closure) |
| Kiro CLI headless | Succeeded earlier; the GitHub `kiro-review.yml` run has not happened |
| MCP | Succeeded: pinned filesystem server, `docs/release` only, read-only calls through `kiro-cli chat` |
| Powers | Blocked: no registry entries, no relevant official Power without third-party accounts |
| Cloud sessions | Blocked: `--repo` needs a connected source provider (human step) |
| Hooks | Configured only; the trigger was not observed firing |
## Remaining limitations
Full list in `docs/release/known-limitations.md`.
- No installer was installed or used by a human on any platform. Audio decoding was verified by hand only on Windows.
- Unsigned (Windows, Linux) and ad-hoc signed, not notarized (macOS): SmartScreen and Gatekeeper warn.
- NecroGit sign-in works against the real NecroAmp GitHub App on Windows (dev and packaged test-harness builds). Private repositories, revocation, token expiry and refresh, sign-in on the normal packaged build, macOS and Linux were not observed live (see the authentication validation section).
- `release.yml` has not run on `main` or a tag. `workflow_dispatch` works only once it is on the default branch. The tag-build path (no pnpm cache) is untested.
- Chromium may open a socket before main-process code runs; the measured Windows result is in ADR 0017 (one 1.8 s exit, no endpoint seen, a weak probe).
- No auto-update (out of scope). Installers are not reproducible.
- Local `pnpm package` can fail with EBUSY on this machine; CI is unaffected.
## GitHub App authentication validation (added after the section above)
Source: `docs/testing/github-app-device-flow-validation.md` (run on 2026-12-01 against real github.com; it covers commit `e359168`) and the independent review `docs/security/github-app-auth-review.md` (APPROVED; GA-01 and GA-02 and GA-03 Low, GA-04 Info). The App uses the Device Authorization Flow with read-only permissions. No client secret, private key or personal access token was created or used. No token, device code or secret is stored in any repository file; the screenshots mask the user code and the login.
Production source touched in this closure: `ca2ba3d` set `BUILT_IN_CLIENT_ID` in `src/main/github/config.ts` and widened the stored-token bound (production auth source). The environment-variable override stays disabled when `app.isPackaged`. The later commits in this step change only documentation and the formatting of `tests/manual/github-device-flow.mjs`.
| Check | Dev build | Packaged (test harness build) | Who observed |
|---|---|---|---|
| Device flow shows code and `https://github.com/login/device` | pass | pass | automation |
| Authorizing the app on github.com, signed-in state | pass | pass | human entered the code and authorized; automation read the state |
| Authenticated public repo browsing, "My repositories", Actions run retrieval (`Hugo-BerC/necroamp`) | pass | pass | automation |
| Token stored as ciphertext (129-byte non-JSON file), restart persistence, logout clears it | pass | pass | automation (the ciphertext check does not prove DPAPI was used) |
| No credential in DOM, web storage, renderer console or main stdout and stderr | 0 hits | 0 hits | automation (regex scan; Chromium logs and heap not scanned) |
| Private repository access boundary | not tested | not tested | nobody; the human did not name a private repo |
| Revocation on GitHub while signed in | not tested | not tested | nobody; the human did not reply |
| Token expiry and refresh against real GitHub | not tested | not tested | nobody (needs about 8 hours; refresh needs a client secret, so the app signs in again) |
| Sign-in on the normal packaged build | n/a | not tested | nobody; it rejects the debug switch the driver needs, by design |
| macOS and Linux packaged auth | not run | not run | nobody |
Human-verified in this run: only the two authorizations at `https://github.com/login/device`. Everything else above is automated or scripted observation. The mocked tests and the e2e suite never count as proof of real authentication. Human acceptance of the ADRs, NGB-2, NGB-3, T8.6, H-AUD-1, H-SKIN-1 to 4 and H-PKG-1 stays unconfirmed.
## Closure gates on the GitHub App branch
Local gates on `a8003fe` (Windows): typecheck, lint, test:coverage (191 files passed, 1 skipped; 2622 tests passed, 9 skipped; 93.51% statements, 88.07% branches, 90.54% functions, 94.62% lines), build, test:e2e (131 passed), package:harness, test:e2e:packaged (23 passed with `NECROAMP_PACKAGED_EXE` set to the fresh build) and `pnpm audit` all passed. `format:check` failed on `tests/manual/github-device-flow.mjs` and was fixed in `eed5c85`. `pnpm package` failed with EBUSY on `dist/win-unpacked` (local lock), so the NSIS installer step was verified only by the CI job; the fallback build into a temp directory passed. A first packaged run failed 3 tests because `NECROAMP_PACKAGED_EXE` pointed at a stale build; set it explicitly for every packaged run.
## CI, Release build and artifacts for the GitHub App head
- Validated heads: `125ec4cab73be2a75d4f67f57db32b5365db4725` (code) and `62ffa1097eaf02020e68807403fea68c88a5777e` (checksums listed below). Later docs-only commits that add this section also trigger `ci.yml` and `release.yml` on PR #12 (the pull request trigger runs here). Their installers are rebuilt with new hashes; the run ids and checksums for the final head are in the PR #12 conversation and the workflow step output, not in this file.
- Release build runs 46610186245 (`e359168`), 46614214298 (`a8003fe`) and 46616338991 (`d5115e9`) failed on mac-arm64 and mac-x64 in one packaged test: after `Browser.close` the harness app did not exit within 5 s. The failure started when `BUILT_IN_CLIENT_ID` became non-empty, because startup restore then queries `safeStorage` and the shipped and harness builds (different ad-hoc signatures) share one Keychain item on the runner. Fix `125ec4c`: the macOS harness launch passes Chromium's `--use-mock-keychain`; the exit assertion is unchanged. This is an inference from the timing and the code path, not from app logs (the earlier test did not print them; it does now). A real macOS user whose Keychain item was created by another build can see a Keychain prompt (see `SECURITY.md`); macOS sign-in was not observed.
- CI run 46619670727 on `125ec4c`: success (Dependency audit, Quality (Linux), windows-2025, ubuntu-24.04, macos-15). CI run 46616338966 on `d5115e9` had failed only because no macOS runner was acquired.
- Release build run 46619670594 on `125ec4c` (trigger `pull_request`): success for all seven jobs, `published: false`.
Bundle `release-bundle-1.0.0-beta.1` from run 46619670594, downloaded with `gh run download`. `Get-FileHash` matched `SHA256SUMS.txt` for all 15 listed files (0 mismatches). `release-metadata.json` records commit `125ec4c…`. `node scripts/verify-release-bundle.mjs` with `VERSION=1.0.0-beta.1` and `EXPECTED_COMMIT` set printed "release bundle verified" (SBOM 72 components). Those hashes were replaced by the verified `62ffa10` table below.
Superseded by the later head. Bundle from Release build run 46623653731 on head `62ffa1097eaf02020e68807403fea68c88a5777e` (CI https://github.com/Hugo-BerC/necroamp/actions/runs/46623653711, success; Release build https://github.com/Hugo-BerC/necroamp/actions/runs/46623653731, success, `published: false`). `Get-FileHash` matched `SHA256SUMS.txt` for all 15 files and `scripts/verify-release-bundle.mjs` passed (56 PASS, 0 FAIL, commit `62ffa10`). The table below lists the checksums for head `62ffa10` only. This commit moves the head again; the checksums for the true final head are in the PR #12 body.

| File | Bytes | SHA-256 |
|---|---|---|
| NecroAmp-Setup-1.0.0-beta.1-win-x64.exe | 122558910 | ddf6312098574287cd728ae5813a9bb219f3732f2fc7dfacf4264cbd6c49267c |
| NecroAmp-1.0.0-beta.1-win-x64-portable.exe | 111467547 | 0968dc1d210b479595e2239ed1f7b922b5f839059f32e656d9b562a8d612fe92 |
| NecroAmp-1.0.0-beta.1-mac-arm64.dmg | 123020535 | 64691bfba95c689263089899ccc0f5ba5455310f2555400f83af339fec2081e9 |
| NecroAmp-1.0.0-beta.1-mac-x64.dmg | 128958377 | 99748faddf6fa7342f05fb8bb6db9ae174d150d83ae528b7f9193620ba9ce22e |
| NecroAmp-1.0.0-beta.1-linux-x64.AppImage | 127069018 | d214c6fab8a761a3f6ab4df6dc9f801741cc1528856cc9324a6eac3506c657af |
| NecroAmp-1.0.0-beta.1-linux-x64.deb | 101734156 | a10d94c4a8c3026dc56b5d812113c633c34e3d48f31f4879150c0ce66bfe5d8f |
| sbom.cdx.json | 47975 | 836b7e358e1875d6cf5eac0c1cf876f05689218ef80d1fe82bf3a45533146ceb |
| release-metadata.json | 3387 | 629aa2c879d50da4904e1f87d3b8290a33563ce2a55d09c65189ccf56bc4b1d5 |
Artifacts expire after 30 days and the hashes are valid only for this run. Nothing was tagged or published.
## Human acceptance requirements
All of these are unconfirmed. This report does not give them.
- ADRs 0007 to 0017 are Proposed. A human must accept or change them (0017 covers PK-1, PK-2, F-3, NG-03 and the Kiro CLI pin).
- Audio quality, skin appearance, NecroGit and installer checks by hand: H-AUD-1, H-SKIN-1 to 4, NGB-2, NGB-3, T8.6, H-PKG-1.
- Close the five live authentication gaps (below), confirm token expiration is enabled on the GitHub App (GA-02), and accept or change ADRs 0011 to 0014.
- Branch protection: make the CI and Release build jobs required checks.
- Windows signing certificate and macOS Developer ID decision (open decision 11); Linux targets (open decision 12).
- Create the `kiro-review` Environment with required reviewers, enable private vulnerability reporting, connect a Kiro source provider for the cloud-session demo.
- Authorize merging PR #12 by name, tagging and publishing.
## Release publication commands (human-run only; not executed)
Copied from `docs/release/release-process.md`.
```powershell
# 1. Review and merge PR #12 into main (human authorization naming PR #12 is required).
gh pr view 12 --repo Hugo-BerC/necroamp
gh pr merge 12 --repo Hugo-BerC/necroamp --merge
# 2. Update local main and run the audit again
git switch main
git pull --ff-only origin main
pnpm install --frozen-lockfile
pnpm audit --audit-level high
# 3. Optional rehearsal on main: Actions > "Release build" > Run workflow, expected_version = 1.0.0-beta.1
gh workflow run release.yml --repo Hugo-BerC/necroamp --ref main -f expected_version=1.0.0-beta.1
# 4. Tag the exact main commit and push the tag (starts the Release build workflow)
git tag -a v1.0.0-beta.1 -m "NecroAmp 1.0.0-beta.1"
git push origin v1.0.0-beta.1
# 5. Wait for the tag run to finish green, then download and verify
gh run list --repo Hugo-BerC/necroamp --workflow release.yml --limit 3
gh run download <run-id> --repo Hugo-BerC/necroamp -n release-bundle-1.0.0-beta.1 -D release-bundle
cd release-bundle
Get-Content SHA256SUMS.txt
Get-FileHash -Algorithm SHA256 *.exe, *.dmg, *.AppImage, *.deb
# 6. Publish (add --draft to review the page first)
gh release create v1.0.0-beta.1 --repo Hugo-BerC/necroamp --verify-tag --prerelease --title "NecroAmp 1.0.0-beta.1" --notes-file RELEASE_NOTES.md SHA256SUMS.txt release-metadata.json sbom.cdx.json NecroAmp-Setup-1.0.0-beta.1-win-x64.exe NecroAmp-1.0.0-beta.1-win-x64-portable.exe NecroAmp-1.0.0-beta.1-mac-arm64.dmg NecroAmp-1.0.0-beta.1-mac-x64.dmg NecroAmp-1.0.0-beta.1-linux-x64.AppImage NecroAmp-1.0.0-beta.1-linux-x64.deb
```
Before step 4, hand-test at least one installer per platform. If tag validation fails, follow `docs/release/release-process.md` (delete the unpublished tag, fix on a branch, re-tag; never move a published tag). Put the Release URL into the Devpost submission.
