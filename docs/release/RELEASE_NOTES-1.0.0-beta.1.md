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
Verify downloads with `SHA256SUMS.txt`: `sha256sum -c SHA256SUMS.txt` (Linux), `shasum -a 256 -c SHA256SUMS.txt` (macOS), or `Get-FileHash -Algorithm SHA256 <file>` (PowerShell).
## Installing: operating-system warnings
These builds are not signed with a purchased certificate. Your operating system will warn you. This is expected for this beta.
- **Windows:** SmartScreen shows "Windows protected your PC" and "Unknown publisher". Choose More info, then Run anyway. Managed machines that block unsigned software may refuse the file.
- **macOS:** the app is not notarized, so Gatekeeper blocks the first launch. On macOS 14 and earlier, Control-click the app, choose Open, and confirm. On macOS 15 and later, try to open the app once, then open System Settings, Privacy & Security, and choose Open Anyway for NecroAmp.
- **Linux:** no signature check is applied. For the AppImage run `chmod +x` on it first. Install the DEB with `sudo apt install ./<file>.deb`.
## Known limitations
- Only Windows x64 has a validated packaged build (automated smoke test of the packaged executable). The macOS and Linux builds are produced on native runners but were not validated by hand, and decoding of some formats (for example Ogg Opus) may differ by platform.
- No installer, DMG, AppImage or DEB has been launched by hand. Automated checks of fuses and package contents ran on the Windows build only; they failed on macOS because the tests assume the Windows layout.
- Installer and uninstaller behavior is not covered by automated tests.
- Audible playback quality, skin appearance and NecroGit have not had human acceptance yet.
- NecroGit sign-in: no GitHub App is registered by the project in this beta, and device-flow sign-in has been tested against mocks only. On Linux without a system keyring, a GitHub token cannot be stored (storage fails closed instead of writing plain text).
- No auto-update. Download new versions manually.
- No gapless playback promise. No audio notifications.
- Third-party skin installation and Winamp `.wsz` import are not supported.
## Security notes
Renderer sandbox, context isolation and a strict Content Security Policy are enabled. Electron fuses are set for production and DevTools is disabled in packaged builds. The ASAR integrity fuse is enabled, and Electron supports integrity validation on Windows and macOS only, for `app.asar` only (not Linux, not the skins in `resources/`). No test yet tampers with `app.asar`. Fuses and package contents were verified automatically on Windows x64 only. The macOS and Linux builds are unverified for these controls. See `SECURITY.md` and `docs/release/signing-assessment.md`.
## License
MIT. Bundled artwork is original or licensed, recorded in each skin's `LICENSE-ASSETS.md`.
