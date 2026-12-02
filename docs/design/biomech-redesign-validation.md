# Biomechanical redesign: validation
Branch `feat/biomech-redesign`. Windows, PowerShell, pnpm. Each command ran once in the review fix pass (after the art review verdict CHANGES_REQUESTED); the commit message records the same results.
| Command | Result |
|---|---|
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm format:check` | pass |
| `pnpm test` | pass: 196 files passed, 1 skipped; 2672 tests passed, 9 skipped |
| `pnpm build` | pass |
| `pnpm exec playwright test` on `skin-engine`, `a11y`, `equalizer-audio`, `playlist` | pass: 61 passed (all five skins load, axe scan per skin, switching during playback at 880x640, 1180x760 and 1600x1000, EQ bypass, preset and playlist drive the engine) |
| `NECROAMP_CAPTURE_SCREENSHOTS=1` capture spec | pass, screenshots and measurements rewritten |
The first `pnpm test` run in this pass failed one existing rule (no literal colors in component CSS). The scoped CSS was changed to design tokens and the run was repeated green.
## Fix pass: art review findings
| # | Finding | Fix |
|---|---|---|
| 1 | No biomechanical chassis | New `decor-exoskeleton` (spine, ribs, clamped conduit) in the left rail around the energy cell. Frames now have non-rectangular silhouettes (cut corners, different per role). Two fasteners instead of four. |
| 2 | Rainbow cover placeholder | `bg-artwork-placeholder` is now an emerald hexagon glyph on graphite. The capture spec plays track 2 (no embedded cover), so screenshots show it. |
| 3 | Native-looking controls | Bypass switch: the plain handle and dot are hidden, the skin art draws the recessed switch. Preset select and Show waveform button restyled with tokens. Scoped to `[data-skin='biomechanical-nightmare']`. |
| 4 | Playlist legibility | Title and artist line have their own full-width lines. The Now playing marker moved to the title row. |
| 5 | Track-info display | Artist in accent color, album smaller and dimmer. |
| 6 | Play/Pause dominance | Play/Pause 80 px (was 64), glyph scale 0.56, lit ring 6 px at 2x. Other keys unchanged at 44 px (880 px wide layout has no room for more). |
| 7 | Frame variety | Window: two large cut corners. Spectrum: deep cavity with lit emerald lip. Readout: notched. Transport: flush plate. Equalizer and playlist: hairlines. |
| 8 | Spectrum depth | New `decor-vis-grid` (dB lines, edge ticks, divisions), lit bezel lip, `decor-vis-lamps` (four lamps). |
| 9 | Dead space | At 1600x1000 the playlist ends sooner and the EQ gets more height (board cap raised to 440 px for this skin). The left rail holds the spine. |
| 10 | Small-detail legibility | Window keys 34x26 (were 28x22). EQ values and scale in 14 px, full-contrast text. Seek and volume rails 14 px thick (were 10) with 18x32 thumbs. EQ rails 16 px with larger caps. |
## Transport hit areas
Rendered button boxes in CSS px, identical at 880x640, 1180x760 and 1600x1000 (`biomech-redesign-transport-measurements.json`).
| Control | Size | Requirement |
|---|---|---|
| Previous, Stop, Next | 44 x 44 | 40-48: met |
| Play/Pause | 80 x 80 | larger than the others: met |
| Open, Shuffle, Repeat | 40 x 40 | 40-48: met |
## Screenshots
Recaptured: `biomech-redesign-880x640`, `-1180x760`, `-1600x1000` and the seven state images (`docs/screenshots/README.md`). Track 2 is playing in all of them.
## Known limitations
- **Transport does not scale at 1600x1000.** Button styles are shared by all layout variants in the skin format, so the cluster stays 44/80/40 px inside a wide panel. A per-variant button size needs a skin format change.
- **Duration in the track-info display.** The track-info component has no duration field, so the duration stays in the LED-font time readout beside the seek bar. Adding it needs a component and skin-schema change.
- **Playlist truncation at 880x640.** Artist and album now have a full-width line, but the playlist column is about 230 px wide there, so long names still clip. The Now playing marker shortens a long current title.
- **Playlist emptiness at 1600x1000** with three tracks is the list being short. The panel is shorter than before; it is not padded.
- **Spine quality.** The spine is flat vector work. A sculpted external asset is described in `biomech-redesign-external-assets.md`.
- **Embedded cover art** from a loaded file (the rainbow test fixture on track 1) still shows as is. It is user content, not skin art.
- **Contrast is not measured** as WCAG ratios for icons baked into key faces. The axe scan passes.
- **Platforms.** Validation ran on Windows only. WebP and SVG rendering on macOS and Linux is unverified. The screenshot spec is opt-in.
- **Skin-scoped CSS in shared components.** Findings 3, 4, 5 and 9 use `:global([data-skin='biomechanical-nightmare'])` rules in five renderer CSS modules. Other skins are unaffected, but the rules live outside the skin directory because the skin format has no field for them.