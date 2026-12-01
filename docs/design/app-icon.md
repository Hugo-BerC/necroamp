# NecroAmp application icon

Source of truth: `resources/icons/icon.svg` (1024 by 1024 viewBox, original, MIT).

## Design

- Dark rounded square (`#050807` to `#14261c` radial), 24 px `#2f4a3a` rim.
- Soft spectral green halo behind the mark.
- Spectral green (`#5dff9a`) gothic lancet arch, 56 px stroke: the fortress gate of Morgul Revenant and the window of a resurrected desktop player.
- Play triangle inside the arch, three equalizer bars at the base.
- No text, no thin lines. The smallest feature is the 56 px arch stroke, which is 0.9 px at 16 px. At 16 px the arch and triangle stay visible; the bars merge into one base mark, which is acceptable.
- Contrast: `#5dff9a` on `#0a120e` is about 14:1, above the WCAG 3:1 threshold for graphical objects.

## Generated outputs (owned by the packaging owner)

electron-builder reads these from `buildResources` (`resources/`):

| File | Content |
|---|---|
| `resources/icon.png` | 1024 by 1024 RGBA PNG |
| `resources/icon.ico` | PNG-compressed entries at 16, 24, 32, 48, 64, 128, 256 |
| `resources/icon.icns` | `icns` header, entries `icp4` (16), `icp5` (32), `ic07` (128), `ic08` (256), `ic09` (512), `ic10` (1024) as PNG |

## Generator requirements

`scripts/generate-icons.mjs`, run with `node scripts/generate-icons.mjs`:

1. Read `resources/icons/icon.svg`. Rasterize with an already installed renderer if one exists (for example Playwright Chromium screenshot of the SVG at each size, which is already a dev dependency), otherwise draw the same geometry procedurally and encode PNG with `node:zlib` only.
2. Write the three files above. ICO: 6-byte `ICONDIR` (reserved 0, type 1, count), 16-byte entries (width and height byte 0 means 256), PNG payloads. ICNS: `icns` magic plus big-endian total length, then per entry a 4-byte type, 4-byte big-endian length including the 8-byte header, PNG payload.
3. Verify after writing: PNG signature and IHDR size 1024; ICO count 7 with the listed sizes; ICNS magic `icns` and the header length equals the file size.
4. Deterministic output, no network.
