# ADR 0007: Skin manifest format, layout model and component variants
- Status: Accepted provisionally under the user's autonomous engineering authorization, subject to human review of the PR. No human approval has been given. Resolves open decisions 6 (skin format), 7 (skin packaging), 8 (styling approach, confirms the existing CSS Modules plus CSS custom properties) and 14 (artwork production) pending human confirmation: these stay **needs human decision** for final closure.
- Related: `tech.md` "Skin engine rules", `product.md` principles 5 and 6, ADR 0008 (discovery and assets), ADR 0009 (window chrome), ADR 0010 (SVG safety), `.kiro/specs/skin-engine/`, `.agents/tasks/skin-engine/contract.md` (exact schema).

## Context
A skin must change materials, geometry, layout, window decoration, controls, typography and visualization, never only colors, and it must be data, not code. One player implementation must serve every skin, and the Audio Engine must not know skins exist.

## Options
| Option | Correctness | Simplicity | Reversibility | Security |
|---|---|---|---|---|
| A. Declarative manifest. Trusted components implement a closed set of variants. The manifest selects variants, sets parameters, supplies tokens, assets, grid layouts and decoration. | High: schema-checkable, testable | Medium: variants must be implemented once | High: `schemaVersion` | Strong: no skin code or CSS |
| B. Skins ship CSS files | Flexible | Simple | Medium | Weak: needs a CSS sanitizer (`url()`, `@import`, `expression`, `-webkit-` fetches) |
| C. Skins ship JS or HTML templates | Most flexible | Complex | Low | Violates `product.md` principle 5 |
| D. Winamp `.wsz` import | Familiar | Sprite-sheet parser | Low | Legal risk, third-party assets (`product.md` principle 6) |

Layout model options: absolute pixel regions (Winamp style: pixel exact, poor resizing, no reflow) versus constraint-based named grid with width breakpoints (reflows, keeps text and controls from overlapping).

## Decision
1. **Option A.** Skin = directory with `skin.json` (Zod `strictObject`, `schemaVersion: 1`, unknown fields rejected) plus declared static assets (SVG, PNG, WebP, optionally WOFF2). No CSS, JS, HTML or archives. Option D stays out of scope.
2. **Layout model: constraint-based grid.** A layout variant is a CSS grid of named regions (column and row tracks of `fr`, `px`, `minmax(px, fr)` or `auto`, rectangular `areas`, gap, padding). Up to 4 variants are chosen by shell width (largest `minWidth` not exceeding the width). Mandatory regions (`transport`, `seek`, `track-info`, `volume`, `playlist`) appear in every variant. Decorative layers (`decor`) are absolutely positioned, non-interactive images anchored to the app or to a region.
3. **Component variants.** Each semantic slot (transport, seek, volume, track info, artwork, equalizer, playlist, visualization, status, window title bar) has a closed enum of variants and numeric parameters, implemented once in trusted React and CSS Modules. Control looks (buttons, sliders, knobs, switches, displays) are named styles in `controls`, referenced by slots. Shapes are enums (`circle`, `diamond`, `hexagon`, `arch`, ...) implemented by trusted CSS.
4. **Tokens.** Semantic tokens map one-to-one to the existing tier 2 `--na-*` custom properties (new ones: `glow`, `display-*`, `row-*`, `font-family-display`, durations). Colors are `#rrggbb[aa]` only. Contrast floors (text 4.5:1, focus 3:1) are enforced at validation for the 11 token pairs listed under "Implementation status", so a skin cannot ship those pairs unreadable. Other contrast (icons, text over artwork, hover states) is not checked automatically. A skin cannot remove or restyle the focus indicator beyond token color, width and offset.
5. **Assets by key.** Everything visual is referenced by an `assetKey` declared in `assets`. The manifest never contains a URL. Trusted code sets `--na-asset-<key>: url("media://skin/<token>")` from main-minted URLs only (ADR 0008).
6. **Foundation is not a file.** It is an embedded, asset-free manifest constant that passes the same schema, so it cannot fail on I/O or validation and is the permanent fallback.
7. **Packaging (open decision 7).** Directory only. Archives and third-party installation are deferred. The schema, scanner roots and trust levels already allow a future `userData/skins` root with extra limits.
8. **Artwork production (open decision 14).** Bundled skins use original, hand-authored SVG (including procedural SVG filters for textures) written in this repository under MIT, with a per-asset record in `docs/assets.md`. No image generator, scraped, or third-party material. No bundled font files in this milestone (system font stacks); the schema supports WOFF2 for later, with a license record required.
9. **Styling (open decision 8).** CSS Modules stay. Skin values reach them only through CSS custom properties and `data-*` variant attributes set through CSSOM (compatible with `style-src 'self'`).

## Consequences
- Two skins look and behave like different players with one code path. New skins need no code, only variants that already exist. A genuinely new control shape needs an engine change (a new enum member and `schemaVersion` bump if breaking).
- The variant set is a ceiling on creativity. Mitigation: decor layers, nine-slice frames, per-state faces, procedural SVG filters.
- The loader must do semantic validation (cross references, grid shape, mandatory regions, contrast) on top of Zod. All of it is pure and property-testable. Grid rectangle and fit checks were part of the original decision and are not implemented (see "Implementation status").
- Width-only breakpoints keep resizing predictable. Height adaptation comes from `fr` and `minmax` rows.

## Implementation status (amended; reflects the code, not the original intent)
Sources: `src/main/skins/skin-semantics.ts`, `src/shared/skins/contrast.ts`, `src/renderer/app/skin/skin-check.ts`, `docs/security/skin-engine-recheck.md`. Decision 2 and 4 are only partly implemented.

| Check | State |
|---|---|
| Asset and style cross references, asset kinds, orientation, knob sweep, needles | Enforced in `validateSkinSemantics` (main). The renderer re-checks the reference subset in `findSkinProblems` before rendering. |
| Grid shape (`areas` rows and columns equal the track counts), mandatory regions present in every variant, a frame for every placed region, exactly one `minWidth: 0` variant, distinct `minWidth` | Enforced (main). |
| `window.minSize` (560 to 1000 by 360 to 700) and track and variant counts | Enforced by the Zod schema and clamped in main (`constraintsFromSkinWindow`). |
| Each region is one contiguous rectangle (`LAYOUT_AREA_NOT_RECT`) | **Not enforced.** The code is declared and never emitted. |
| Layout fits the declared minimum size (`LAYOUT_DOES_NOT_FIT`) | **Not enforced.** Nothing sums tracks, gap and padding against `minSize`. |
| Contrast, 11 pairs: `text` on `appBg`, `surface`, `surfaceRaised`, `surfaceInset`, `rowAlt`; `textMuted` on `surface`; `onRowSelected` on `rowSelected`; `displayText` on `displayBg`; `onAccent` on `accent` (floor 4.5); `focus` on `appBg`, `surface` (floor 3) | Enforced, main only. A missing token or a color that is not `#rrggbb` counts as a failure (an 8-digit alpha color fails). |
| Contrast of icons, `textMuted` on other surfaces, `focus` on `surfaceRaised` and `surfaceInset`, `accent` on `surface`, hover and mixed states, text over artwork | **Not enforced.** |

Consequences of the gap:
- Fit is not proven by validation. For the two bundled skins it rests on E2E checks (no page scroll, nothing off-screen, no overlapping controls at 1100x700, 900x600 and 800x600) and on human screenshot review. Those checks sample sizes. They do not prove every size, and no human acceptance has been given.
- A skin with a non-rectangular region or a layout that does not fit would pass validation and render with overlap or unreachable controls. This is a usability fault, not a confinement, IPC or CSP breach, because skins stay data.
- Accepted only because the built-in root is the only enabled root (ADR 0008) and both bundled skins are authored in this repository. **Rectangle and fit checks, plus a check that title bar window controls stay reachable (ADR 0009), must be implemented before any third-party root, archive or import is enabled.** The same condition applies to the security findings SK-02, SK-03, SK-04, SK-06 and SK-07.
- The checks must move to `@shared/skins` (SK-08) so main and renderer share one validator.
