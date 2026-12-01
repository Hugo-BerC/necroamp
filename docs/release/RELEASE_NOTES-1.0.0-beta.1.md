# NecroAmp 1.0.0-beta.1
Pre-release. Code. Listen. Repeat.
NecroAmp is an open-source desktop music player for developers, inspired by the customizable players of the Winamp era. It works fully offline, has no telemetry, and needs no account.
## Features
- Local playback of MP3, WAV, FLAC and OGG, with playlists that persist between sessions.
- Ten-band graphic equalizer, spectrum and waveform visualizations.
- Skin engine with three built-in skins: Foundation, Morgul Revenant (dark fantasy) and Analog 1984 (vintage Hi-Fi). Skins are declarative data, not code.
- NecroGit (optional, opt-in): read-only GitHub repository browsing. The app is fully usable without it.
## Downloads
| Platform | File | Signing state |
|---|---|---|
| Windows x64 | `NecroAmp-Setup-1.0.0-beta.1-win-x64.exe`, `NecroAmp-1.0.0-beta.1-win-x64-portable.exe` | unsigned |
| macOS Apple silicon | `NecroAmp-1.0.0-beta.1-mac-arm64.dmg` | ad-hoc signed, not notarized |
| macOS Intel | `NecroAmp-1.0.0-beta.1-mac-x64.dmg` | ad-hoc signed, not notarized |
| Linux x64 | `NecroAmp-1.0.0-beta.1-linux-x64.AppImage`, `.deb` | unsigned |
The release bundle also holds `sbom.cdx.json` (CycloneDX 1.6) and `release-metadata.json` (source commit and file hashes). Verify downloads with `SHA256SUMS.txt`: `sha256sum -c SHA256SUMS.txt` (Linux), `shasum -a 256 -c SHA256SUMS.txt` (macOS), or `Get-FileHash -Algorithm SHA256 <file>` (PowerShell).
## Installing: operating-system warnings
These builds are not signed with a purchased certificate. Your operating system will warn you. This is expected for this beta.
- **Windows:** SmartScreen shows "Windows protected your PC" and "Unknown publisher". Choose More info, then Run anyway. Managed machines that block unsigned software may refuse the file.
- **macOS:** the app is not notarized, so Gatekeeper blocks the first launch. On macOS 14 and earlier, Control-click the app, choose Open, and confirm. On macOS 15 and later, try to open the app once, then open System Settings, Privacy & Security, and choose Open Anyway for NecroAmp.
- **Linux:** no signature check is applied. For the AppImage run `chmod +x` on it first. Install the DEB with `sudo apt install ./<file>.deb`.
## Known limitations
- The release build runs an automated smoke test of the packaged app and an installer check on Windows x64, macOS arm64, macOS x64 and Linux x64 (see `docs/release/final-report.md` for the run ids). No person has launched any installer, DMG, AppImage or DEB by hand, and decoding of some formats (for example Ogg Opus) may differ by platform.
- Automated installer checks cover NSIS silent install and uninstall, the portable executable, DMG mount and copy, AppImage extraction and DEB extraction. Shortcuts, SmartScreen and Gatekeeper prompts are not automated.
- Audible playback quality, skin appearance and NecroGit have not had human acceptance yet.
- NecroGit sign-in uses the NecroAmp GitHub App (Device Authorization Flow, read-only, no client secret). On Windows, a human completed a real sign-in in a dev build and in a packaged test-harness build, and automation then checked repository browsing, Actions runs, encrypted token storage, restart persistence and sign-out. Not observed live: private repository access, revocation on GitHub, token expiry and refresh, sign-in on the normal packaged build, macOS and Linux. Tokens expire after about 8 hours and are not refreshed (that needs a client secret), so you sign in again. Sign out is local; revoke the app in GitHub Settings > Applications. See `docs/testing/github-app-device-flow-validation.md`. On Linux without a system keyring, a GitHub token cannot be stored (storage fails closed instead of writing plain text).
- No auto-update. Download new versions manually.
- No gapless playback promise. No audio notifications.
- Third-party skin installation and Winamp `.wsz` import are not supported.
## Security notes
Renderer sandbox, context isolation and a strict Content Security Policy are enabled. Electron fuses are set for production and DevTools is disabled in packaged builds. The ASAR integrity fuse is enabled, and Electron supports integrity validation on Windows and macOS only, for `app.asar` only (not Linux, not the skins in `resources/`). The shipped app refuses debugging switches such as `--remote-debugging-port`. The release build reads the fuses from each platform's binary, compares the embedded ASAR integrity hash with the real `app.asar` header on Windows and macOS, and runs a tamper test (one changed byte in a copy of `app.asar`) on Windows and macOS. Linux has no ASAR integrity enforcement. Every app carries `LICENSE` and `THIRD_PARTY_NOTICES.md`, and the bundle carries a CycloneDX SBOM (`sbom.cdx.json`). See `SECURITY.md` and `docs/release/signing-assessment.md`.
## License
MIT. Bundled artwork is original or licensed, recorded in each skin's `LICENSE-ASSETS.md`.
