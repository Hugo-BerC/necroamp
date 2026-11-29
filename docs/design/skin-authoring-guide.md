# Skin authoring guide

Practical steps for writing a NecroAmp skin. Field details are in `docs/design/skin-manifest.md`. The two bundled skins are the best examples: `skins/morgul-revenant/skin.json` (gothic, hexagonal and diamond controls, vertical green EQ) and `skins/analog-1984/skin.json` (hi-fi rack, knobs, VU needles, seven-segment display).

**Status of third-party skins.** Only the built-in root (`skins/` in the repository) is scanned. Installing a skin from another folder or archive is not implemented and is blocked on open security findings (see `docs/engineering/backlog.md`). Today you author a skin by adding a directory to `skins/` in a source checkout.

## Rules a skin must follow

- Data only. No JavaScript, no HTML, no CSS text, no URLs, no `@import`.
- Original or properly licensed assets only. Nothing from Winamp or any other player skin, no third-party logos or brand names. Record each asset's author, source and license in `LICENSE-ASSETS.md` and `docs/assets.md`.
- Assets are SVG, PNG, WebP or WOFF2 files under `assets/` with lower-case names.
- Text must stay readable (contrast floors below) and keyboard focus must stay visible.

## 1. Create the directory

```
skins/my-skin/
  skin.json
  LICENSE-ASSETS.md
  assets/
    preview.svg
    ...
```

The directory name, the `id` field and the picker entry are the same lower-case kebab-case string. Do not use `foundation`.

## 2. Start from a bundled manifest

Copy the manifest of the skin closest to what you want and change it in this order. After each step, run the check in step 7.

1. **Identity.** `id`, `name`, `version`, `author`, `description`, `license`, `preview`.
2. **Tokens.** Pick the palette first. Keep these pairs readable: `text` on `appBg`, `surface`, `surfaceRaised`, `surfaceInset` and `rowAlt`; `textMuted` on `surface`; `onRowSelected` on `rowSelected`; `displayText` on `displayBg`; `onAccent` on `accent`. Text pairs need 4.5:1, and `focus` on `appBg` and `surface` needs 3:1. Use opaque `#rrggbb` values in those tokens.
3. **Assets and surfaces.** Declare each file in `assets`, then build `surfaces` from them (textures as tiled layers, frames as nine-slice). `surfaces.app` is required.
4. **Controls.** Define a few named styles: buttons (shape, size, states), sliders, knobs, switches, displays. Reuse styles across components.
5. **Layout.** Define the base variant (`minWidth: 0`), then optional wider variants. Place every mandatory region: `transport`, `seek`, `track-info`, `volume`, `playlist`.
6. **Components.** Map each player part to a variant and a control style. The EQ band slider must be vertical and the seek slider horizontal.
7. **Visualization and window.** Choose spectrum and waveform styles, then title bar and minimum size.

## 3. Draw the art

- Use SVG for everything unless you need photographic texture. SVG files may contain shapes, paths, gradients, patterns, masks, clip paths, fragment-only `use`, and a limited filter set. They may not contain scripts, `foreignObject`, event handler attributes, external references or `data:`, `http:` and `file:` values. The exact allowlist is in ADR 0010 and `src/main/skins/svg-safety.ts`. Validate early, because the validator rejects anything it does not list.
- Keep each SVG under 256 KiB and under 5000 elements. Keep the filter count low.
- SVG renders as an image. Text inside an SVG uses system fonts, so avoid long text in artwork.
- Give button faces a `normal` state and add `hover`, `pressed`, `disabled` and `checked` states where the control needs them. States adjust brightness, vertical offset, glow and optionally swap the face. There is no focus state to define. The focus ring comes from your `focus` token and `focusRingWidth`.

## 4. Layout and fit

The engine does not yet check that a layout fits the window. You must.

1. Set `window.minSize` first (width 560 to 1000, height 360 to 700).
2. Make the base variant usable at exactly `minSize`. Fixed `px` tracks plus gaps and padding must sum to less than `minSize`, and `minmax` minimums must still fit.
3. Add wider variants with larger `minWidth` only to use extra space.
4. Check that the playlist shows several rows at the minimum height and that nothing overlaps. Only the playlist body should scroll.
5. Open the skin at `minSize` and at 1100 by 700 and look at it. The reference captures are in `docs/screenshots/skin-engine/` (see below).

## 5. Tips from the bundled skins

- Morgul Revenant uses a tiled stone texture for panels, a nine-slice carved frame, hexagon and diamond button shapes, an arched artwork frame, a vertical EQ and a segmented spectrum, and `drift` and `pulse` decor for mist and a ward ring.
- Analog 1984 uses a brushed-metal texture, a knob for volume, a switch for EQ bypass, a seven-segment display, a needle-style spectrum with a VU dial, and a dot-matrix texture.
- Keep `decor` layers few and low in opacity. They are decoration and should never reduce text contrast.
- Prefer `fr` and `minmax` rows so the playlist takes the spare height.

## 6. Document assets

Write `skins/my-skin/LICENSE-ASSETS.md` (author, source, license, trademark statement) and add each file to `docs/assets.md`. For generated or procedural art, record how it was made (see `skins/morgul-revenant/PROVENANCE.md`).

## 7. Check your skin

Run these from the repository root with pnpm:

```powershell
pnpm.cmd test tests/integration/bundled-skins.integration.test.ts
pnpm.cmd test src/main/skins
pnpm.cmd build
pnpm.cmd test:e2e
```

- The integration test discovers every directory under `skins/` and checks the manifest schema, asset sizes and SVG safety. The scanner tests in `src/main/skins` cover semantic checks and contrast (`skin-contrast.test.ts` names the two bundled skins, so add yours there).
- `NECROAMP_CAPTURE_SCREENSHOTS=1 pnpm.cmd exec playwright test tests/e2e/skin-screenshots.spec.ts` regenerates the screenshots. Add your skin to that spec to capture it.
- At runtime, open **View > Skin** (or the Skins dialog) and select the skin. A skin that fails validation is listed as invalid or incompatible with issue codes and cannot be activated. The app keeps the current skin or falls back to Foundation.

## 8. Reading issue codes

| Code | Likely cause |
|---|---|
| `SCHEMA` | Unknown field, wrong type or value out of range. Zod strictness rejects typos |
| `SCHEMA_VERSION` | `schemaVersion` is not 1 |
| `ID_MISMATCH` | `id` differs from the directory name |
| `ASSET_MISSING_REF` | A key is used but not declared in `assets` |
| `ASSET_TYPE_MISMATCH` | `type` does not match the file extension |
| `STYLE_MISSING_REF` | A component names a surface or control style that does not exist |
| `LAYOUT_MANDATORY_MISSING` | A variant omits a mandatory region |
| `LAYOUT_NO_BASE_VARIANT` | No variant, or more than one, with `minWidth: 0` |
| `CONTRAST` | A text or focus color pair is under its floor. The path names the foreground token |
| `FILE_MISSING`, `MAGIC_MISMATCH` | The file does not exist or its bytes are not the declared type |
| `SVG_UNSAFE` | The SVG uses a forbidden element, attribute or reference, or exceeds a limit |
| `TOTAL_TOO_LARGE`, `FILE_TOO_LARGE` | Asset sizes are over the limits |

## Screenshots

Real captures of the production build, taken by Playwright with three synthetic tracks, first track playing. They are automated evidence, not human acceptance.

| Skin | Captures |
|---|---|
| Foundation | `docs/screenshots/skin-engine/foundation-1100x700.png`, `foundation-900x600.png`, `foundation-800x600.png` |
| Morgul Revenant | `docs/screenshots/skin-engine/morgul-revenant-1100x700.png`, `morgul-revenant-900x640.png`, `morgul-revenant-880x640.png` |
| Analog 1984 | `docs/screenshots/skin-engine/analog-1984-1100x700.png`, `analog-1984-900x600.png`, `analog-1984-880x600.png` |

![Morgul Revenant at 1100x700](../screenshots/skin-engine/morgul-revenant-1100x700.png)
![Analog 1984 at 1100x700](../screenshots/skin-engine/analog-1984-1100x700.png)
