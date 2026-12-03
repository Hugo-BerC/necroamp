# Final readiness validation (FEAT-003, release preparation)
Branch `feat/final-product-readiness`, version `1.0.0-beta.2`. Local host: Windows x64, PowerShell, Node 24.22.3. Nothing was pushed, tagged, published or merged. No human acceptance is recorded here.
## Reconciliation
PRs #16 to #20 are merged, no PR is open, and CI on `main` at `b8cc81a` was green when this work started, so there was no failing CI to fix.
## Changes
- `package.json` version `1.0.0-beta.2`. The draft notes were renamed to `RELEASE_NOTES-1.0.0-beta.2.md` (the `prepare` job requires that exact name) and rewritten.
- `release.yml` and `ci.yml`: `actions/cache` v6.1.0 (pinned by commit `55cc8345863c7cc4c66a329aec7e433d2d1c52a9`) restores `dist-demo/originals`, then `fetch-originals.mjs` verifies every file. Added to every release matrix runner and to the CI `platform` matrix. New `demo-zip` job (ubuntu-24.04) builds and verifies `necroamp-demo-music.zip`; `validate` needs it and puts the ZIP and its `.sha256` in the bundle. `permissions` stay `contents: read`. The Client ID is still passed only on tag pushes to the two build steps, so `workflow_dispatch` and `pull_request` rehearsals build with it empty and `NECROAMP_RELEASE_BUILD=false`.
- `build-pack.mjs` uses `zip` on Linux because GNU tar cannot write a zip with `tar -a`.
- `write-release-metadata.mjs` records `demoMusic`. `verify-release-bundle.mjs` requires the ZIP and its sidecar, checks the sidecar hash and requires 12 SBOM data components that match `provenance.json`.
- `sbom-lib.mjs`, `generate-sbom.mjs`: demo tracks as `data` components (CC0-1.0, source URL, licence URL, SHA-256). `generate-third-party-notices.mjs` and `THIRD_PARTY_NOTICES.md`: demo music section with the 12 tracks.
- `scripts/installer-checks.mjs` and `verify-installers.mjs`: `resources/demo-music` must hold the manifest, `LICENSES.md`, `provenance.json`, `cover.png` and exactly the 12 tracks with the recorded SHA-256. `app.asar` and `out/` must contain no private key block, GitHub token or client secret assignment.
- Docs: `release-process.md`, `release-checklist.md`, `install.md`, `known-limitations.md`, `signing-assessment.md`, `platform-matrix.md` (new), `demo-music-bundling-report.md`.
## Commands run and results (local, Windows)
| Command | Result |
|---|---|
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm format:check` | pass |
| `pnpm test` | 205 files passed, 1 skipped; 2763 tests passed, 9 skipped (the skips existed before) |
| `pnpm exec vitest run tests/release` | 4 files, 31 tests passed. New: `release-bundle.test.ts` (complete bundle passes; missing ZIP, altered ZIP, sidecar mismatch, missing installer, SBOM without a track, SBOM with a wrong hash all fail) and `installer-checks.test.ts` (missing, altered and extra tracks, missing `LICENSES.md`, secret patterns) |
| `pnpm package` (no Client ID in the environment) | pass, 4 min 19 s. `NecroAmp-Setup-1.0.0-beta.2-win-x64.exe` 327,047,329 bytes, `NecroAmp-1.0.0-beta.2-win-x64-portable.exe` 316,311,437 bytes |
| `node scripts/verify-installers.mjs` | 11 of 11 passed, including the new demo resource check (12 unaltered tracks) and the secret scan; NSIS silent install and uninstall, portable start |
| `node scripts/generate-sbom.mjs` | CycloneDX 1.6 schema valid, 84 components, 12 of them `data` with CC0-1.0, source URL and SHA-256 |
## Not verified
- GitHub Actions: no run of the changed `release.yml` or `ci.yml` exists. The cache step, the `demo-zip` job (`apt` ffmpeg, `zip`, `unzip`), macOS and Linux packaging with the demo music, and a six-installer bundle through `verify-release-bundle.mjs` are unproven. The bundle script was exercised only on a synthetic bundle in `release-bundle.test.ts`.
- `build-pack.mjs` was not run here (no `ffprobe` on this host). The ZIP itself was built earlier with the same script on the pre-release branch and verified there.
- The workflows were not linted with `actionlint`.
- macOS and Linux installer sizes, and any installer run by hand, are not measured.
- No tag and no publication. Tagging, merging and publishing remain human gates (`release-process.md`).