# Demo music pack

Tooling and provenance for the optional demo music pack (12 CC0 tracks: 3 each of MP3, FLAC, WAV, OGG). The pack is a folder opened with File > Open Folder. It is prepared as an independent Release asset and is not published. Audio and the zip are never committed (`dist-demo/` is gitignored).

- `provenance.json`: source data per track (source URL, licence, original SHA-256, evidence path).
- `provenance.built.json`, `LICENSES.pack.md`, `README.pack.md`: copies of what the build wrote into the pack (distributed SHA-256, ffprobe data, modifications).
- Rebuild: put originals and evidence under `dist-demo/originals` and `dist-demo/evidence`, then run `node scripts/demo-pack/build-pack.mjs --ffprobe <path to ffprobe>`. The script verifies each original's hash, copies (no re-encoding), writes the pack, then the zip and its `.sha256`.
- No track needed conversion. Files were only renamed.
