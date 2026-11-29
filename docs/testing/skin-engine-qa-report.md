# Skin Engine QA report

Branch `feature/skin-engine`, run on top of HEAD `09168d1`. Host: Windows, PowerShell, Node 24, `pnpm.cmd`. All results come from automated runs on this host on 2026-11-29. Nothing here is human acceptance (kiroween.md rules 11 and 12). Requirement source: `.agents/tasks/skin-engine/brief.md` (VALIDATION); testing rules: `.kiro/steering/tech.md`, "Testing". This report supersedes the earlier version written at `9a16be5`, whose defect D-001 (Morgul Revenant rejected by the SVG validator) and D-004, D-007 are now fixed.

## Verdict

All three skins load, switch and play. No automated check fails. Visual inspection of the real screenshots found one Medium and two Low layout/contrast defects in Analog 1984 (D-002, D-006, D-008). Morgul Revenant and Foundation showed no clipping or overlap.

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

I opened `foundation-1100x700`, `foundation-800x600`, `morgul-revenant-1100x700`, `morgul-revenant-880x640`, `analog-1984-1100x700` and `analog-1984-880x600` and inspected them. The 900-wide images were not opened; they come from the same run and the layout audit passes for them, but they are not visually confirmed.

- **Foundation:** no clipping, overlap or page scroll. Row artwork thumbnails render. All ten bands, preamp, bypass and preset are readable. The compact layout at 800x600 keeps the playlist at three rows.
- **Morgul Revenant:** coherent gothic layout (arched artwork, plaque, arch-pattern spectrum, hex transport, vertical green EQ). No clipping or overlap at 1100x700 and 880x640. Text is readable. Row action icons on non-current rows are dim, but legible.
- **Analog 1984, 1100x700:** hi-fi rack with a dot-matrix display, VU meter, knobs and faders. All three rows visible. Defects D-006 and D-008 apply.
- **Analog 1984, 880x600:** the playlist shows two rows and a scrollbar; the third row is hidden (D-002).

## Defects

| ID | Severity | Skin | Size | Screenshot | Expected | Actual | Owner | Reproduction |
|---|---|---|---|---|---|---|---|---|
| D-002 | Low (was Medium) | Analog 1984 | 900x600, 880x600 | `docs/screenshots/skin-engine/analog-1984-880x600.png` | The whole 3-track playlist is visible without internal scroll. | The playlist is cut off after two rows and shows a scrollbar. Row controls for the visible rows are inside the viewport, so the automated layout audit passes. | frontend-engineer (Analog layout variant in `skins/analog-1984/skin.json`) | Open three tracks in Analog 1984, resize to 880x600. |
| D-006 | Low | Analog 1984 | all | `docs/screenshots/skin-engine/analog-1984-1100x700.png` | Move-up and move-down icons on the current (amber) row have at least 3:1 contrast. | The move-up icon is amber on amber and nearly invisible. The index digit and remove icon are readable. axe does not check SVG icons, so this was found by eye. | art-director / frontend-engineer | Play the first of three tracks in Analog 1984. |
| D-008 | Low | Analog 1984 | 1100x700, 880x600 | `docs/screenshots/skin-engine/analog-1984-1100x700.png` | The "Show waveform" toggle does not cover the VU meter. | The toggle sits on the lower right of the VU meter face and overlaps the R scale and needle pivot. | frontend-engineer | Open Analog 1984 and look at the VU panel. |
| D-003 | Low | all | n/a | n/a | `app://` is served as soon as main is ready, as at baseline `648826f`. | Reported earlier: `installAppProtocol` runs after the skin scan. A `net.fetch('app://renderer/index.html')` right after launch may fail with `net::ERR_UNKNOWN_URL_SCHEME`. Not re-verified in this run; the test only waits for the first window. | desktop-engineer | Call `net.fetch('app://renderer/index.html')` from `app.evaluate` before the first window loads. |
| D-005 | Low (intermittent) | Foundation | default | n/a | Initial current row is -1 until playback starts. | Seen in 2 of 3 earlier full runs. It did not occur in this run (`playlist.spec.ts` passed). Still unconfirmed as fixed. | frontend-engineer | `tests/e2e/playlist.spec.ts` "progresses automatically to the next track" |

Closed since the previous report, verified by passing tests: D-001 (Morgul now valid and selectable; `bundled-skins` test and the 10 former expected failures pass; `test.fail` markers removed), D-004 (row artwork renders and `playlist.spec.ts` passes), D-007 (debug files gone; `pnpm test` is green).

## Gaps

- Platforms: Windows only. macOS (native menu, title bar, traffic lights) and Linux (frameless window under X11 and Wayland) are untested. In-app menubar tests assume Windows or Linux.
- Not automatable here: audible output and musical correctness, subjective art direction, screen reader speech.
- The focus indicator test accepts an outline, a box-shadow or a `[data-focus-ring]` ancestor and does not measure its contrast against each skin's texture.
- Screenshot content is not asserted by pixel. Visual review is manual inspection by the QA agent, not human acceptance.
