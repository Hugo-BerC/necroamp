# NecroAmp 1.0.0-beta.2 (DRAFT)
DRAFT. Not published. No tag exists. The version in `package.json` is still `1.0.0-beta.1`. Raising it to `1.0.0-beta.2` is a human step listed in `release-checklist.md`. If the maintainer instead ships `1.0.0-beta.1` (which was never tagged), rename this file and adjust the file names below.

Pre-release. Code. Listen. Repeat.

NecroAmp is an open-source desktop music player for developers, inspired by the customizable players of the Winamp era. It works fully offline, has no telemetry, and needs no account.

## What changed since the 1.0.0-beta.1 notes
- Skins: the bundled set is now Foundation (embedded fallback), Morgul Revenant, Analog 1984, Biomechanical Nightmare and Necrotic Laboratory. Skins stay declarative data, not code.
- NecroGit sign-in: the official NecroAmp GitHub App Client ID is injected at build time from the GitHub Actions Secret `NECROAMP_GITHUB_CLIENT_ID` (ADR 0018, Proposed). Official release builds fail without it. Builds made without it (local, CI, forks) start normally and show sign-in as not set up.
- Release hardening: dependency audit is clean after a build-time `tar` override (`docs/security/dependency-audit-tar-advisories.md`). The asset register covers every skin asset and the AI reference images (`docs/assets.md`).
- Demo music pack: a separate download of 12 freely licensed tracks (MP3, WAV, FLAC, OGG) for trying the player. It is not part of any installer. Open it with File > Open Folder. Each track keeps its own licence, listed in the pack's `LICENSES.md`.

## Features
- Local playback of MP3, WAV, FLAC and OGG, with playlists that persist between sessions.
- Ten-band graphic equalizer, spectrum and waveform visualizations.
- Skin engine with the skins listed above.
- NecroGit (optional, opt-in): read-only GitHub repository browsing. The app is fully usable without it.

## Downloads
File names follow `package.json` (`artifactName`). Replace `<version>` with the released version.

| Platform | File | Signing state |
|---|---|---|
| Windows x64 | `NecroAmp-Setup-<version>-win-x64.exe`, `NecroAmp-<version>-win-x64-portable.exe` | unsigned |
| macOS Apple silicon | `NecroAmp-<version>-mac-arm64.dmg` | ad-hoc signed, not notarized |
| macOS Intel | `NecroAmp-<version>-mac-x64.dmg` | ad-hoc signed, not notarized |
| Linux x64 | `NecroAmp-<version>-linux-x64.AppImage`, `.deb` | unsigned |
| Demo music (optional) | `necroamp-demo-music.zip` with `necroamp-demo-music.zip.sha256` | not applicable |

The release bundle also holds `sbom.cdx.json` and `release-metadata.json`. Verify downloads with `SHA256SUMS.txt`. OS warnings for unsigned builds are explained in `docs/release/install.md`.

## Known limitations
See `docs/release/known-limitations.md`. In short: no person has run an installer by hand, audio quality, skins and NecroGit have no human acceptance yet, there is no auto-update, and several ADRs are Proposed.

## License
MIT for the application. Bundled artwork is original or licensed, recorded in each skin's `LICENSE-ASSETS.md` and `docs/assets.md`. Demo music is licensed per track and is not covered by the MIT licence.
