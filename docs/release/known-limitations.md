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
| No formal SBOM | `dependency-inventory.json` and `dependency-licenses.json` are inventories, not CycloneDX or SPDX. `THIRD_PARTY_NOTICES.md` lists production licenses | `release-process.md` |
| Builds are not reproducible | A local Windows rebuild gave different sizes and hashes than the CI build (different machine and commit). Reproducible builds are not claimed. Compare against the `SHA256SUMS.txt` of the artifact you downloaded | `packaging-validation-report.md` |

## Platform validation

| Platform | State |
|---|---|
| Windows x64 | Packaged executable smoke test passes locally (11 of 11) and the `win-x64` packaged smoke job succeeded in CI run 46457758609. Installer install and uninstall are not automated and not run by hand. Pending: human acceptance |
| Linux x64 | Built on a native runner. Packaged smoke test passed in CI, but it is a non-required check and the runtime part is skipped off Windows. AppImage and DEB were never installed or run by hand |
| macOS arm64 and x64 | Built on native runners. The packaged smoke test failed in CI on both: the static package-content tests assume the Windows and Linux resource layout (fuse offset read returned -1, app.asar and skins path check). The test was not adapted. Whether the macOS app itself works is unverified. Decoder support, window chrome (ADR 0009) and menus are unverified |

Supported platforms are Windows, macOS and Linux (x64, and arm64 on macOS). Only Windows x64 is tested at the packaged-executable level.

## Product limits that affect users

- Audio: MP3, WAV, FLAC and OGG are targeted. Decoding per platform is not verified outside Windows (ADR 0006, finding AUD-2), for example Ogg Opus. No gapless promise. No audio notifications.
- Human acceptance of audio quality, skin appearance and NecroGit is pending. ADRs 0007 to 0014 are Proposed or provisional.
- NecroGit: no GitHub App is registered by the project and the device flow was validated with mocks only (`docs/engineering/github-auth-setup.md`). Packaged builds read `NECROAMP_GITHUB_CLIENT_ID` (finding NG-03, open). Linux without a keyring cannot store a token (ADR 0001).
- Linux AppImage may not start on distributions that restrict unprivileged user namespaces (for example Ubuntu 24.04). Use the DEB. Unverified on a real runner.
- Skins: only the three built-in skins. Third-party skin installation, archives and Winamp `.wsz` import are not supported.
- Packaged build exposes Chromium switches such as `--remote-debugging-port` and `--user-data-dir` to a local process of the same user (findings PK-1, PK-2). Open, awaiting a human security decision.
- File protocol race (F-3, Low, accepted temporarily): mandatory reassessment before the first public release. Pending.

## Open follow-ups

- Adapt the packaged smoke tests for the macOS resource layout, then re-run on macOS runners.
- Hand-test the AppImage, DEB, both DMGs and both Windows installers.
- Decide signing (open decision 11) and Linux targets (open decision 12).
- Re-run `pnpm audit` (or the CI "Dependency audit" job) on the final head before release.
