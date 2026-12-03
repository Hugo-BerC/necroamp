# Install, build and release instructions

Applies to `1.0.0-beta.2`. The installers bundle 12 demo tracks, so the app has music on first launch (see "Demo music"). No GitHub Release exists yet, so there is no download link. Publication needs explicit human authorization (`release-process.md`). Until then, get installers from a CI run artifact (see "Get an installer") or build from source.

Signing state of every installer: no purchased code-signing certificate and no Apple Developer account are used. Your operating system will warn you. This is expected for this beta. Evidence and plan: `signing-assessment.md`. Known gaps: `known-limitations.md`.

## Get an installer

| Platform | File | Signing state |
|---|---|---|
| Windows x64 | `NecroAmp-Setup-1.0.0-beta.2-win-x64.exe` (NSIS), `NecroAmp-1.0.0-beta.2-win-x64-portable.exe` | unsigned (observed: `Get-AuthenticodeSignature` returned NotSigned) |
| macOS Apple silicon | `NecroAmp-1.0.0-beta.2-mac-arm64.dmg` | ad-hoc signed per build configuration, not notarized (not checked with `codesign`) |
| macOS Intel | `NecroAmp-1.0.0-beta.2-mac-x64.dmg` | ad-hoc signed per build configuration, not notarized (not checked with `codesign`) |
| Linux x64 | `NecroAmp-1.0.0-beta.2-linux-x64.AppImage`, `NecroAmp-1.0.0-beta.2-linux-x64.deb` | unsigned |

Pending: a public download location. Today the installers exist only as workflow artifacts (GitHub Actions, "Release build", artifact `release-bundle-1.0.0-beta.2`, kept 30 days). Signed in to GitHub with repository access, download one with `gh run download <run-id> --repo Hugo-BerC/necroamp -n release-bundle-1.0.0-beta.2`. Run IDs: `ci-execution-evidence.md`.

## Demo music
Every installer carries 12 CC0-licensed tracks (MP3, FLAC, WAV, OGG) in its `resources/demo-music` folder. On the first launch with no saved playlist, NecroAmp loads them, selects the first track and does not start playing. It does this once: a playlist you saved or cleared is never touched, and the tracks are never duplicated. File, Load Demo Music adds them again on request. No network is needed. The installers are about 200 MB larger because of the audio (Windows NSIS 327,047,329 bytes with the tracks against 123,371,902 bytes without, see `demo-music-bundling-report.md`). `necroamp-demo-music.zip` is the same pack as a separate download for use with other players. Licences and credits: `LICENSES.md` in the app resources and `THIRD_PARTY_NOTICES.md`.

## Verify the download

Compare the SHA-256 of the file with `SHA256SUMS.txt` from the same bundle.

- Windows PowerShell: `Get-FileHash -Algorithm SHA256 .\NecroAmp-Setup-1.0.0-beta.2-win-x64.exe`
- Linux: `sha256sum -c SHA256SUMS.txt`
- macOS: `shasum -a 256 -c SHA256SUMS.txt`

`SHA256SUMS.txt` covers every file in the bundle (installers, `necroamp-demo-music.zip` and its `.sha256`, `sbom.cdx.json`, `release-metadata.json`, `RELEASE_NOTES.md`, the dependency inventory and licenses, and the per-platform `smoke-*.txt`), so `sha256sum -c SHA256SUMS.txt` verifies the whole bundle. In PowerShell, run this loop in the bundle folder:

```
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $hash, $name = $_ -split '\s+', 2
  $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $name).Hash.ToLower()
  '{0} {1}' -f $(if ($actual -eq $hash) { 'OK  ' } else { 'FAIL' }), $name
}
```

`release-metadata.json` records the exact source commit (`commit`; for a pull request run this is the pull request head commit and `workflowCommit` is the synthetic merge commit), the run id, toolchain versions, and the size and SHA-256 of each file. A checksum proves the file matches the CI build. It does not prove who built it. There is no signature.

## Windows (x64)

1. Run `NecroAmp-Setup-1.0.0-beta.2-win-x64.exe`. The installer is per-user, lets you pick the install folder and creates Start menu and desktop shortcuts. Or run the portable `.exe` directly: it needs no installation and writes no uninstall entry.
2. Microsoft Defender SmartScreen shows "Windows protected your PC" with publisher "Unknown publisher". Choose **More info**, then **Run anyway**. The browser may also warn on download.
3. Managed computers (AppLocker, WDAC, SmartScreen set to block) can refuse unsigned files. NecroAmp does not work around that.

Uninstall through Settings, Apps. The uninstaller keeps your user data (`deleteAppDataOnUninstall: false`). Installer and uninstaller behavior has no automated test.

## macOS (arm64 and x64)

Minimum supported OS versions are not verified by any test. Use the DMG that matches your processor.

1. Open the DMG and drag NecroAmp to Applications.
2. The app is not notarized, so Gatekeeper blocks the first launch ("cannot be opened because the developer cannot be verified").
   - macOS 14 and earlier: Control-click NecroAmp, choose **Open**, confirm **Open**.
   - macOS 15 and later: try to open the app once. Then open **System Settings, Privacy & Security** and choose **Open Anyway** next to NecroAmp, and confirm.
3. These are the operating system's own approval prompts. This guide does not tell you to strip the quarantine attribute. Doing that weakens a protection for that file and is your choice.

No macOS installer has been launched by hand. The CI release build mounts each DMG, copies the app, runs the packaged static checks on the copy and checks that it starts and stays alive (`scripts/verify-installers.mjs`). That is automation, not human acceptance.

## Linux x64

AppImage (no installation):

```
chmod +x NecroAmp-1.0.0-beta.2-linux-x64.AppImage
./NecroAmp-1.0.0-beta.2-linux-x64.AppImage
```

DEB (Debian, Ubuntu and derivatives):

```
sudo apt install ./NecroAmp-1.0.0-beta.2-linux-x64.deb
```

AppImages need FUSE 2 (`libfuse2`) on some distributions. On systems that restrict unprivileged user namespaces (for example Ubuntu 24.04 with its AppArmor policy), the AppImage may fail to start because Electron's sandbox helper cannot be set up. Use the DEB there. Do not run with `--no-sandbox`: it disables a renderer protection. Neither behavior was tested here (pending). Linux has no signature gate, so no OS warning is expected. Without a system keyring (Secret Service or kwallet), GitHub sign-in cannot store a token: storage fails closed and never writes a plain-text token.

## Licenses and SBOM

Every installed app carries the project `LICENSE` and `THIRD_PARTY_NOTICES.md` in its `resources` directory (macOS: `NecroAmp.app/Contents/Resources`). Windows and Linux builds also carry Electron's own license (`LICENSE.electron.txt`) and the Chromium notices (`LICENSES.chromium.html`) next to the executable. The bundle also holds `sbom.cdx.json`, a CycloneDX 1.6 JSON SBOM of the production dependencies and the Electron runtime, tied to the source commit. To regenerate it after `pnpm install`: `node scripts/generate-sbom.mjs sbom.cdx.json`. NecroAmp has no auto-update: download new versions manually.

## Build from source

Requirements: Node.js 24 LTS (`>=24.15.0 <25`, `.nvmrc` = 24) and pnpm 10.34.9 (`packageManager`). On Windows PowerShell call `pnpm.cmd`. Build each installer on its own operating system. Cross-building is not validated.

```
pnpm install --frozen-lockfile
pnpm build           # electron-vite build into out/
pnpm package         # electron-vite build, then electron-builder --publish never; output in dist/
```

Package one platform and architecture: `pnpm package --win --x64`, `pnpm package --linux --x64`, or `pnpm package --mac dmg:arm64` / `--mac dmg:x64`. Lifecycle scripts are deny-by-default (`pnpm-workspace.yaml`). `pnpm package` never publishes.

Packaged smoke test (Windows x64, after `pnpm package`): `pnpm test:e2e:packaged`. Set `NECROAMP_CAPTURE_SCREENSHOTS=1` to refresh `docs/screenshots/packaged-*.png`. Do not run it while another NecroAmp is open.

Other checks: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:coverage`, `pnpm test:e2e`.

Regenerate `THIRD_PARTY_NOTICES.md` after a dependency change: `node scripts/generate-third-party-notices.mjs`.

## Release process

CI (`.github/workflows/ci.yml`) runs on pull requests: quality, dependency audit, and build, platform tests and e2e on Windows, macOS and Linux. The "Release build" workflow (`.github/workflows/release.yml`) builds all installers, runs the packaged smoke test, writes checksums and uploads a bundle. It never publishes, never tags and has `contents: read` only. Tagging and creating a GitHub Release are human steps listed in `release-process.md`. Nothing in this repository has published a release.
