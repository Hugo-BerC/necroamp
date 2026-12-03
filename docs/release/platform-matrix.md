# Platform matrix
Status for `1.0.0-beta.2`. "By hand" means a person ran it. "CI" means a GitHub Actions run. "Local" means a run in this workspace by an agent. Nothing here is human acceptance. Details of the older CI runs: `ci-execution-evidence.md` and `final-report.md`.
## Targets
| Platform | Files | Signing state | Needs |
|---|---|---|---|
| Windows x64 | NSIS installer, portable exe | unsigned (SmartScreen warns) | Windows 10 or later (not tested per version) |
| macOS arm64 | DMG | ad-hoc signed, not notarized (Gatekeeper blocks the first launch) | Apple silicon |
| macOS x64 | DMG | ad-hoc signed, not notarized | Intel Mac |
| Linux x64 | AppImage, DEB | unsigned | FUSE 2 for AppImage; DEB recommended where user namespaces are restricted |
Not built: Windows arm64, Linux arm64, rpm, snap, flatpak.
## What was tested, where and how
| Check | Windows x64 | macOS arm64 and x64 | Linux x64 |
|---|---|---|---|
| Unit, integration and property tests | Local on this branch: 205 files passed, 1 skipped (2763 tests passed, 9 skipped) | CI on `main` (beta.1 era) | CI on `main` (beta.1 era) |
| `pnpm package` with the demo music | Local on this branch: NSIS and portable built | Not built | Not built |
| Packaged smoke suite | Local on the FEAT-002 commit: 26 passed, 1 opt-in screenshot test skipped (includes the demo seeding tests on the unpacked package) | CI on beta.1 only | CI on beta.1 only |
| Installer verification (`scripts/verify-installers.mjs`) | Local on this branch: 11 of 11 passed. NSIS silent install, demo resources, secret scan, static suite, start, uninstall; portable start | CI on beta.1 only (no demo checks yet) | CI on beta.1 only (no demo checks yet) |
| Demo music seeding (first launch, no duplicates, cleared playlist, Load Demo Music) | Local, packaged unpacked build and development build | Menu item covered by unit tests only | Not run |
| Audio actually heard | No | No | No |
| Installer run by hand | No | No | No |
| `release.yml` with cache, `demo-zip` job and six installers | Not run in GitHub Actions yet | Not run | Not run |
The CI rehearsal for this version has not run, because nothing has been pushed from this branch. It runs when a pull request is opened (the paths filter in `release.yml` matches) or when a maintainer starts "Release build" with `workflow_dispatch`. Until then the Linux and macOS packaging of the demo music, the `zip` based ZIP build on Linux and the new bundle checks on a real six-installer bundle are unproven.
## Signing and notarization limits
See `signing-assessment.md`. No certificate or Apple Developer account is used. Windows and Linux builds are unsigned, macOS builds carry only an ad-hoc signature and are not notarized. No signing is claimed anywhere without evidence.