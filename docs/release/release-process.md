# Release process
Applies to `1.0.0-beta.1` and later. The version comes from `package.json` (`1.0.0-beta.1`, a pre-release). The tag form is `v<version>`. This document follows `.kiro/steering/tech.md` ("CI/CD") and kiroween rules 10, 11 and 13.
## Principles
- The workflow `.github/workflows/release.yml` builds, verifies and bundles. It never publishes. It has only `contents: read`, uses no secrets, and creates no tag, no GitHub Release and no pull request.
- Publication (tag, GitHub Release) is human-only and needs explicit human authorization.
- Every third-party Action is pinned by full commit SHA. Packaging runs `electron-builder --publish never` through `pnpm package`.
- The workflow runs on a pushed `v*` tag, on `workflow_dispatch` (repository write access required), and on `pull_request` when the change touches `.github/workflows/release.yml`, `package.json`, `pnpm-lock.yaml`, `resources/**`, `skins/**` or `src/main/**`. A pull request run is a rehearsal: it builds the merge ref with the `package.json` version and only uploads artifacts and checksums. It never runs on `pull_request_target` or `schedule`, uses no secrets and has `contents: read` only.
## What the workflow does
| Job | Runner | Result |
|---|---|---|
| `prepare` | ubuntu-24.04 | Reads `package.json` version. On a tag run: tag must equal `v<version>` and the tagged commit must be reachable from `main`. On a dispatch run (pull request runs skip the tag and ancestry checks and use the `package.json` version): input `expected_version` must equal the version. `docs/release/RELEASE_NOTES-<version>.md` must exist |
| `build` (matrix) | windows-2025, macos-15 (arm64), macos-15-intel (x64), ubuntu-24.04 | Frozen install, `pnpm package --<arch>`, harness build (`pnpm package:harness`), packaged smoke test, installer verification (`scripts/verify-installers.mjs`), per-platform `SHA256SUMS-<id>.txt`, artifact `installers-<id>` |
| `validate` | ubuntu-24.04 | Exactly one file per expected installer, every checksum verifies, no file lacks a checksum, required smoke tests passed. Writes `SHA256SUMS.txt`, `release-metadata.json`, `RELEASE_NOTES.md`, `dependency-inventory.json`, `dependency-licenses.json`. Uploads artifact `release-bundle-<version>` (30 days) |
Expected installers:
| Platform | Files | Signing state |
|---|---|---|
| Windows x64 | `NecroAmp-Setup-<v>-win-x64.exe` (NSIS), `NecroAmp-<v>-win-x64-portable.exe` | unsigned |
| macOS arm64 | `NecroAmp-<v>-mac-arm64.dmg` | ad-hoc signed, not notarized |
| macOS x64 | `NecroAmp-<v>-mac-x64.dmg` | ad-hoc signed, not notarized |
| Linux x64 | `NecroAmp-<v>-linux-x64.AppImage`, one `.deb` | unsigned |
Signing details and the future signing plan: `docs/release/signing-assessment.md`. No signing or notarization is claimed without evidence.
Packaged smoke test status: the suite in `tests/e2e-packaged/` and the installer verification are required gates on all four platforms (win-x64, mac-arm64, mac-x64, linux-x64); the `validate` job fails when either did not succeed. The result per platform is stored in `release-metadata.json` (`packagedSmokeTest`: `smoke` and `installers`). Making these jobs required status checks in branch protection is a repository setting that only a human can change. Shortcuts, SmartScreen and Gatekeeper prompts and human acceptance are not automated.
SBOM: `dependency-inventory.json` (`pnpm list --prod`) and `dependency-licenses.json` (`pnpm licenses list --prod`) list the production dependency graph. They are inventories, not a CycloneDX or SPDX document. A formal SBOM generator is not part of this beta.
## Human publish steps
All steps below are run by a maintainer. Agents do not run steps 1, 3 and 5.
1. Merge the release pull request into `main` (the maintainer names the pull request explicitly). Confirm `main` has `package.json` version `1.0.0-beta.1` and `docs/release/RELEASE_NOTES-1.0.0-beta.1.md`.
2. Optional rehearsal. In GitHub: Actions, "Release build", Run workflow on `main`, `expected_version` = `1.0.0-beta.1`. This produces the same bundle without a tag. Nothing is published.
3. Create and push the tag from the exact `main` commit:
   ```
   git switch main
   git pull --ff-only
   git tag -a v1.0.0-beta.1 -m "NecroAmp 1.0.0-beta.1"
   git push origin v1.0.0-beta.1
   ```
   The tag push starts the "Release build" workflow.
4. Wait for the workflow to finish green. Open the run summary. Check the checksum list and the `Packaged smoke test` line for each platform.
5. Download, verify and publish (replace `<run-id>` with the id of the tag run):
   ```
   gh run download <run-id> --repo Hugo-BerC/necroamp -n release-bundle-1.0.0-beta.1 -D release-bundle
   cd release-bundle
   sha256sum -c SHA256SUMS.txt
   gh release create v1.0.0-beta.1 --repo Hugo-BerC/necroamp --verify-tag --prerelease \
     --title "NecroAmp 1.0.0-beta.1" --notes-file RELEASE_NOTES.md \
     SHA256SUMS.txt release-metadata.json \
     NecroAmp-Setup-1.0.0-beta.1-win-x64.exe NecroAmp-1.0.0-beta.1-win-x64-portable.exe \
     NecroAmp-1.0.0-beta.1-mac-arm64.dmg NecroAmp-1.0.0-beta.1-mac-x64.dmg \
     NecroAmp-1.0.0-beta.1-linux-x64.AppImage ./*.deb
   ```
   On Windows PowerShell use `Get-FileHash -Algorithm SHA256` to compare with `SHA256SUMS.txt`, and replace `\` line continuations with a backtick or a single line. Use `--draft` as well if you want to review the release page before it goes public.
6. Put the Release URL into the Devpost submission.
If a validation step fails, fix the cause on a branch, merge, and delete the unpublished tag (`git push --delete origin v1.0.0-beta.1`, then `git tag -d v1.0.0-beta.1`) before re-tagging. Never move a published tag.
## Reproducible build steps
Goal: rebuild the same sources with the same toolchain and obtain functionally identical installers. Bit-for-bit identical output is not promised. NSIS, DMG and AppImage embed timestamps and compressor state, and macOS ad-hoc signatures are generated at build time. Compare installed contents and the ASAR file list instead of installer hashes.
Fixed inputs: Node from `.nvmrc` (24, `engines` `>=24.15.0 <25`), pnpm from `packageManager` (`10.34.9`), exact dependency pins plus `pnpm-lock.yaml`, Electron `45.5.0`, electron-builder `26.18.0`, and the configuration in the `build` block of `package.json`.
Steps (build each installer on its native OS):
```
git clone https://github.com/Hugo-BerC/necroamp.git
cd necroamp
git checkout v1.0.0-beta.1
corepack enable
pnpm install --frozen-lockfile
pnpm exec install-electron
# bash: export SOURCE_DATE_EPOCH="$(git log -1 --format=%ct)"
# PowerShell: $env:SOURCE_DATE_EPOCH = git log -1 --format=%ct
pnpm package --x64        # use --arm64 on Apple silicon for the arm64 DMG
```
Output is in `dist/`. Do not set `CSC_*`, `WIN_CSC_*` or `APPLE_*` variables for an unsigned build. `pnpm package` passes `--publish never`.
Check a local build:
```
pnpm exec playwright test -c playwright.packaged.config.ts   # set NECROAMP_PACKAGED_EXE for non-Windows layouts
```
## Other notes
- Dependency audit runs in the CI workflow (`pnpm audit --audit-level high`). Run `pnpm audit` again before tagging.
- No auto-update, telemetry or crash reporting is included (open decision 10 stays unresolved, no network call was added).
- A release is not accepted by humans until a maintainer says so. Nothing in this workflow or document records human acceptance.

## Kiro CLI pin (optional review workflow)

`.github/workflows/kiro-review.yml` installs Kiro CLI from a downloaded, SHA-256-verified installer script with a pinned version. The update procedure and its limit (integrity in transit only, no publisher signature documented) are in `docs/kiroween/kiro-cli.md`. The workflow is manual, outside the release path, and was not run on GitHub.

## Harness build

`pnpm package:harness` builds `dist-harness/` with the same code, fuses and asar settings as `pnpm package`, plus `necroampTestHarness: true` in the asar `package.json`. Only the runtime packaged tests use it. Never upload it. The shipped build rejects debugging switches (ADR 0017).
