# Skin Engine QA report

Branch `feature/skin-engine`, HEAD `9a16be5` plus the QA commit that adds this report. Host: Windows, PowerShell, Node 24.22.3, pnpm via `pnpm.cmd`. All results below are from automated runs on this host on 2026-11-29. Nothing here is human acceptance (kiroween.md rules 11 and 12). Requirement source: `.agents/tasks/skin-engine/brief.md`, VALIDATION section; testing rules: `.kiro/steering/tech.md`, "Testing".

## Verdict

The Skin Engine works for Foundation and Analog 1984. **Morgul Revenant cannot be used in the running app** (D-001, High): the app's SVG validator rejects three of its textures, so the skin is listed as "Unavailable" and cannot be selected. No Morgul Revenant screenshot exists, because capturing Foundation under the Morgul name would be fabricated evidence. All Morgul-dependent e2e tests are marked as expected failures that reference D-001. They will report as "unexpected pass" once D-001 is fixed, and then the `test.fail` marking must be removed.

## Working tree state at test time

- `src/renderer/app/skin/skin-provider.{tsx,module.css,test.tsx}` had uncommitted changes (a skin fade) that QA did not make. The tested build (`pnpm build`) and the screenshots include them. They are **not** in the QA commit.
- Untracked files QA did not create and did not commit: `na-shot.cjs` (a screenshot script) and `src/main/skins/tmpcheck/scan.test.ts`, a debug test that always throws. It accounts for one of the two `pnpm test` failures. The orchestrator should delete it (D-007).
- `.worktrees/` was not touched.

## Commands run and results

| Command | Result |
|---|---|
| `pnpm.cmd build` | Pass |
| `pnpm.cmd typecheck` | Pass (exit 0) |
| `pnpm.cmd exec eslint tests` | Pass (exit 0) |
| `pnpm.cmd exec prettier --check tests` | Pass |
| `pnpm.cmd test` | 151 of 153 files pass. Tests: 2152 passed, 2 failed, 8 skipped. The failures are `tests/integration/bundled-skins.integration.test.ts` (D-001, real defect) and the untracked `src/main/skins/tmpcheck/scan.test.ts` (D-007). |
| `pnpm.cmd test:coverage` | Same 2 failures. Vitest printed no coverage summary because the run failed, so the coverage thresholds are **not verified** in this run. |
| `pnpm.cmd test:e2e` (full suite, production build) | 112 passed (this includes 10 expected failures for D-001), 6 failed, 3 skipped, in 10.7 min |
| `pnpm.cmd exec playwright test tests/e2e/skin-engine.spec.ts --reporter=json` | 27 as expected (17 pass, 10 expected failures for D-001), 2 unexpected (D-001 check, D-002) |
| `NECROAMP_CAPTURE_SCREENSHOTS=1 pnpm.cmd exec playwright test tests/e2e/skin-screenshots.spec.ts` | 3 passed. 6 images written. |

Before QA changes, `pnpm test` had 25 failing tests in 7 files. Most were Foundation-era assertions that the Skin Engine had superseded (see "Updated pre-existing tests").

## New tests

| File | What it covers |
|---|---|
| `tests/skins/skin-engine.property.test.ts` (fast-check, fixed seed, 18 tests) | Manifest schema: never throws on arbitrary input, rejects unknown top-level fields, rejects wrong `schemaVersion`, rejects every escaping asset path (`..`, absolute, drive letter, UNC, backslash, percent-encoded, URL schemes, reserved device names, NUL). `isSafeAssetPath`: never throws. Every accepted path stays under `assets/`, is lower case, has no traversal or foreign separators, and has an allowed extension. It rejects traversal inserted at any position and accepts well-formed paths. `skinIdSchema` accepts only kebab ids. `skinToCssVariables` emits only `--na-*` variables and never puts an arbitrary URL in `url()`. `validateSvg` never throws on random bytes and rejects script, `foreignObject`, event handlers, external `href`, `javascript:`, `@import`, iframe and `animate` payloads. Skin preference: any stored content gives a valid id or null, save/load round-trips, and a missing file gives null. All pass. |
| `tests/integration/bundled-skins.integration.test.ts` | Every bundled skin on disk passes the strict schema, safe paths, file presence, per-type and total size limits, id equal to directory name, and the SVG validator. Morgul Revenant fails the SVG check (D-001). |
| `tests/e2e/skin-engine.spec.ts` (29 tests) | Launch on Foundation with no console errors. Native File > Open Files and the in-app File menu, with play/pause/next/previous/stop. Runtime switching through the in-app View menu, the native View > Skin radio item and the Skins dialog. Continuity across switches: same `<audio>` node, same source, position keeps advancing, volume, EQ band, preamp and playlist kept. Preference persistence across restart, plus fallback to Foundation for an unknown id and for corrupt JSON. Minimum window size. Per-skin layout audit at 1100x700, 900x600 and 800x600 (page scroll, controls outside the viewport, overlapping controls). Spectrum and waveform pixels drawn while playing. Tab reach with a visible focus indicator. Space/Enter on Pause/Play. WAI-ARIA menubar keys. Seek, volume, mute, EQ bypass, band and playlist row play per skin. axe scan per skin. |
| `tests/e2e/skin-screenshots.spec.ts` | Opt-in capture (`NECROAMP_CAPTURE_SCREENSHOTS=1`). Plays the first of three synthetic tracks, switches skin through the menu, resizes and saves `docs/screenshots/skin-engine/<skin>-<w>x<h>.png`, named by the real content size. |
| `tests/e2e/fixtures/skin-helpers.ts` | Synthetic tagged audio, dialog stub, skin switch helpers, layout and overlap audits. A switch to a skin the app reports as unusable fails at once as an expected failure. |

Continuity note: the continuity test switches Foundation → Analog 1984 → Foundation → Morgul Revenant. The assertions passed for the first two switches and stopped at Morgul (D-001).

## Updated pre-existing tests

These tests asserted Desktop Foundation placeholders or the pre-skin bridge, which the Skin Engine spec replaced on purpose. Each change keeps the security intent.

- Bridge shape (`library-ipc-security`, `native-menu` integration, `native-menu.spec`, `playback.spec`, `smoke-security.spec`): the expected keys are now `skins` and `window` as well, and both must be frozen. "No raw IPC" is still asserted.
- CSP (`smoke-security.spec`): `img-src` and `font-src` now include `media://skin`. All other directives must still contain no `media:` source, and `font-src` must equal exactly `'self' media://skin`.
- Regions: the region count went from 6 to 9 (named player regions). The tagline and the separate version and platform text were replaced by the combined `app-version` text.
- Menu: View > Skin is now always present (ADR 0009). Reload and DevTools still appear only in a development run.
- `renderer-policy`: the blanket "no animation" rule became "animation is allowed only if the global `prefers-reduced-motion` guard exists".
- a11y jsdom suites and `lifecycle.spec`: the placeholder tests (aria-disabled inert controls, Band 1 to 10 groups, GitHub and skin placeholder regions) were replaced by successor checks against the real named controls. Tab order now excludes roving `tabindex="-1"` menubar items.
- `smoke-security.spec` app:// header tests now wait for the first window (D-003).
- `playback.spec` error test: removed the assertion that the *first* `role=status` element is visible. The status region now holds several live regions. The error text itself is still asserted.

## Screenshots and inspection

All images are real captures of the production build, played with synthetic audio and taken at the stated content sizes.

| Skin | Requested | Captured file |
|---|---|---|
| Foundation | 1100x700, 900x600, 800x600 | `docs/screenshots/skin-engine/foundation-1100x700.png`, `foundation-900x600.png`, `foundation-800x600.png` |
| Analog 1984 | 1100x700, 900x600, 800x600 | `analog-1984-1100x700.png`, `analog-1984-900x600.png`, `analog-1984-880x600.png` (the window would not shrink below 880 px wide in this skin) |
| Morgul Revenant | all | **None**. The skin cannot be activated (D-001). |

Inspection notes:

- **Foundation, all sizes:** no clipping, no overlap, no page scroll. The EQ is a full-height board at 1100x700 and a compact board at 900 and 800 widths. All ten bands, the preamp, the Bypass switch and the preset stay readable. The playlist shows all three rows with title, artist, album, time and row actions. The current row is marked with "Now playing" text, so it does not rely on color alone.
- **Analog 1984, 1100x700:** reads as a hi-fi rack, with an amber dot-matrix display, a VU meter, a machined volume knob, a preamp knob and vertical faders. No overlap. All three playlist rows are visible. On the amber current row, the row index "1" and the move-up, move-down and remove icons are close to invisible (D-006).
- **Analog 1984, 900x600 and 880x600:** the playlist panel shows only the first row, and its two lines are cut at the panel's bottom edge. A scrollbar appears, and the rows' play, move and remove buttons sit below the visible area (D-002). The automated layout audit flags the same thing.
- Spectrum and waveform: canvas pixels were drawn in Foundation and Analog 1984 for both modes. Analog draws its VU-meter presentation.

## Defects

| ID | Severity | Skin | Size | Screenshot | Expected | Actual | Owner | Reproduction |
|---|---|---|---|---|---|---|---|---|
| D-001 | High | Morgul Revenant | all | none possible | The bundled skin is valid, listed as usable and selectable from View > Skin and the Skins dialog. | `skins.list()` reports `status: "invalid"`, `errorCodes: ["SVG_UNSAFE"]`. The menu item is `aria-disabled`. `validateSvg` returns `attribute-name` for `assets/textures/iron-tile.svg`, `stone-tile.svg` and `void-tile.svg`. They use `color-interpolation-filters` and `stroke-opacity`, which are not in the `src/main/skins/svg-safety.ts` allowlist. | art-director (assets) or desktop-engineer (allowlist). Both attributes are inert presentation attributes, so the orchestrator decides which side changes. | `pnpm.cmd exec vitest run tests/integration/bundled-skins.integration.test.ts`. E2E: `skin-engine.spec.ts` "every bundled skin is reported usable". |
| D-002 | Medium | Analog 1984 | 900x600, 880x600 (minimum) | `docs/screenshots/skin-engine/analog-1984-900x600.png`, `analog-1984-880x600.png` | At supported window sizes, the playlist shows several rows and every row control is inside the viewport. | The playlist region is about 30 px tall, shows one partly cut row and scrolls internally. `track-play`, `track-move-up`, `track-move-down` and `track-remove` lie outside the viewport. | frontend-engineer (layout variant in `skins/analog-1984/skin.json` and the layout engine) | `skin-engine.spec.ts` "analog-1984: no page scroll, nothing off-screen and no overlapping controls" |
| D-003 | Low | all | n/a | n/a | `app://` is served as soon as main is ready, as at baseline `648826f`. | `installAppProtocol` now runs after `await service.initialize()` (the skin scan) in `src/main/index.ts`. A `net.fetch('app://renderer/index.html')` issued right after launch fails with `net::ERR_UNKNOWN_URL_SCHEME`, about 700 ms on this host, in 3 of 3 runs. The window itself loads correctly. | desktop-engineer | Launch the build and call `net.fetch('app://renderer/index.html')` from `app.evaluate` before the first window loads. |
| D-004 | Medium (needs decision) | Foundation (and any skin without a thumbnail column) | all | `foundation-1100x700.png` | Playlist rows show per-track artwork with `data-part="playlist-artwork"`, as required by the Audio Engine playlist tests. | Row artwork renders only when the skin's playlist slot enables `columns.thumbnail`. Foundation does not enable it, so 4 existing tests in `tests/e2e/playlist.spec.ts` fail (artwork listing, two `media://art` CSP probes, artwork restored after restart). Artwork still shows in the Artwork region. | necro-architect: is per-row artwork still a requirement? Then frontend-engineer (Foundation playlist slot) or qa-engineer (retarget the tests). | `pnpm.cmd exec playwright test tests/e2e/playlist.spec.ts` |
| D-005 | Low (intermittent) | Foundation | default | n/a | Adding files does not change the current row until playback starts, and auto-advance visits -1, 0, 1, 2. | In 2 of 3 full runs, the sequence was missing the initial -1. The current row was already 0 before Play. It passed in the third run. | frontend-engineer (triage) | `tests/e2e/playlist.spec.ts` "progresses automatically to the next track" |
| D-006 | Low | Analog 1984 | all | `analog-1984-1100x700.png` | The row index and row action icons on the current playlist row have at least 3:1 contrast (WCAG 1.4.11). | On the amber current-row background, the index digit and the move/remove icons are nearly invisible. axe does not check SVG icon contrast, so this was found by visual inspection only. | art-director / frontend-engineer | Open three tracks in Analog 1984 and play the first. |
| D-007 | Low | n/a | n/a | n/a | No debug artifacts in the tree. | Untracked `src/main/skins/tmpcheck/scan.test.ts` always throws and fails `pnpm test`. Untracked `na-shot.cjs` sits at the repo root. | orchestrator | `pnpm.cmd test` |

## Coverage and gaps

- Every required property area for skins has a property test: manifest validation, path escape, SVG safety and preference parsing. The existing property tests for EQ, playlist, metadata and time formatting were not changed.
- **Morgul Revenant** visual, layout, keyboard, control, visualizer and axe checks have not run (D-001). They are written and will run once the skin loads.
- Coverage thresholds are unverified in this run (see the commands table).
- **Platforms:** Windows only. macOS (native menu instead of the in-app menubar, `titleBarStyle`, traffic lights) and Linux (frameless window under X11 and Wayland) are untested. The in-app menubar tests assume Windows or Linux. The native-menu tests run on every platform.
- **Not automatable here:** audible output and musical correctness (still a human listening check), subjective art direction, and screen reader announcements beyond the DOM `aria-live` content.
- Focus indicator check: the test accepts an outline, a box-shadow or a `[data-focus-ring]` ancestor. It does not measure the indicator's contrast against each skin's texture.
