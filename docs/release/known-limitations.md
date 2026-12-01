# Known distribution limitations: 1.0.0-beta.1

Every item is taken from the repository records named in the last column. "Pending" means no evidence exists yet. Nothing here records human acceptance.

## Distribution

| Limitation | Detail | Source |
|---|---|---|
| Unsigned Windows installers | No Authenticode certificate. SmartScreen warns. `Get-AuthenticodeSignature` on both Windows installers from run 46457758609: NotSigned | `signing-assessment.md`, `ci-execution-evidence.md` |
| macOS not notarized | Ad-hoc identity (`-`), no Developer ID, no notarization. Gatekeeper blocks first launch. The ad-hoc signature has not been inspected with `codesign` (no macOS host here) | `signing-assessment.md` |
| Linux unsigned | Checksums only | `signing-assessment.md` |
| No public download | No tag and no GitHub Release exist. Installers are CI workflow artifacts (30 days) | `release-process.md` |
| Release workflow never ran on `main` | `workflow_dispatch` is only available once `release.yml` is on the default branch. The rehearsal ran through a `pull_request` trigger on PR #12 | `ci-execution-evidence.md` |
| No auto-update | Open decision 10. The app makes no update check. Download new versions by hand | `structure.md` |
| SBOM scope | `sbom.cdx.json` (CycloneDX 1.6, 72 components) lists production npm dependencies and Electron. It has no hashes, no Chromium or Node components and does not describe the installers. `THIRD_PARTY_NOTICES.md` lists production licenses | `release-process.md` |
| Installers are not reproducible | Only the unpacked tree and `app.asar` were measured identical across two builds (Windows local, Linux CI). Installer hashes differ between runs. Compare against the `SHA256SUMS.txt` of the artifact you downloaded | `release-process.md` |
| macOS license notice location unverified | LICENSE and `THIRD_PARTY_NOTICES.md` ship in `Contents/Resources`. The test does not require Electron and Chromium notice files on macOS, because their location inside the framework was not inspected (SEC-RC-05) | `packaged-smoke.spec.ts` |
| macOS update may need a new sign-in | The ad-hoc signature changes between builds, so Keychain access to a stored token can fail and the app asks again (SEC-RC-11) | `github-token-store.ts` |

## Platform validation
Evidence: Release build run 46601174965 and CI run 46601175265 on head 7630ae0 (see `final-report.md`). Static package checks, runtime smoke (harness build), installer checks and the Windows and macOS ASAR tamper tests ran in CI on every row below. Nobody installed or ran an installer by hand.
| Platform | State |
|---|---|
| Windows x64 | Packaged smoke test and NSIS install and uninstall, portable launch pass in CI. Local packaged suite 22 passed, 1 skipped. Pending: human acceptance |
| Linux x64 | Packaged smoke test (including audio decode and playback), AppImage extraction and DEB content checks pass in CI. ASAR integrity is not enforced by Electron on Linux, so no tamper assertion exists there. AppImage and DEB were never installed or run by hand |
| macOS arm64 and x64 | Packaged smoke test (native menu through System Events, audio, skins), DMG checks and the ASAR tamper tests pass in CI. Gatekeeper behavior and the DMG drag-install were not exercised by hand. Not notarized |
Supported platforms are Windows, macOS and Linux (x64, and arm64 on macOS).## Product limits that affect users

- Audio: MP3, WAV, FLAC and OGG are targeted. Decoding by hand is verified only on Windows (ADR 0006, finding AUD-2), for example Ogg Opus. The CI smoke test decodes and plays a fixture on every platform. No gapless promise. No audio notifications.
- Human acceptance of audio quality, skin appearance and NecroGit is pending. ADRs 0007 to 0014 are Proposed or provisional.
- NecroGit: no GitHub App is registered by the project and the device flow was validated with mocks only (`docs/engineering/github-auth-setup.md`). Packaged builds ignore `NECROAMP_GITHUB_CLIENT_ID` (NG-03, fixed in code), so the packaged beta shows sign-in as unavailable until the maintainer registers a GitHub App and sets `BUILT_IN_CLIENT_ID`. Public browsing works. Linux without a keyring cannot store a token (ADR 0001).
- Linux AppImage may not start on distributions that restrict unprivileged user namespaces (for example Ubuntu 24.04). Use the DEB. Unverified on a real runner.
- Skins: only the three built-in skins. Third-party skin installation, archives and Winamp `.wsz` import are not supported.
- Packaged builds reject `--remote-debugging-port`, `--inspect` and other debug, certificate-bypass and sandbox-disabling switches in the `--name`, `-name` and `/name` forms (PK-1, fixed in code, exit 78). Proxy switches are not blocked. The argv supplier is the invoking user. Chromium may start before the application code runs; the measured behavior on the Windows build is in ADR 0017. `--user-data-dir` stays allowed (PK-2, accepted by design). Both decisions are Proposed and need human acceptance.
- File protocol race (F-3, Low): reassessed and accepted for packaged builds, because the renderer is served from inside `app.asar`. The `media://` path serves the user's own files and keeps a same-user residual (ADR 0017, Proposed).

## Open follow-ups
- Hand-test the AppImage, DEB, both DMGs and both Windows installers.
- Decide signing (open decision 11) and Linux targets (open decision 12).
- Make the Release build jobs required status checks in branch protection (repository setting, human).
- Register a GitHub App and set `BUILT_IN_CLIENT_ID` so NecroGit sign-in works in packaged builds.
- Connect a source provider in Kiro web settings to retry the cloud-session demonstration.