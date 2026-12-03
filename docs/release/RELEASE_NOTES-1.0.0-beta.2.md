# NecroAmp 1.0.0-beta.2
Pre-release. Not published: no tag and no GitHub Release exist for this version. Code. Listen. Repeat.
NecroAmp is an open-source desktop music player for developers, inspired by the customizable players of the Winamp era. It works fully offline, has no telemetry, and needs no account.
## What changed since the 1.0.0-beta.1 notes
`1.0.0-beta.1` was never tagged, so these notes cover everything since then.
- Built-in demo music: every installer carries 12 CC0-licensed tracks (3 each of MP3, FLAC, WAV and OGG). On the first launch with no saved playlist, NecroAmp loads them, selects the first track and does not start playing. A saved or deliberately cleared playlist is never touched and the tracks are never duplicated. File > Load Demo Music restores them on demand. Nothing is downloaded at run time.
- Installer size: the audio adds about 194 MiB. Measured on Windows x64: NSIS installer 327,047,329 bytes (117.7 MiB before the audio was added, 311.9 MiB now), portable 316,311,437 bytes. The macOS and Linux installers grow by a similar amount, which was not measured.
- Demo music licensing: each track is dedicated to the public domain (CC0 1.0) by its uploader on OpenGameArt.org, which does not verify authorship. The tracks are the unmodified originals, renamed only. Provenance, source URLs and SHA-256 values are in `THIRD_PARTY_NOTICES.md`, the SBOM (`sbom.cdx.json`) and `resources/demo-music/LICENSES.md`. The cover image is original project artwork.
- NecroGit is public-only. Search public repositories, open one by `owner/name` or URL, browse files, read source and READMEs, and view public GitHub Actions runs, all without an account. The "My Repositories" list was removed, and a private repository is reported as not found even when signed in.
- Optional sign-in with your own GitHub account through the GitHub App Device Flow, opened in your system browser. The signed-in account is shown and you can sign out. Tokens live only in the operating system credential store. NecroAmp does not refresh tokens, because it embeds no client secret. When a token expires or is revoked, you sign in again. The official Client ID is injected at build time from the repository secret `NECROAMP_GITHUB_CLIENT_ID`. Builds made without it (local builds, forks, pull request rehearsals) start normally and show sign-in as not set up.
- Skins: Foundation (embedded fallback), Morgul Revenant, Analog 1984, Biomechanical Nightmare and Necrotic Laboratory. Skins are declarative data, not code.
- Release hardening: the dependency audit is clean after a build-time `tar` override (`docs/security/dependency-audit-tar-advisories.md`). The installer verification now fails when the bundled demo music is missing or altered, and when a private key, GitHub token or client secret pattern appears in the application.
## Features
- Local playback of MP3, WAV, FLAC and OGG, with playlists that persist between sessions.
- Ten-band graphic equalizer, spectrum and waveform visualizations.
- Skin engine with the skins listed above.
- NecroGit (optional): read-only browsing of public GitHub repositories. The app is fully usable without it.
## Downloads
File names follow `package.json` (`artifactName`). Replace `<version>` with the released version.
| Platform | File | Signing state |
|---|---|---|
| Windows x64 | `NecroAmp-Setup-<version>-win-x64.exe`, `NecroAmp-<version>-win-x64-portable.exe` | unsigned |
| macOS Apple silicon | `NecroAmp-<version>-mac-arm64.dmg` | ad-hoc signed, not notarized |
| macOS Intel | `NecroAmp-<version>-mac-x64.dmg` | ad-hoc signed, not notarized |
| Linux x64 | `NecroAmp-<version>-linux-x64.AppImage`, `NecroAmp-<version>-linux-x64.deb` | unsigned |
| Demo music (optional, also inside every installer) | `necroamp-demo-music.zip` with `necroamp-demo-music.zip.sha256` | not applicable |
The release bundle also holds `sbom.cdx.json`, `release-metadata.json` and `SHA256SUMS.txt`. Verify downloads with `SHA256SUMS.txt`. OS warnings for unsigned builds are explained in `docs/release/install.md`. There is no auto-update.
## Known limitations
See `docs/release/known-limitations.md`. In short: no person has run an installer by hand, nobody has listened to the demo music through the app, audio quality, skins and NecroGit have no human acceptance yet, no account other than the owner's has completed a sign-in, the Windows and Linux builds are unsigned and the macOS builds are ad-hoc signed and not notarized, and the installers are large.
## License
MIT for the application. Bundled artwork is original or licensed, recorded in each skin's `LICENSE-ASSETS.md` and `docs/assets.md`. The demo music is licensed per track (CC0 1.0) and is not covered by the MIT licence.