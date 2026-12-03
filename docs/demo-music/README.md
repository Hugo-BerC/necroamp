# Demo music pack

Tooling and provenance for the optional demo music pack (12 CC0 tracks: 3 each of MP3, FLAC, WAV, OGG). The pack is a folder opened with File > Open Folder, and the same files are bundled into the installers (see below). Nothing is published by these scripts. Audio and the zip are never committed (`dist-demo/` and `build-demo/` are gitignored).
- Fetch: `node scripts/demo-pack/fetch-originals.mjs` (or `pnpm demo:fetch`) downloads each `downloadUrl` into `dist-demo/originals`, fails with a non-zero exit unless the SHA-256 and size equal the record, and never substitutes a file. Verified files are kept, so a cache restore makes it a no-op.
- Stage: `node scripts/demo-pack/stage-demo.mjs` (or `pnpm demo:stage`) verifies the originals again and writes `build-demo/demo-music` (renamed audio, `manifest.json`, `LICENSES.md`, `README.md`, `provenance.json`, `evidence/`, `cover.png`). electron-builder copies it to `resources/demo-music`. `pnpm package` and `pnpm package:harness` run both first.
- CI cache key: `hashFiles('docs/demo-music/provenance.json')` over `dist-demo/originals`.

- `provenance.json`: source data per track (source URL, licence, original SHA-256, evidence path).
- `provenance.built.json`, `LICENSES.pack.md`, `README.pack.md`: copies of what the build wrote into the pack (distributed SHA-256, ffprobe data, modifications).
- Rebuild: put originals and evidence under `dist-demo/originals` and `dist-demo/evidence`, then run `node scripts/demo-pack/build-pack.mjs --ffprobe <path to ffprobe>`. The script verifies each original's hash, copies (no re-encoding), writes the pack, then the zip and its `.sha256`.
- No track needed conversion. Files were only renamed.

## Licensing evidence (permanent copy)

The licence evidence captured at acquisition time is preserved in the repository under `docs/demo-music/evidence/`: one OpenGameArt page snapshot per track, plus the CC0 1.0 deed and legal code. `docs/demo-music/evidence/SHA256SUMS` lists their hashes. `provenance.json` refers to these files by their original build path `dist-demo/evidence/<file>`; the file names are identical. The evidence records each uploader's CC0 declaration on OpenGameArt. It cannot independently prove that the uploader holds both composition and recording rights; that residual risk is inherent to third-party CC0 material.
