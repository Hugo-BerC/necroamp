# Biomechanical Nightmare: before and after

Captured from production builds (`electron-vite build`) with three tracks loaded and playback running, Biomechanical Nightmare active.

| Size | Before (base `d69d4a3`) | After (`feat/biomech-visual`) |
|---|---|---|
| 880x640 | `biomech-before-880x640.png` | `biomech-after-880x640.png` |
| 1180x760 | `biomech-before-1180x760.png` | `biomech-after-1180x760.png` |
| 1600x1000 | `biomech-before-1600x1000.png` | `biomech-after-1600x1000.png` |

## Gap list against the reference description

Assessed by eye on the 1180x760 capture. The 880x640 and 1600x1000 captures were produced but not inspected individually.

| Reference element | Status |
|---|---|
| Monochrome gunmetal / bone-silver ribbed frame | Partial. Frame is silver and ribbed, but the body of the window and frame shading read teal-tinted, not neutral gunmetal. The outer border looks like a rivet chain more than ribs. |
| Skull / insectoid ornaments top and bottom centre | Met. An insectoid head with antennae sits at top centre and a smaller one at bottom centre. |
| Ribbed-arch tunnel with pale green-white light | Met. The visualizer shows a ribbed tunnel with a pale green-white glow. |
| Black-teal cables background | Partial. Cable and arch texture is visible behind the panels, but the artwork and playlist header areas show a bright teal marbled texture that is lighter than "black-teal". |
| `#4fbf8f` only on active elements | Partial. Green is used on the active playlist row, EQ thumbs, seek and volume thumbs and time readouts. Teal is also strong in passive textures. |
| Dark glossy insets | Met. Title, visualizer, time and status insets are dark with a bright rim. |
| Spine / tendon EQ faders with green-lit bulb thumbs | Partial. Green-lit round thumbs are present. The tracks read as thin rails over a ribbed background, not clearly as spine or tendon forms. |
| Round pause button in eye / orifice socket | Met. The transport has a round button in a ringed socket. Its icon is a dotted grid, which is small and not clearly a pause glyph. |

Other observations: the artwork slot shows the fixture's placeholder gradient (a test-data effect, not skin art). The empty lower EQ panel area is filled by the ribbed texture and looks unused.
## Redesign 2.0 ("The Resonator")

Captured from a production build with three tracks loaded and playback running. Supersedes the before/after pair above and the gap list below, which describe the 1.0 artwork. The states image shows hover on Stop and Shuffle switched on.

| Size | Image |
|---|---|
| 880x640 | `biomech-redesign-880x640.png` |
| 1180x760 | `biomech-redesign-1180x760.png` |
| 1600x1000 | `biomech-redesign-1600x1000.png` |
| 1180x760 states | `biomech-redesign-states-1180x760.png` |

### Redesign 2.0 validation captures

Captured by `tests/e2e/biomech-redesign-screenshots.spec.ts` (opt-in: `NECROAMP_CAPTURE_SCREENSHOTS=1 pnpm exec playwright test tests/e2e/biomech-redesign-screenshots.spec.ts`) from the production build, with three tracks loaded and playback running. The full-window captures replace the 2.0 images above. State images are 418x96 crops of the transport at 1180x760. Results are in `docs/design/biomech-redesign-validation.md`.

| Capture | Image |
|---|---|
| 880x640 | `biomech-redesign-880x640.png` |
| 1180x760 | `biomech-redesign-1180x760.png` |
| 1600x1000 | `biomech-redesign-1600x1000.png` |
| Playing (Pause shown) | `biomech-redesign-state-playing-1180x760.png` |
| Paused (Play shown) | `biomech-redesign-state-paused-1180x760.png` |
| Hover (Stop) | `biomech-redesign-state-hover-stop-1180x760.png` |
| Pressed (Next) | `biomech-redesign-state-pressed-next-1180x760.png` |
| Focus-visible (Previous) | `biomech-redesign-state-focus-visible-previous-1180x760.png` |
| Shuffle and repeat checked | `biomech-redesign-state-shuffle-repeat-checked-1180x760.png` |
| Disabled (no playlist: Previous, Play, Stop, Next) | `biomech-redesign-state-disabled-1180x760.png` |
| Measured hit areas | `biomech-redesign-transport-measurements.json` |
