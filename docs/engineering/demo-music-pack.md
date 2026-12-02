# Demo music pack
Status: built locally, not published. Nothing was uploaded, tagged or released (decision D6, rule 13). Publication needs explicit human authorization.

This document replaces the description of the first 10-track build (Kevin MacLeod CC BY tracks, a CC BY-SA track, a derived WAV). That build was dropped. The shipped pack is the 12-track CC0 pack described here.

## Summary
- 12 instrumental dark-ambient and dark-fantasy tracks, 3 each of MP3, FLAC, WAV and OGG.
- Every track is CC0 1.0, as declared by its uploader on OpenGameArt.org. CC0 needs no attribution; credits are a courtesy.
- Files are the authors' originals. Nothing was converted or re-encoded, only renamed (`conversions` is empty for every track in `provenance.json`).
- The pack is a folder for File > Open Folder. NecroAmp does not import M3U files. `necroamp-demo.m3u` is included for other players only.
- The pack is not bundled in any installer, is not covered by the MIT licence of the source code or by `docs/assets.md`, and no audio is committed (`dist-demo/` is gitignored).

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
