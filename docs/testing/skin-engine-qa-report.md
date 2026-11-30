# Skin Engine QA report

Branch `feature/skin-engine`, run on top of HEAD `09168d1`. Host: Windows, PowerShell, Node 24, `pnpm.cmd`. All results come from automated runs on this host on 2026-11-29. Nothing here is human acceptance (kiroween.md rules 11 and 12). Requirement source: `.agents/tasks/skin-engine/brief.md` (VALIDATION); testing rules: `.kiro/steering/tech.md`, "Testing". This report supersedes the earlier version written at `9a16be5`, whose defect D-001 (Morgul Revenant rejected by the SVG validator) and D-004, D-007 are now fixed.

## Verdict

All three skins load, switch and play. No automated check fails. Visual inspection of the real screenshots found layout/contrast defects in Analog 1984 (D-002, D-006, D-008). A later pass (see `skin-engine-screenshot-inspection.md`) opened all nine recaptured images including the 900-wide ones and found all three fixed. Morgul Revenant and Foundation show no clipping or overlap.

## Working tree note

The index held staged changes QA did not make: `skins/morgul-revenant/skin.json` (transport inset and column widths), `src/renderer/features/equalizer/equalizer-view.module.css` and earlier screenshots. The tests and screenshots below were run against that working tree. QA commits only `tests/`, `docs/testing/` and `docs/screenshots/skin-engine/`. `.worktrees/` was not touched.

## Commands run and results

| Command | Result |
|---|---|
| `pnpm.cmd build` | Pass |
| `pnpm.cmd typecheck` | Pass (exit 0) |
| `pnpm.cmd lint` | Pass (exit 0) |
| `pnpm.cmd format:check` | Pass |
| `pnpm.cmd test` | 152 files passed. 2153 tests passed, 8 skipped, 0 failed. |
| `pnpm.cmd test:coverage` | Same counts. Statements 97.01%, branches 92.22%, functions 95.60%, lines 97.50%. Exit 0, so the configured thresholds held. |
| `pnpm.cmd test:e2e` (full, production build) | 121 passed, 0 failed, 0 skipped, 8.4 min. |
| `NECROAMP_CAPTURE_SCREENSHOTS=1 pnpm.cmd exec playwright test tests/e2e/skin-screenshots.spec.ts` | 3 passed, 9 images written. |
| `pnpm.cmd audit` | Not run by QA (dependency gate belongs to the orchestrator). |

## Test coverage of the VALIDATION list

| Requirement | Where |
|---|---|
| Manifest rejection, path traversal (fast-check) | `tests/skins/skin-engine.property.test.ts` (18 properties: never throws, unknown fields, `schemaVersion`, escaping paths, SVG safety, preference parsing and round trip) |
| Bundled skins valid on disk (schema, sizes, SVG) | `tests/integration/bundled-skins.integration.test.ts` (9 tests, pass) |
| Safe fallback | `skin-engine.spec.ts`: unknown id and corrupt JSON fall back to Foundation |
| Preference persistence | property test plus `skin-engine.spec.ts` restart test |
| Runtime switching by menu and UI | `skin-engine.spec.ts`: in-app View menu, native View > Skin radio, Skins dialog |
| Audio, playlist and EQ continuity | `skin-engine.spec.ts`: same `<audio>` node and source, position advancing, volume, EQ band, preamp and playlist kept across Foundation, Analog, Foundation, Morgul |
| Spectrum and waveform rendering | `skin-engine.spec.ts` "visualizer": canvas pixels drawn per skin and mode |
| Keyboard navigation, focus indicators | `skin-engine.spec.ts`: Tab reach with visible focus per skin, Space/Enter, WAI-ARIA menubar |
| Control functionality | `skin-engine.spec.ts`: seek, volume, mute, bypass, band, preset, row play per skin |
| Launch, File menu, playback | `skin-engine.spec.ts`, `native-menu.spec.ts`, `playback.spec.ts` |
| Window resizing and minimum size | `skin-engine.spec.ts` layout audit at 1100x700, 900x600 and the minimum; `setWindowSize` helper |
| Accessibility | axe scan per skin (no serious or critical violations), `tests/a11y/*` |
| Screenshots | `tests/e2e/skin-screenshots.spec.ts` (opt-in, `NECROAMP_CAPTURE_SCREENSHOTS=1`) |

## Screenshots and inspection

Real captures of the production build, three synthetic tracks, first track playing, skin switched through the View menu. Files are named by the real content size. The requested 800x600 is clamped to each skin's minimum size.

| Skin | Files in `docs/screenshots/skin-engine/` |
|---|---|
| Foundation | `foundation-1100x700.png`, `foundation-900x600.png`, `foundation-800x600.png` |
| Morgul Revenant | `morgul-revenant-1100x700.png`, `morgul-revenant-900x640.png`, `morgul-revenant-880x640.png` |
| Analog 1984 | `analog-1984-1100x700.png`, `analog-1984-900x600.png`, `analog-1984-880x600.png` |

I opened `foundation-1100x700`, `foundation-800x600`, `morgul-revenant-1100x700`, `morgul-revenant-880x640`, `analog-1984-1100x700` and `analog-1984-880x600` and inspected them. All nine images, including the 900-wide ones, were later opened and inspected: see `docs/testing/skin-engine-screenshot-inspection.md`.

- **Foundation:** no clipping, overlap or page scroll. Row artwork thumbnails render. All ten bands, preamp, bypass and preset are readable. The compact layout at 800x600 keeps the playlist at three rows.
- **Morgul Revenant:** coherent gothic layout (arched artwork, plaque, arch-pattern spectrum, hex transport, vertical green EQ). No clipping or overlap at 1100x700 and 880x640. Text is readable. Row action icons on non-current rows are dim, but legible.
- **Analog 1984, 1100x700:** hi-fi rack with a dot-matrix display, VU meter, knobs and faders. All three rows visible. D-006 and D-008 fixed in the recapture.
- **Analog 1984, 880x600:** after the fix all three two-line rows are visible without a scrollbar (D-002 fixed).

## Defects

| ID | Severity | Skin | Size | Screenshot | Expected | Actual | Owner | Reproduction |
|---|---|---|---|---|---|---|---|---|
| D-002 | FIXED (visual evidence) | Analog 1984 | 900x600, 880x600 | `docs/screenshots/skin-engine/analog-1984-880x600.png`, `analog-1984-900x600.png` | The whole 3-track playlist is visible without internal scroll. | Fixed. Three two-line rows are fully visible at 880x600 and 900x600 with no scrollbar (see `docs/testing/skin-engine-screenshot-inspection.md`). Fix: `skins/analog-1984/skin.json` and the `two-line` grid in `playlist-view.module.css`. | frontend-engineer | Evidence is the screenshot only. No automated "three rows visible" assertion exists. |
| D-006 | FIXED (visual evidence) | Analog 1984 | all | `docs/screenshots/skin-engine/analog-1984-1100x700.png`, `analog-1984-900x600.png`, `analog-1984-880x600.png` | Move-up and move-down icons on the current row have at least 3:1 contrast. | Fixed. Icons on the amber current row are clearly visible in all three captures. Documented ratio 6.0:1 (`docs/assets/analog-1984.md`), not re-measured by QA. | art-director / frontend-engineer | Visual plus documented ratio. No automated icon contrast test. |
| D-008 | FIXED (visual evidence) | Analog 1984 | 1100x700, 900x600, 880x600 | `docs/screenshots/skin-engine/analog-1984-1100x700.png`, `analog-1984-880x600.png` | The "Show waveform" toggle does not cover the VU meter. | Fixed. The toggle sits in normal flow below the dial and no longer covers scales or the needle pivot (judged by eye; at 880x600 it is close to the lower bezel). Change in `visualizer-view.module.css`. | frontend-engineer | Visual only. No bounding-box test. |
| D-003 | FIXED (test) | all | n/a | n/a | `app://` is served as soon as main is ready. | Reproduced in 3 of 3 launches (`net::ERR_UNKNOWN_URL_SCHEME`). Fixed by running `installAppProtocol` before `service.initialize()` in `src/main/index.ts`. Test: `tests/e2e/app-protocol-ready.spec.ts`, "D-003: app://renderer/index.html is served as soon as main is ready" (failed before, passes after, 2 of 2 with the control). | desktop-engineer | n/a |
| D-005 | CLOSED: test race, not a product defect | Foundation | default | n/a | Initial current row is -1 until playback starts. | Importing into an empty playlist selects the first available track without playing (`selectIfNothingLoaded`). The e2e recorder started before the import IPC resolved. Evidence: `src/renderer/stores/playlist-import-selection.integration.test.ts` (4 tests pass); `playlist.spec.ts` now waits for row count and `current === 0` and passes 15 of 15. | qa-engineer | n/a |

Closed since the previous report, verified by passing tests: D-001 (Morgul now valid and selectable; `bundled-skins` test and the 10 former expected failures pass; `test.fail` markers removed), D-004 (row artwork renders and `playlist.spec.ts` passes), D-007 (debug files gone; `pnpm test` is green).

## Gaps

- Platforms: Windows only. macOS (native menu, title bar, traffic lights) and Linux (frameless window under X11 and Wayland) are untested. In-app menubar tests assume Windows or Linux.
- Not automatable here: audible output and musical correctness, subjective art direction, screen reader speech.
- The focus indicator test accepts an outline, a box-shadow or a `[data-focus-ring]` ancestor and does not measure its contrast against each skin's texture.
- Screenshot content is not asserted by pixel. Visual review is manual inspection by the QA agent, not human acceptance.
