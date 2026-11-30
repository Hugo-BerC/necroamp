# Skin Engine delivery report

Branch `feature/skin-engine`, baseline `main` at `648826f`. Gates were run on this host (Windows, PowerShell, `pnpm.cmd`) against the head of the branch before this report was added (`879eb7b`).

**Human acceptance: PARTIAL.** PR #8 was merged by the maintainer; only two human observations are recorded (see Post-merge human observations). All other human checks are pending. Nothing in this report is a human acceptance (kiroween.md rules 11 and 12). The PR is not merged.

## Pull request

PR URL: https://github.com/Hugo-BerC/necroamp/pull/8 (targets `main`).

## Milestone commits (`git log 648826f..879eb7b`)

| Commit | Subject |
|---|---|
| ef8432d | feat: add Skin Engine shared contracts (manifest, asset paths, CSS vars, IPC) |
| 2934bb5 | fix: defer NecroampApi skins and window members to the preload step |
| 8ebdd3d | feat(main): skin discovery, confined asset serving, skin preference and frameless window bridge |
| 0d59002 | docs(kiro): add Skin Engine spec (requirements, design, tasks) |
| c227b0b | feat(renderer): skin runtime, graphical primitives and compact player shell |
| 9a16be5 | feat(skins): add Morgul Revenant and Analog 1984 skins with asset register |
| 09168d1 | fix(skins): allow color-interpolation-filters; skin fade, analog layout fixes, QA suites and screenshots |
| f2a9d04 | fix(skins): Morgul Revenant layout fixes; refresh QA report and real screenshots |
| c06a190 | fix(skins): enforce contrast floors at skin validation (SK-01) |
| fa4c863 | docs(security): add skin engine review with remediation status |
| 879eb7b | docs(skins): add skin manifest reference, authoring guide, as-built architecture, backlog and journal entries |

The commit that adds this report follows `879eb7b` on the same branch.

## Implemented capabilities

- Versioned declarative skin manifest with strict Zod validation, asset declarations, semantic tokens, layout descriptors, component variants and visualizer presentation.
- Skin discovery and registration for the built-in root, confined asset serving, safe fallback to Foundation on unknown or invalid skins, and skin preference persistence.
- Runtime switching from an in-app View menu, the native View > Skin menu and a Skins dialog. The same `<audio>` node, source, position, volume, EQ, preamp and playlist survive switches.
- Graphical primitives: graphical transport buttons, sliders, rotary knobs, ten-band EQ with preamp and bypass, track display, artwork, playlist, spectrum and waveform.
- Compact player shell and a frameless window with a validated window-control bridge.
- Skins: Foundation (default), Morgul Revenant, Analog 1984, with an asset license register.
- Contrast floors (text 4.5:1, focus 3:1) enforced at skin validation (SK-01).
- Docs: manifest reference, authoring guide, as-built architecture, backlog and journal entries.

## Screenshots (`docs/screenshots/skin-engine/`, all files exist)

- Morgul Revenant: `morgul-revenant-1100x700.png`, `morgul-revenant-900x640.png`, `morgul-revenant-880x640.png`
- Analog 1984: `analog-1984-1100x700.png`, `analog-1984-900x600.png`, `analog-1984-880x600.png`
- Foundation: `foundation-1100x700.png`, `foundation-900x600.png`, `foundation-800x600.png`

## Architecture summary

- `src/shared/skins`: manifest schema, asset path rules, CSS variable mapping, contrast check, IPC contracts. No Electron or DOM imports.
- `src/main/skins`: scanner, semantic validation, confined asset protocol, preference store. Only the built-in skin root is enabled.
- `src/preload`: narrow typed `skins` and `window` members of the bridge.
- `src/renderer`: skin runtime applies tokens as CSS custom properties and selects layout and variants. Trusted components interpret the manifest, so there is one player implementation for all skins. The Audio Engine (`src/renderer/audio`) is not recreated on skin switch and has no dependency on presentation.
- `skins/`: one directory per skin with `skin.json`, SVG assets and a license record.

## Gate results (actual, run on this host)

| Gate | Result |
|---|---|
| `pnpm typecheck` | Pass, exit 0 |
| `pnpm lint` | Pass, exit 0 |
| `pnpm format:check` | Pass, "All matched files use Prettier code style" |
| `pnpm test:coverage` | Pass, exit 0. 153 files passed. 2156 tests passed, 8 skipped, 0 failed. Statements 96.98%, branches 92.22%, functions 95.62%, lines 97.51%. Configured thresholds held. |
| `pnpm build` | Pass, exit 0. Rollup prints warnings about zod comment annotations; they do not fail the build. |
| `pnpm test:e2e` | Pass, exit 0. 121 passed in 9.0 min. |
| `pnpm audit` | Pass, exit 0. "No known vulnerabilities found". |

No remediation was needed. Running the e2e suite rewrote three tracked screenshots; they were restored with `git checkout`, so the committed screenshots are those from the QA run.

## Security verdict (superseded by "Remediation results" below where they differ)

Source: `docs/security/skin-engine-recheck.md`. **PASS WITH ACCEPTED RISKS.** SK-01 is closed for contrast. Layout rectangle and fit checks remain open and are accepted for the built-in-only skin root. Enabling third-party skins is blocked until SK-01 (layout/fit), SK-02, SK-03, SK-04, SK-06 and SK-07 are closed. SK-05, SK-08, SK-09 and SK-10 are open and advisory.

## Quality verdict (state at 879eb7b, superseded by "Remediation results" below)

- QA (`docs/testing/skin-engine-qa-report.md`): no automated check fails. Open defects are Low: D-002 (Analog playlist shows two of three rows at 880x600), D-006 (low-contrast move-up icon on the amber row), D-008 (waveform toggle overlaps the VU meter), D-003 (`app://` timing right after launch, unverified) and D-005 (intermittent initial current row, unconfirmed as fixed).
- `.agents/tasks/skin-engine/gate-integration.json`: **APPROVED**, no findings.
- `.agents/tasks/skin-engine/gate-core.json`: **CHANGES_REQUESTED**. This is a stale file from the review of `c227b0b`. It states that the commit had no recorded verification and that 3 `tests/integration` failures were unresolved. The gates above now pass on the head of the branch (full vitest suite, 0 failed), so the finding's evidence gap is closed by this report. The review was not re-run, so `gate-core.json` still reads CHANGES_REQUESTED and no re-approval exists.

## Remaining limitations (state at 879eb7b, superseded by "Remediation results" below)

- Windows only was tested. macOS (native menu, title bar) and Linux (frameless window on X11 and Wayland) are untested.
- Audible output, subjective art direction and screen reader speech are not automatable and were not checked.
- The focus-ring test does not measure contrast against each skin's texture.
- The 900-wide screenshots were not visually inspected by QA.
- No third-party or external skin installation (by design).
- Documentation of the layout/fit gap in ADR 0007, R4, R24 and design.md is not confirmed (recheck item 2).

## Blocked or deferred tasks (state at 879eb7b, superseded by "Remediation results" below)

- Layout rectangle and fit validators (SK-08, SK-01 layout part): deferred until before any third-party root.
- SK-02, SK-03, SK-04, SK-06, SK-07: deferred, mandatory before third-party skins.
- Frameless title bar check under a hostile `titleBar.buttonStyle`: deferred.
- Fixes for D-002, D-003, D-005, D-006, D-008: deferred.
- Re-run of the core review gate to replace the stale CHANGES_REQUESTED: not done.
- Cross-platform runs (macOS, Linux) and packaged installers: not done.

## Manual acceptance instructions (human acceptance: PENDING)

1. Check out `feature/skin-engine`, run `pnpm install --frozen-lockfile`, then `pnpm build` and `pnpm dev` (or run the packaged build).
2. Add a few local MP3, WAV, FLAC or OGG files with File > Open and start playback.
3. Open View > Skin (or the Skins dialog) and switch between Foundation, Morgul Revenant and Analog 1984. Confirm the track, playback position, volume, EQ and playlist stay unchanged and audio does not restart.
4. In each skin, check seek, volume, mute, ten EQ bands, preamp, bypass, spectrum and waveform, and the window controls (minimize, maximize, close).
5. Navigate by keyboard only (Tab, Space, Enter, arrows) and confirm a visible focus indicator.
6. Resize to the minimum window size and confirm there is no overlap.
7. Review the nine screenshots listed above and judge art direction.
8. Restart the app and confirm the chosen skin is remembered.
9. If satisfied, a human may approve and merge the PR naming it explicitly (kiroween.md rule 10). This report does not do that.

## PR status

PR #8: https://github.com/Hugo-BerC/necroamp/pull/8 (open, targets main, not merged). Created with gh.

## Remediation results (final pass, HEAD `e604604` plus this documentation commit)
Human acceptance: **PENDING**. Nothing here is a human acceptance (kiroween.md rules 11 and 12). PR #8 is open and not merged.

### Remediation commits
| Commit | Subject |
|---|---|
| 383e831 | test: add app protocol, import selection and third-party-disabled regression tests |
| 10a0e5e | fix: analog-1984 contrast, playlist rows, visualizer toggle and app protocol timing |
| a9779a2 | docs: reconcile ADR 0007, R4, R24 and design with enforced skin validation |
| e437b86 | docs: regenerate skin engine screenshots from the running app |
| e604604 | docs: record skin engine remediation gate results |

### Final core gate verdict
`.agents/tasks/skin-engine/gate-core.json`: **APPROVED**, no findings (review: `docs/testing/skin-engine-core-review.md`). It replaces the stale CHANGES_REQUESTED from the review of `c227b0b`. The reviewer re-ran no suite and relied on the recorded gates below.

### Security status
`docs/security/skin-engine-remediation-check.md`: **PASS** with two Low and three Info findings, all about weaknesses in the new third-party-disabled test (SR-01 to SR-05). The core review records SR-01, SR-03 and SR-04 as closed by positive controls, a `schemaVersion: 2` case and a `touched.length > 0` assertion. SR-02 (repository-wide environment-read guard) and SR-05 (keep initialization order) are not recorded as closed. The security reviewer had no shell and ran no tests. Third-party skin discovery and loading are disabled by construction and cannot be enabled through IPC, the persisted preference, the environment or manifest content. Existing controls (sandbox, sender validation, typed IPC, CSP, SVG allowlist, path confinement, AE-04) are intact. SK-02, SK-03, SK-04, SK-06 and SK-07 remain open and mandatory before any third-party root.

### Per-defect disposition
| ID | Disposition | Evidence |
|---|---|---|
| D-002 | Fixed, visual evidence only | Analog 1984 shows three two-line rows with no scrollbar at 880x600 and 900x600 (screenshot inspection). No automated "three rows visible" assertion. |
| D-003 | Fixed, test | Reproduced 3 of 3 launches (`net::ERR_UNKNOWN_URL_SCHEME`). `installAppProtocol` now runs before `service.initialize()`. `tests/e2e/app-protocol-ready.spec.ts` failed before and passes after. |
| D-005 | Closed as a test race, not a product defect | Importing into an empty playlist selects the first track without playing. The e2e recorder started before the import resolved. `playlist-import-selection.integration.test.ts` (4 tests) passes and `playlist.spec.ts` waits for the state and passes 15 of 15. |
| D-006 | Fixed, visual evidence plus documented ratio | Analog row tokens changed. Icons on the current row are clearly visible in all three captures. Documented ratios: text about 7.4:1, icons about 6.0:1, hand-computed and not re-measured. |
| D-008 | Fixed, visual evidence only | The "Show waveform" toggle now sits in normal flow below the dial and no longer covers the scales or needle pivot. At 880x600 it sits close to the lower bezel. No bounding-box test. |

### Gate results (actual, on `e437b86`; `e604604` changes docs only)
| Gate | Result |
|---|---|
| `pnpm.cmd typecheck` | Pass |
| `pnpm.cmd lint` | Pass |
| `pnpm.cmd format:check` | Pass |
| `pnpm.cmd test:coverage` | Pass. 155 files, 2199 passed, 8 skipped. Statements 96.98%, branches 92.22%, functions 95.62%, lines 97.51%. Thresholds unchanged. |
| `pnpm.cmd build` | Pass |
| `pnpm.cmd test:e2e` | Pass. 123 passed (8.8 min). |
| `pnpm.cmd audit` | Pass. No known vulnerabilities. |
No gate failed. The e2e run rewrote four screenshots with byte-level noise only; they were reverted and not committed.

### Screenshots (all nine inspected one by one, `docs/testing/skin-engine-screenshot-inspection.md`)
No clipping, overflow or overlap in any image. Morgul Revenant and Analog 1984 read as different players (layout topology, control shapes, materials, type), see `docs/testing/skin-engine-visual-differentiation.md`.

### Remaining limitations
- **Layout rectangle and fit validation is not implemented** (`LAYOUT_AREA_NOT_RECT` and `LAYOUT_DOES_NOT_FIT` are never emitted). It is accepted for the built-in root only. ADR 0007, R4, R24 and design.md now say so. It must be closed (with SK-08) before any third-party root.
- SK-02, SK-03, SK-04, SK-06, SK-07 open, mandatory before third-party skins. SK-05, SK-08, SK-09, SK-10 open and advisory.
- Windows only was tested. macOS and Linux are untested. Packaged installers not done.
- Audible output, subjective art direction and screen reader speech were not checked. Focus ring contrast against skin textures is not measured.
- Visual findings D-002, D-006 and D-008 rest on manual inspection, not automated assertions.
- Morgul Revenant row action icons on non-current rows are faint (Low, not a regression). Analog seek track is short at 880x600 (usable).
- The visual differentiation report was written from a subset of captures; the inspection report covers all nine.
- Human acceptance gates H-SKIN-1 to H-SKIN-4 are not confirmed.
## Post-merge human observations
PR #8 was squash-merged by the maintainer as e9b1c3f (explicit human authorization). The maintainer reported two observations, recorded verbatim in substance and nothing more:
- Morgul Revenant renders correctly.
- Music playback continues uninterrupted when switching skins.

These partially address H-SKIN-1 and H-SKIN-2. Both stay open: Foundation, Analog 1984, the screenshots, state continuity beyond playback, ADR review (H-SKIN-3) and keyboard/focus checks (H-SKIN-4) are not human-confirmed. The maintainer accepted the documented MVP limitations. Third-party skin loading stays disabled. Outstanding findings stay in the backlog.

