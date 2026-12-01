# Packaging validation report: 1.0.0-beta.1

Branch `feature/ci-cd-packaging`, PR #12 (open, not merged). Sources: local commands run on 2026-11-30 on a Windows x64 host, the CI and release run logs listed in `ci-execution-evidence.md`, and `docs/testing/packaged-smoke-report.md`. Pending items are marked pending. This report records no human acceptance.

## Configuration under test

| Item | Value |
|---|---|
| Builder | electron-builder 26.18.0, configuration in the `build` field of `package.json`, run as `pnpm package` = `electron-vite build && electron-builder --publish never` |
| Electron | 45.5.0 |
| Targets | Windows x64 NSIS and portable. macOS arm64 and x64 DMG. Linux x64 AppImage and DEB |
| Skins | `extraResources` copies `skins/` to `resources/skins/` (outside the ASAR) |
| ASAR | enabled, `npmRebuild: false`, `publish: null` |
| Fuses | RunAsNode off, cookie encryption on, NODE_OPTIONS off, inspect arguments off, embedded ASAR integrity on, only-load-from-ASAR on, browser V8 snapshot off, file-protocol extra privileges off, `resetAdHocDarwinSignature` on |
| Signing | none configured. `no code signing certificate configured, signing is skipped` appears in the local build log |

## Local Windows x64 packaging (this step)

| Check | Command | Result |
|---|---|---|
| Build and package | `pnpm.cmd package` | exit 0. Produced `dist/win-unpacked`, the NSIS installer and the portable exe |
| Packaged smoke test with screenshots | `NECROAMP_CAPTURE_SCREENSHOTS=1 pnpm.cmd test:e2e:packaged` against `dist/win-unpacked/NecroAmp.exe` | 11 passed, 0 failed, 0 skipped (1.0 min) |
| Screenshots | written by test 11 | `docs/screenshots/packaged-foundation.png`, `packaged-morgul-revenant.png`, `packaged-analog-1984.png` |

Local installers (this machine, not the CI bundle):

| File | Bytes | SHA-256 |
|---|---|---|
| `NecroAmp-Setup-1.0.0-beta.1-win-x64.exe` | 122552026 | `c3ed12dedbcb4e50fc3d06743fc88d9157edfb0586b1eea72215f2df01fb1ff0` |
| `NecroAmp-1.0.0-beta.1-win-x64-portable.exe` | 111460925 | `e5837f75521d9c88faa91723e2cb2b85afbf3211801cac9e4e9fbdff37b162f8` |

These differ from the CI build of the same version (sizes differ by one byte and hashes differ). The build is not claimed reproducible. Use the CI `SHA256SUMS.txt` for the artifact you distribute.

## What the packaged smoke test verifies (Windows x64)

The suite `tests/e2e-packaged/` runs the real `NecroAmp.exe` over CDP (the inspect fuse is off, so Playwright Electron mode cannot attach). Tests: fuse bytes in the binary; package contents (`app.asar` present, built-in skins in `resources/skins/`, no tests, fixtures, `.agents`, `.kiro`, `docs`, `wasm-media-encoders`, `axe-core` in the package); startup on `app://renderer/` with no console error; production configuration visible from the renderer; DevTools stay closed; skin discovery and runtime switching to all three skins; in-app menu; a seeded playlist restores, plays, and the equalizer, spectrum and waveform draw; NecroGit workspace opens offline; clean shutdown with exit code 0; opt-in screenshots. Details and gaps: `docs/testing/packaged-smoke-report.md`.

## Per-platform packaging in CI (release run 46457758609, head 268e079)

| Job | Result | Packaged smoke test |
|---|---|---|
| Resolve and check version | success | not applicable |
| Build win-x64 | success | success (required) |
| Build linux-x64 | success | success (not required) |
| Build mac-arm64 | success | failure (not required) |
| Build mac-x64 | success | failure (not required) |
| Validate and bundle | success | not applicable |

The macOS smoke failures come from the static package-content tests, which assume the Windows and Linux resource layout (fuse offset -1, app.asar and skins path check). The tests were not adapted. This is an open follow-up and it means macOS packaging is unvalidated.

Signing state observed or declared:

| Platform | State | Evidence |
|---|---|---|
| Windows x64 | unsigned | `Get-AuthenticodeSignature` returned NotSigned for both installers downloaded from run 46457758609 |
| macOS arm64, x64 | ad-hoc, not notarized | configuration `identity: "-"`, `notarize: false`, and workflow metadata. Not inspected with `codesign` (no macOS host). Pending |
| Linux x64 | unsigned | no signing configured |

Artifact checksums: all six installers were downloaded and their local `Get-FileHash` SHA-256 matched the bundle `SHA256SUMS.txt`. The table is in `ci-execution-evidence.md`.

## Not validated (pending)

- Installing, launching and uninstalling any installer by hand (NSIS install, shortcuts, uninstall, portable exe, both DMGs, AppImage, DEB).
- macOS and Linux runtime behavior of the packaged app, including audio decoding per platform (ADR 0006, AUD-2).
- Notarization and `codesign` output.
- Realpath and junction behavior inside the packaged ASAR on real hardware beyond the smoke test (finding F-3 reassessment before the first public release).
- A `workflow_dispatch` or tag run of the release workflow on `main`. Only pull request rehearsals ran.
- Human acceptance of audio, skins and NecroGit.

## Open findings that touch packaging

PK-1 (packaged build honors `--remote-debugging-port`) and PK-2 (`--user-data-dir`): open, need a human security decision. NG-03 (packaged builds read `NECROAMP_GITHUB_CLIENT_ID`): open. F-3 reassessment: open. See `known-limitations.md`.
