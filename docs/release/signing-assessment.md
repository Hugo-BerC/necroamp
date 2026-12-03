# Signing and notarization assessment

Status: assessment for `1.0.0-beta.1`, unchanged for `1.0.0-beta.2`: the signing configuration did not change, so the per-platform table below still applies. Bundling the demo music adds no signing or notarization. The larger DMGs and installers (about 194 MiB more) take longer to notarize and upload if signing is added later. Covers open decision 11 (code signing and notarization) and the Linux part of decision 12 in `.kiro/steering/structure.md`. Decision 11 remains a human decision. Nothing here is a human acceptance.

## Constraints applied

- No certificate was bought, no developer account was created, no external credential was generated.
- No operating-system protection is disabled or bypassed by the build or the documented install steps.
- Missing certificates do not fail a build. Each platform produces the best artifact it can, labelled with its real signing state.
- No secrets in the repository. Secret names below are placeholders for a future maintainer.
- No signing or notarization has been performed or verified by this assessment. Every "Evidence" cell below is empty until a CI run or a local check produces one.

## Per-platform status

| Platform | Artifacts | Signing state at beta.1 | Mechanism | Evidence of signing |
|---|---|---|---|---|
| Windows x64 | NSIS installer, portable exe | Unsigned | No Authenticode certificate available | None. Do not claim signed |
| macOS arm64 | DMG | Ad-hoc signed (not notarized) | `mac.identity: "-"`, `notarize: false` | Pending: `codesign -dv` output from a macOS runner |
| macOS x64 | DMG | Ad-hoc signed (not notarized) | Same as above | Pending: native x64 runner or `lipo`/`file` arch check plus `codesign -dv` |
| Linux x64 | AppImage, DEB | Unsigned | No signing applied | None. SHA-256 checksums only |

Labels for release notes and artifact tables: `unsigned`, `ad-hoc signed`, `signed (Authenticode)`, `signed (Developer ID)`, `notarized`. Use only the label that evidence supports. `ad-hoc signed` is not `signed` and is never `notarized`.

## Windows (Authenticode)

Requirement for a trusted install: an Authenticode certificate. An OV certificate builds SmartScreen reputation slowly. An EV certificate or a cloud signing service gives immediate reputation. All cost money or need an account, so none is used.

Unsigned behaviour:
- Browser download may show a warning. Running the installer or portable exe shows Microsoft Defender SmartScreen "Windows protected your PC", publisher "Unknown publisher". The user chooses More info, then Run anyway. This is the normal user-level path and needs no security setting changes.
- Corporate policies (AppLocker, WDAC, SmartScreen set to block) may refuse the file outright. That is a limitation, not something to work around.
- NSIS uninstaller and installer are unsigned too. The portable exe has no installer and no uninstall entry.

Builder behaviour: with no certificate configured, electron-builder skips signing and does not fail. Do not set `CSC_*` or `WIN_CSC_*` variables to empty strings in a way that changes this.

Future signing (not enabled): add repository secrets `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` (or a cloud signing provider's secrets), exposed only to the release build job on tag pushes, never to pull request runs. Verify with `Get-AuthenticodeSignature` in CI and record the output.

## macOS (Developer ID and notarization)

Requirement for a frictionless install: an Apple Developer Program membership ($99/year), a Developer ID Application certificate, hardened runtime plus entitlements, and notarization with stapling. None is available, so the beta is not notarized.

Ad-hoc signing (`identity: "-"`):
- Apple silicon refuses to run unsigned arm64 code, so an ad-hoc signature is the minimum for the arm64 build to launch at all. This is a permitted OS mechanism, not a bypass.
- An ad-hoc signature carries no developer identity. Gatekeeper treats a downloaded, quarantined, non-notarized app as from an unidentified developer and blocks the first launch.
- Fuse `resetAdHocDarwinSignature: true` in the builder config re-applies the ad-hoc signature after fuses are flipped. Without it the modified binary would have an invalid signature and crash on arm64.
- `hardenedRuntime: false` is correct for ad-hoc. Hardened runtime and entitlements matter only with a Developer ID identity. When that exists, set `hardenedRuntime: true` and add an entitlements file under `resources/` (no JIT beyond what Electron's helper entitlements need).

Installation limitation to document in release notes:
- macOS 14 and earlier: Control-click the app, choose Open, confirm.
- macOS 15 and later: the Control-click bypass was removed. After the first blocked launch, open System Settings, Privacy & Security, and choose Open Anyway for NecroAmp, then confirm. This uses the OS's own approval prompt.
- Removing the quarantine attribute with `xattr -d com.apple.quarantine` is a user-side step that weakens a protection for that file. Do not put it in the primary install instructions. If mentioned at all, mark it as the user's choice.

Future notarization (not enabled): secrets `CSC_LINK`, `CSC_KEY_PASSWORD`, and either `APPLE_API_KEY`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER` or `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`. Notarization needs network access to Apple. Run it only in the release job, then verify with `spctl -a -vv` and `xcrun stapler validate` and record the output. Notarization and stapling are the only things that justify the label `notarized`.

Architecture notes:
- arm64 and x64 DMGs: build on native runners where possible. Cross-building x64 on Apple silicon is unproven (backlog A9). If an x64 runner is not used, check the architecture with `file`/`lipo -archs` and treat launch as unverified.
- ASAR integrity on macOS stores the digest in `Info.plist`. Signing (including ad-hoc) happens after that is written. Verify the app launches from the DMG on at least one macOS runner before calling the artifact working.

## Linux

Linux has no OS-level code signing gate comparable to Windows or macOS.

- AppImage: no signature is applied. AppImage supports an embedded GPG signature, but it requires a maintainer key and tooling, and most launchers do not check it. Not used. The user marks the file executable (`chmod +x`) and runs it. Some distributions need FUSE 2 (`libfuse2`); document that.
- DEB: `dpkg -i` / `apt install ./file.deb` works without signing. Package files are not individually signed. Repository-level signing applies to APT repositories, which this project does not operate (no hosted infrastructure).
- Integrity for both comes from the published SHA-256 checksums. Checksums served from the same GitHub Release page prove transfer integrity only, not publisher identity. A signed checksum file or Sigstore attestation could be added later through GitHub-native `actions/attest-build-provenance`; that is optional and needs a decision from the user.
- Sandbox: Electron's chrome-sandbox helper needs setuid root or unprivileged user namespaces. The DEB sets this up on install. The AppImage cannot set it, so on systems that restrict user namespaces (for example Ubuntu 24.04 AppArmor policy) the AppImage may fail to start without `--no-sandbox`. Do not recommend `--no-sandbox`: it disables a renderer protection. Document the limitation and point those users at the DEB. Verification of this on a real runner is pending (ADR 0006, AUD-2).
- Token storage: without a Secret Service keyring, GitHub sign-in cannot persist a token (ADR 0001). Note in release notes.

## Builder wiring

State at assessment time (working tree, not yet committed by this step):

- Builder config is currently inline under `build` in `package.json`, not in `electron-builder.yml`. It already contains `mac.identity: "-"`, `mac.hardenedRuntime: false`, `mac.notarize: false`, `publish: null`, `electronFuses.resetAdHocDarwinSignature: true`, and no Windows signing fields. This matches the table above, so no builder change is needed from this assessment.
- The `package` script uses `--publish never`.
- The release-engineer agent cannot write `package.json` (desktop-engineer owns it) and did not create a parallel `electron-builder.yml`. Two config sources would conflict: electron-builder reads `electron-builder.yml` and ignores `build` when both exist. If the project wants the YAML file required by `tech.md` and `structure.md`, move the block there in one change and remove it from `package.json`. Owner: orchestrator or desktop-engineer.
- Unverified: whether electron-builder 26.18.0 accepts `mac.notarize: false` and `identity: "-"` exactly as written. Confirm with a macOS build log before relying on it (see electron.build mac configuration docs).

CI requirements (owner: release workflow):
1. Do not pass signing secrets on `pull_request` or to build-only jobs.
2. After each packaging job, run a platform check and write its output to the job summary and to the release notes table: `codesign -dv --verbose=4` and `lipo -archs` (macOS), `Get-AuthenticodeSignature` (Windows, expected `NotSigned`), `sha256sum` (all).
3. The artifact table in `docs/release/` must carry the signing label per file. A label upgrade requires pasted evidence.
4. A signing or notarization failure, once certificates exist, must fail only that platform job. Other platform jobs use `fail-fast: false`, so one platform cannot block the others.

## Open items needing a human

| Item | Decision owner |
|---|---|
| Buy or obtain Windows certificate and Apple Developer membership, or ship unsigned for the hackathon | User (decision 11) |
| Move builder config from `package.json` `build` to `electron-builder.yml` | Orchestrator / desktop-engineer |
| Optional build provenance attestation for checksums | User and architect |
| Confirm AppImage sandbox behaviour and macOS launch on real runners | qa-engineer with release-engineer |

## References

- electron.build: code signing, macOS target configuration, Windows signing.
- docs.github.com: artifact attestations.
- electronjs.org: Fuses, ASAR integrity.
