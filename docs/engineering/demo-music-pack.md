# Demo music pack
Status: bundled into the installers by the build (FEAT-002) and still available as a standalone folder or zip. Nothing was uploaded, tagged or released (decision D6, rule 13). Publication needs explicit human authorization.

This document replaces the description of the first 10-track build (Kevin MacLeod CC BY tracks, a CC BY-SA track, a derived WAV). That build was dropped. The shipped pack is the 12-track CC0 pack described here.

## Summary
- 12 instrumental dark-ambient and dark-fantasy tracks, 3 each of MP3, FLAC, WAV and OGG.
- Every track is CC0 1.0, as declared by its uploader on OpenGameArt.org. CC0 needs no attribution; credits are a courtesy.
- Files are the authors' originals. Nothing was converted or re-encoded, only renamed (`conversions` is empty for every track in `provenance.json`).
- The pack is a folder for File > Open Folder. NecroAmp does not import M3U files. `necroamp-demo.m3u` is included for other players only.
- The audio is third-party CC0 material, not covered by the MIT licence of the source code. `docs/assets.md` links to the provenance record. No audio is committed (`dist-demo/` and `build-demo/` are gitignored).
- Installers bundle the pack under `resources/demo-music` (about 214 MB unmodified). See `docs/release/demo-music-bundling-report.md` for the measured size cost.

## Tracks
| # | Title | Artist | Format | Distributed file name |
|---|---|---|---|---|
| 1 | The World Fell Silent | Tsorthan Grove | FLAC | `01-tsorthan-grove-the-world-fell-silent.flac` |
| 2 | Dark Alleys, Dark Times | section31 | OGG | `02-section31-dark-alleys-dark-times.ogg` |
| 3 | Dark City | cinameng | MP3 | `03-cinameng-dark-city.mp3` |
| 4 | Vampire's Piano | TAD | WAV | `04-tad-vampire-s-piano.wav` |
| 5 | Morbid Technology | Tsorthan Grove | FLAC | `05-tsorthan-grove-morbid-technology.flac` |
| 6 | Great Labyrinth (Orchestral dungeon music) | MintoDog | OGG | `06-mintodog-great-labyrinth-orchestral-dungeon-music.ogg` |
| 7 | The 9th Circle | Joth | MP3 | `07-joth-the-9th-circle.mp3` |
| 8 | Orbital Graveyard | vitalezzz | WAV | `08-vitalezzz-orbital-graveyard.wav` |
| 9 | Corrupted Minds | vitalezzz | FLAC | `09-vitalezzz-corrupted-minds.flac` |
| 10 | Dark Theme | JaggedStone | OGG | `10-jaggedstone-dark-theme.ogg` |
| 11 | Abandon Hope | cinameng | MP3 | `11-cinameng-abandon-hope.mp3` |
| 12 | Ambience of a Fallen Age | Umplix | WAV | `12-umplix-ambience-of-a-fallen-age.wav` |

Track 12 is published on OpenGameArt as "Ambience of a Fallen Age"; its audio file is named "The Abyss".

## Sources of truth in the repository
- `docs/demo-music/provenance.json`: per-track source URL, download URL, licence, original SHA-256 and size, evidence paths.
- `docs/demo-music/provenance.built.json`, `LICENSES.pack.md`, `README.pack.md`: copies of what the build wrote into the pack.
- `docs/demo-music/README.md`: tooling and rebuild steps.
- `scripts/demo-pack/build-pack.mjs`: the build script. Needs `dist-demo/originals` and `dist-demo/evidence` (untracked) and FFprobe.

## Bundled in the app
- Build: `scripts/demo-pack/fetch-originals.mjs` downloads and verifies the originals (`downloadUrl`, SHA-256 and size from `provenance.json`; fails closed, never substitutes). `scripts/demo-pack/stage-demo.mjs` copies them under their distributed names into `build-demo/demo-music` with `manifest.json` (schemaVersion 1), the licence documents, the evidence and an original cover. `extraResources` ships it as `resources/demo-music`. In CI the verified `dist-demo/originals` directory is cached with `actions/cache` keyed on `hashFiles('docs/demo-music/provenance.json')` (workflow wiring: FEAT-003).
- Runtime: main resolves `process.resourcesPath/demo-music` (unpackaged development: `build-demo/demo-music`). It never reads `dist-demo` or a worktree. The manifest is parsed with a strict Zod schema (relative `tracks/<name>.<ext>` only, no traversal, at most 64 tracks).
- First launch: when neither `playlist.json` nor the `demo-seed.json` marker exists in the user-data directory, main writes `playlist.json` with the 12 tracks and the first one selected, then the marker. It does not start playback. An existing `playlist.json` (including one with zero items, which means the user cleared it, or an unreadable one) or an existing marker means nothing is written. If saving fails no marker is written and the next launch retries.
- Persisted paths: `playlist.json` stores absolute paths. When the install location changes (update to another directory, AppImage mount) demo paths are re-pointed to the current `resources/demo-music` on load.
- File > Load Demo Music (`library:load-demo`): appends the demo tracks that are not in the playlist (deduplicated by path in main), keeps the current selection, selects the first track only when nothing was selected, and never plays.
- Tracks show the manifest title and artist. They carry no embedded artwork, so the project cover (`scripts/demo-pack/cover.svg`) is used.
- Test-only: with `NECROAMP_E2E_USER_DATA` applied (never in a packaged build) seeding is off unless `NECROAMP_E2E_SEED_DEMO=1`, so other e2e suites keep an empty playlist.
- Download URLs: two `downloadUrl` values were corrected in `provenance.json` because the recorded URLs returned HTTP 404 (`dark-alleys-dark-times` and `the-9th-circle`). The replacements were taken from the saved OpenGameArt page snapshots and accepted only because the downloaded bytes match the recorded SHA-256 and size. No hash, licence or source URL changed.
## Artifacts (untracked, in `dist-demo/`)
`necroamp-demo-music.zip` and `necroamp-demo-music.zip.sha256`. The zip holds the tracks, `necroamp-demo.m3u`, `README.md`, `LICENSES.md`, `provenance.json`, `evidence/` and `SHA256SUMS`. Release checklist section 4 lists the verification already done.

## Verification performed
- The build script verifies each original's SHA-256 against `provenance.json` before copying.
- The release checklist records that all checksums matched and the zip hash equals the sidecar.
- `tests/e2e/demo-pack.spec.ts` opened the folder in NecroAmp and played all 12 tracks. This was automated. Nobody listened to the audio.

## Not verified and known weak points (for the human licence reviewer)
- OpenGameArt licence labels are uploader declarations. The platform does not verify authorship, and sole authorship is not independently verifiable beyond the account.
- Content ID registration cannot be checked from outside the platform. Authors with their own YouTube channels (for example ruskerdax) were excluded to reduce this risk. Zero risk cannot be proven.
- The FLAC and WAV files were checked for brick-wall lowpass signatures, which is a heuristic and not proof of lossless origin.
- Track 10 ("Dark Theme", JaggedStone) is a 2014 upload described by its author as music "used in an abandoned project".
- macOS and Linux playback of the pack is not verified.
- The independent licence review has not happened. It is a human gate in `docs/release/release-checklist.md` section 4.
