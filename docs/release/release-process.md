# Release process
Applies to `1.0.0-beta.1` and later. The version comes from `package.json` (`1.0.0-beta.1`, a pre-release). The tag form is `v<version>`. This document follows `.kiro/steering/tech.md` ("CI/CD") and kiroween rules 10, 11 and 13.
## Principles
- The workflow `.github/workflows/release.yml` builds, verifies and bundles. It never publishes. It has only `contents: read` at workflow level (checkout needs it and no job needs more), uses no secrets, and creates no tag, no GitHub Release and no pull request. Each third-party Action pin was resolved against its upstream tag with the GitHub API (checkout v6.1.0, setup-node v6.5.0, upload-artifact v7.0.2, download-artifact v8.0.2); all four match.
- Publication (tag, GitHub Release) is human-only and needs explicit human authorization.
- Every third-party Action is pinned by full commit SHA. Packaging runs `electron-builder --publish never` through `pnpm package`.
- The workflow runs on a pushed `v*` tag, on `workflow_dispatch` (repository write access required), and on `pull_request` when the change touches `.github/workflows/release.yml`, `package.json`, `pnpm-lock.yaml`, `resources/**`, `scripts/**`, `skins/**`, `src/main/**`, `tests/e2e-packaged/**`, `LICENSE` or `THIRD_PARTY_NOTICES.md`. A pull request run is a rehearsal: it builds the merge ref with the `package.json` version and only uploads artifacts and checksums. It never runs on `pull_request_target` or `schedule`, uses no secrets and has `contents: read` only.
## What the workflow does
| Job | Runner | Result |
|---|---|---|
| `prepare` | ubuntu-24.04 | Reads `package.json` version. On a tag run: tag must equal `v<version>` and the tagged commit must be reachable from `main`. On a dispatch run (pull request runs skip the tag and ancestry checks and use the `package.json` version): input `expected_version` must equal the version. `docs/release/RELEASE_NOTES-<version>.md` must exist |
| `build` (matrix) | windows-2025, macos-15 (arm64), macos-15-intel (x64), ubuntu-24.04 | Frozen install, `pnpm package --<arch>`, harness build (`pnpm package:harness`), packaged smoke test, installer verification (`scripts/verify-installers.mjs`), per-platform `SHA256SUMS-<id>.txt`, artifact `installers-<id>` |
| `validate` | ubuntu-24.04 | Exactly one file per expected installer, every checksum verifies, no file lacks a checksum, required smoke tests passed. Generates `sbom.cdx.json`. Writes `release-metadata.json`, `SHA256SUMS.txt` (all bundle files), `RELEASE_NOTES.md`, `dependency-inventory.json`, `dependency-licenses.json`. Then `sha256sum -c` and `scripts/verify-release-bundle.mjs` must agree with the real files, the metadata commit and the SBOM serial number. Uploads artifact `release-bundle-<version>` (30 days) |
| `reproducibility` | ubuntu-24.04 | Measurement only (`continue-on-error`, not needed by `validate`): builds the linux-x64 unpacked app twice and compares hashes (see Reproducible build steps). Uploads `reproducibility-report` |
Expected installers:
| Platform | Files | Signing state |
|---|---|---|
| Windows x64 | `NecroAmp-Setup-<v>-win-x64.exe` (NSIS), `NecroAmp-<v>-win-x64-portable.exe` | unsigned |
| macOS arm64 | `NecroAmp-<v>-mac-arm64.dmg` | ad-hoc signed, not notarized |
| macOS x64 | `NecroAmp-<v>-mac-x64.dmg` | ad-hoc signed, not notarized |
| Linux x64 | `NecroAmp-<v>-linux-x64.AppImage`, one `.deb` | unsigned |
Signing details and the future signing plan: `docs/release/signing-assessment.md`. No signing or notarization is claimed without evidence.
Packaged smoke test status: the suite in `tests/e2e-packaged/` and the installer verification are required gates on all four platforms (win-x64, mac-arm64, mac-x64, linux-x64); the `validate` job fails when either did not succeed. The result per platform is stored in `release-metadata.json` (`packagedSmokeTest`: `smoke` and `installers`). Making these jobs required status checks in branch protection is a repository setting that only a human can change. Shortcuts, SmartScreen and Gatekeeper prompts and human acceptance are not automated.
SBOM: `scripts/generate-sbom.mjs` writes `bundle/sbom.cdx.json`, a CycloneDX 1.6 JSON document: the production dependency graph from `pnpm list --prod --depth Infinity --json`, licenses from `pnpm licenses list --prod --json`, and the Electron runtime as a `framework` component, with package URLs `pkg:npm/...`. The serial number is a UUID derived from the source commit and the timestamp is `SOURCE_DATE_EPOCH`, so one commit gives one file. The generator validates the document against the CycloneDX 1.6 JSON schema, and `tests/release/generate-sbom.test.ts` does the same for a fixture. The file is not committed. To keep a copy next to the docs run `node scripts/generate-sbom.mjs docs/release/sbom.cdx.json` and do not commit the result. The generator is the devDependency `@cyclonedx/cyclonedx-library` 10.5.1 (license Apache-2.0 per the registry; no lifecycle script, and `strictDepBuilds` stayed on) with optional peers `packageurl-js` 2.0.1, `ajv` 8.20.0, `ajv-formats` 3.0.1 and `ajv-formats-draft2019` 1.6.1 (all MIT). They are development-only and are not part of any installer. `dependency-inventory.json` and `dependency-licenses.json` remain as raw inventories.

Release metadata: `release-metadata.json` records `commit` (the exact source commit: the pull request head SHA on `pull_request` events, `github.sha` otherwise), `workflowCommit` (`github.sha`, the merge commit on pull requests), `sourceDateEpoch`, `workflowRun`, `runAttempt`, `toolchain` (Node, pnpm, Electron, electron-builder), `signingState`, `packagedSmokeTest` (`smoke` and `installers` per platform), `sbom` and `files` (name, bytes, sha256). `SHA256SUMS.txt` is written last and covers every other bundle file, including `release-metadata.json`.

Installer verification (`scripts/verify-installers.mjs`), per platform: installs or unpacks each installer (NSIS silent install and uninstall, portable start, DMG mount and copy, AppImage extract, DEB extract). It runs the static packaged suite on the installed layout, checks that no test, fixture, docs, agent or source-map path is on disk, that `app.asar` holds no test-only dependency and no harness flag, that `LICENSE`, `THIRD_PARTY_NOTICES.md` and the skin license records are present, and that the installed app stays alive and writes its profile. On Linux it also checks that the `.desktop` `Icon=` names a hicolor icon and that the hicolor and AppImage icons are the repository icons.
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
     SHA256SUMS.txt release-metadata.json sbom.cdx.json \
     NecroAmp-Setup-1.0.0-beta.1-win-x64.exe NecroAmp-1.0.0-beta.1-win-x64-portable.exe \
     NecroAmp-1.0.0-beta.1-mac-arm64.dmg NecroAmp-1.0.0-beta.1-mac-x64.dmg \
     NecroAmp-1.0.0-beta.1-linux-x64.AppImage ./*.deb
   ```
   On Windows PowerShell use `Get-FileHash -Algorithm SHA256` to compare with `SHA256SUMS.txt`, and replace `\` line continuations with a backtick or a single line. Use `--draft` as well if you want to review the release page before it goes public.
6. Put the Release URL into the Devpost submission.
If a validation step fails, fix the cause on a branch, merge, and delete the unpublished tag (`git push --delete origin v1.0.0-beta.1`, then `git tag -d v1.0.0-beta.1`) before re-tagging. Never move a published tag.
## Reproducible build steps
Goal: rebuild the same sources with the same toolchain and obtain functionally identical installers. Bit-for-bit identical output is not promised. NSIS, DMG and AppImage embed timestamps and compressor state, and macOS ad-hoc signatures are generated at build time. Compare installed contents and the ASAR file list instead of installer hashes.
Measured result (`scripts/check-reproducibility.mjs`: `electron-vite build` plus `electron-builder --dir`, twice from one checkout, `SOURCE_DATE_EPOCH` set):

| Where | `out/` files | Unpacked files | `app.asar` SHA-256 (both builds) | Differences |
|---|---|---|---|---|
| Windows x64, local (Node 24.22.3) | 54 | 152 (`win-unpacked`) | `47d80a22...387169f` | none |
| Linux x64, CI run 46518809983, job `reproducibility` | 54 | 151 (`linux-unpacked`) | `47d80a22...387169f` | none |

So the build output and the unpacked application directory were identical across two builds on each of those two platforms, and the `app.asar` hash is the same on Windows and Linux. Not measured, so not claimed: NSIS, portable, DMG, AppImage and DEB installer hashes, macOS builds, and builds on different machines or Node patch versions.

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
