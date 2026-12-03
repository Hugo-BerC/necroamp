# Demo music bundling report

Branch `feat/final-product-readiness`, FEAT-002. Platform measured: Windows x64 (electron-builder 26.18.0, Electron 45.5.0).
Version 1.0.0-beta.1 (package.json). macOS and Linux installers were not built here, so only the Windows numbers below are measured.

## Installer size

Same commit and same build, once with the staged pack (`build-demo/demo-music`) and once with it moved away (electron-builder skips the missing `extraResources` source with a warning).

| Artifact | Without demo music | With demo music | Increase |
|---|---|---|---|
| `NecroAmp-Setup-1.0.0-beta.1-win-x64.exe` (NSIS) | 123,371,902 B (117.7 MiB) | 327,046,028 B (311.9 MiB) | +203,674,126 B (+194.2 MiB, +165%) |
| `NecroAmp-1.0.0-beta.1-win-x64-portable.exe` | 112,255,385 B (107.1 MiB) | 316,634,614 B (302.0 MiB) | +204,379,229 B (+194.9 MiB, +182%) |

The pack is 213,524,439 B of audio plus about 0.5 MB of manifest, licences, evidence and cover (214,046,421 B in `resources/demo-music` unpacked). FLAC, OGG and MP3 do not compress further and the installer compressor saves only about 5% overall, so the installer grows by almost the full unpacked size. Re-encoding would shrink it but changes the verified originals and was excluded.
macOS DMG and Linux AppImage/DEB grow by a similar amount. Those figures are not measured.

## Verification run (Windows)

- `node scripts/demo-pack/fetch-originals.mjs`: 12 originals verified from the local copies (SHA-256 and size equal `provenance.json`).
- Live fetch: all 12 tracks downloaded from OpenGameArt into an empty temporary directory and verified (12 of 12). Two recorded download URLs returned HTTP 404 and were corrected, see `docs/engineering/demo-music-pack.md`.
- `pnpm package`: NSIS installer and portable build created. `pnpm package:harness` created `dist-harness`.
- `pnpm test:e2e:packaged`: 26 passed, 1 pre-existing opt-in screenshot test skipped. The new `tests/e2e-packaged/demo-music.spec.ts` covers: resources content and per-file SHA-256, first launch with 12 tracks and the first selected and paused, relaunch without duplicates, cleared playlist stays empty, File > Load demo music restores 12 and a second run adds nothing, a pre-existing `playlist.json` is untouched, persisted paths point inside the package `resources/demo-music`, and one track per format (FLAC, OGG, MP3, WAV) reports a duration, no media error and advancing time.
- `pnpm exec playwright test tests/e2e/demo-seed.spec.ts` (development build): 2 passed.

## Not verified

- The installers themselves were not installed and run (NSIS install, portable launch). The tests run the unpacked output of the same build (`dist/win-unpacked`, `dist-harness/win-unpacked`).
- No audio was heard. The tests prove decoding and advancing time in the media element, not audibility.
- macOS and Linux: not built or run. The macOS native File menu item is covered by unit and integration tests only.
- The CI fetch, cache and demo ZIP wiring (FEAT-003, `release.yml` and `ci.yml`) is written but was not exercised in GitHub Actions. With the version now `1.0.0-beta.2` the Windows installers measure 327,047,329 bytes (NSIS) and 316,311,437 bytes (portable), within 1,300 bytes of the figures above.
- Running the packaged app with the repository and `dist-demo` physically absent was not done. The code path never reads them, and the test asserts every persisted path is under the package `resources/demo-music`.
- The independent licence review of the pack remains a human gate (release checklist section 4).
