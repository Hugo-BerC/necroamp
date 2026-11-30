# Final report: CI/CD and packaging (PR #12), 1.0.0-beta.1

Branch `feature/ci-cd-packaging`, PR https://github.com/Hugo-BerC/necroamp/pull/12. Nothing was merged, tagged or published. Human acceptance checks are unconfirmed.

## Head and commits

- Code head observed in CI: `ef6ac55` (docs-only on top of `3cb2f3a`). This report is committed after it and changes no code or workflow.
- Delivery commits, oldest to newest: `b745fc0` CI remediation, `30cdee6` lint, `96624c8` `8d6b11b` `3a65dba` `afc4882` macOS e2e, `e6c5990` flaky afterEach, `d1e921e` `f4ecfc9` icons, `8634773` packaged e2e script, `f7a8ae0` release pull_request rehearsal trigger, `57905bf` Linux artifact names, `048354c` macOS per-arch DMG, `268e079` checksum coverage check, `4385026` evidence log, `6db96fc` spec and ADRs 0015-0016, `aa70d28` hooks, `80b3191` third-party notices, `8496011` release docs, `1ffe154` final gate, `3cb2f3a` RR-1..RR-4 fixes, `ef6ac55` security review revision.

## CI runs on the final head (`ef6ac55`)

| Run | Workflow | Result |
|---|---|---|
| 46470083422 (attempts 1 and 2) | CI | failure: only the macOS job did not complete (see below) |
| 46470083638 | Release build (rehearsal, `pull_request`) | success, all 6 jobs |

CI 46470083422 per job:

| Job | Result |
|---|---|
| Dependency audit | success |
| Quality (Linux) | success |
| Build, platform tests and e2e, ubuntu-24.04 | success |
| Build, platform tests and e2e, windows-2025 | success |
| Build, platform tests and e2e, macos-15 | cancelled in attempt 1 (job 142030318070) and in the rerun, attempt 2 (job 142046691404). Annotation: "The job was not acquired by Runner of type hosted even after multiple attempts. Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times." No step ran. |

The macOS CI job is therefore NOT observed green on `ef6ac55`. The cause is GitHub macOS arm64 runner capacity, not a code defect, and no fix applies. It is the same failure recorded for run 46443210074. The macOS CI job did pass on `268e079` (run 46457758578, all 5 jobs) and on `e6c5990` (run 46440402895). Code and workflow files have not changed since those runs, apart from `3cb2f3a` (SECURITY.md, docs, kiro-review.yml). That is an inference, not an observation of macOS on this head. Re-run the macOS job when capacity allows.

Release build 46470083638 jobs: Resolve and check version, Build mac-arm64, Build win-x64, Build mac-x64, Build linux-x64, Validate and bundle: all success. `release-metadata.json` records `published: false`, `trigger: pull_request`, commit `1c7dd62` (the PR merge ref).

Earlier runs on the same branch (46464221815 on `912c686`, 46466123601 and 46468452435) show cancelled macOS or Windows jobs. Cancellation was GitHub macOS capacity or `cancel-in-progress` after a newer push. No documented defect was found in them. Run 46464221815 on `912c686`: Windows and Linux success, macOS cancelled.

## Artifacts (release run 46470083638, 6 installers)

SHA-256 recomputed locally with `Get-FileHash` and equal to the `SHA256SUMS.txt` in the bundle.

| File | Bytes | SHA-256 |
|---|---|---|
| NecroAmp-Setup-1.0.0-beta.1-win-x64.exe | 122552023 | b0a7ed4a8211c81fdf6c32d80be6fb965a0fc88954611d6f0b09bc8c75dc7ee5 |
| NecroAmp-1.0.0-beta.1-win-x64-portable.exe | 111460928 | 30d875512a441e9a15a36da8e712e28b5e07460985127094684d01b6117eb192 |
| NecroAmp-1.0.0-beta.1-mac-arm64.dmg | 123014769 | af182429b27fe549f6ebd801096be76b52ef39e248084d51c9e90dfe7f4b2960 |
| NecroAmp-1.0.0-beta.1-mac-x64.dmg | 128963682 | 5eb3df34cd526841d8d4685ab8e5ec6ac6bc85ea20f2a1565f2203aa9055a115 |
| NecroAmp-1.0.0-beta.1-linux-x64.AppImage | 127056670 | 6a831497828f52138694b9f0318e80eaa914443dcfe1a9590a0c7ce92e4553ad |
| NecroAmp-1.0.0-beta.1-linux-x64.deb | 101728740 | eb0f4a4ed2b18343525b7c6b2f97458ee1cddebb5a96fca4bcd756ce7a93cd23 |

The bundle also holds `SHA256SUMS.txt`, `release-metadata.json`, `RELEASE_NOTES.md`, `dependency-inventory.json`, `dependency-licenses.json` and per-platform `smoke-*.txt`. The files are workflow artifacts (kept 30 days), downloaded to the gitignored `.agents/tasks/ci-cd-packaging/artifacts/run-46470083638`. Hashes differ from run 46457758609 (earlier head); builds are not reproducible and no such claim is made. Use the hashes of the run you publish from.

## Signing status

| Platform | Status | Evidence |
|---|---|---|
| Windows x64 | Unsigned | `Get-AuthenticodeSignature` on both exes: NotSigned (observed) |
| macOS arm64, x64 | Ad-hoc signed (identity `-`), not notarized | Workflow metadata and config. Not checked with `codesign` (no macOS host) |
| Linux x64 | Unsigned | Workflow metadata. Checksums only |

## Smoke evidence

Release run 46470083638 packaged smoke: win-x64 success (required), linux-x64 success (not required), mac-arm64 failure and mac-x64 failure (not required). The macOS failures are the static package-content tests (fuse offset and app.asar layout), which assume the Windows and Linux resource layout. Not adapted. Whether the macOS app itself works is unverified.

Local: `pnpm package` then `pnpm test:e2e:packaged` 11 passed (Windows). Final gate (`docs/release/final-gate-validation.md`, base `8496011`): typecheck, lint, format (fixed in `1ffe154`), `test:coverage` 2582 passed and 9 skipped, build, `test:e2e` 131 passed, `pnpm audit --audit-level high` exit 0 (2 moderate dev-only minimatch advisories), `pnpm audit --prod` clean. No installer, AppImage, DEB or DMG was installed or launched by hand.

## Update: runs on the report commit `c234715`

After the report was committed, CI run 46478663244 on `c234715` finished: success, all 5 jobs (Quality, Dependency audit, ubuntu-24.04, windows-2025 and macos-15 all success). Release build run 46478663234 on `c234715`: success, all 6 jobs, after one rerun of the failed job (attempt 1: Build mac-arm64 cancelled, "job was not acquired by Runner of type hosted", capacity). So the macOS CI job is observed green on `c234715`, which differs from `ef6ac55` only by this report. The artifacts of run 46478663234 were not downloaded, so the SHA-256 table above stays the one for run 46470083638. The commit that adds this section is docs-only and its own runs were not awaited.
## Final gate security verdict

From `docs/security/ci-cd-release-readiness-review.md` (independent security-reviewer, revised): "No High or Medium finding is open. Approved for this PR. RR-1 and RR-2 are recommended before a release tag. RR-4 needs a human decision."

Open Low and Info items: RR-1 (macOS and Linux fuses and package contents not verified in CI), RR-2 (no ASAR tamper test), RR-3 (Kiro CLI installer unpinned; the `kiro-review` Environment settings are assumed), RR-4 (`--remote-debugging-port`, `--user-data-dir` and `NECROAMP_GITHUB_CLIENT_ID` honored in packaged builds; human decision pending), RR-5 (unsigned and ad-hoc builds). This verdict is the reviewer's. It is not human acceptance.

## Remaining limitations

- macOS CI job not observed green on `ef6ac55` (runner capacity). Static packaged tests fail on macOS, so macOS fuses and contents are unverified.
- No installer was run by hand on any platform. Audio decoding is verified only on Windows (ADR 0006, AUD-2). The AppImage may not start where unprivileged user namespaces are restricted; use the DEB.
- Unsigned or ad-hoc builds: SmartScreen and Gatekeeper warn. Open decision 11 remains.
- `release.yml` has not run on `main` or on a tag. `workflow_dispatch` works only once it is on the default branch.
- No formal SBOM, no auto-update, builds not reproducible.
- F-3 (`app://` file race) must be reassessed before a public release. PK-1, PK-2 and NG-03 await a human security decision. NecroGit device flow was validated with mocks only, and no GitHub App is registered.
- Human acceptance of audio quality, skins, NecroGit and ADRs 0007-0014 is unconfirmed.
- Kiro hook PostTaskExec was configured but not observed firing. No MCP server or Power was used.
- Full list: `docs/release/known-limitations.md`.

## Human steps (not executed by the agent)

Prerequisites, in the GitHub UI: enable private vulnerability reporting (SECURITY.md); create the `kiro-review` Environment with required reviewers and move `KIRO_API_KEY` into it; re-run the macOS CI job on the PR head until it is green; record your acceptance decisions.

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
gh release create v1.0.0-beta.1 --repo Hugo-BerC/necroamp --verify-tag --prerelease --title "NecroAmp 1.0.0-beta.1" --notes-file RELEASE_NOTES.md SHA256SUMS.txt release-metadata.json NecroAmp-Setup-1.0.0-beta.1-win-x64.exe NecroAmp-1.0.0-beta.1-win-x64-portable.exe NecroAmp-1.0.0-beta.1-mac-arm64.dmg NecroAmp-1.0.0-beta.1-mac-x64.dmg NecroAmp-1.0.0-beta.1-linux-x64.AppImage NecroAmp-1.0.0-beta.1-linux-x64.deb
```

Before step 4, hand-test at least one installer per platform. If tag validation fails, follow `docs/release/release-process.md` (delete the unpublished tag, fix on a branch, re-tag; never move a published tag). Put the Release URL into the Devpost submission.
