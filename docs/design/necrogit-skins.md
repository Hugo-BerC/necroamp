# NecroGit skin presentation

Status: design and contrast report. Base-token contrast fixes applied to the two bundled skins.
Scope: the NecroGit workspace (explorer, viewer, Actions, sign-in) and mini player, in Foundation,
Morgul Revenant and Analog 1984. Skin principles: `product.md` (principle 5, skins are data) and the
skin engine rules in `tech.md` (closed manifest, no unknown fields, no executable content).

## What a skin can reach today

Measured from `src/shared/skins/{manifest,css-vars,ids}.ts` and `necrogit.module.css`:

1. The manifest is a closed `strictObject`. It has no place for `--na-code-*` or `--na-run-*`.
   `skinToCssVariables` emits only `--na-color-*`, space, shape, font, motion, `--na-asset-*` and
   `--na-surface-*`. A skin therefore cannot set the optional NecroGit tokens.
2. The workspace reads only base `--na-color-*`, `--na-font-*`, `--na-border-width` and radius
   tokens. It does not read `--na-surface-*`, `--na-asset-*` or any icon. Panel chrome (carved stone,
   brushed metal), nine-slice frames and icons cannot appear in the workspace.
3. `ICON_IDS` is a closed list of player icons. There are no icon ids for repository, folder, file,
   branch, or the five run states. Run state glyphs are text characters chosen by the renderer.
4. No bundled layout places the `github` region, so a `components.regions.github` entry would be
   unused. I did not add one.

Consequence: the only skin-specific effect available now is the base tokens, which already apply.
Adding art assets would create unreferenced files with no visible result, so I added none.
`docs/assets.md` and both `LICENSE-ASSETS.md` files are unchanged and still accurate. The tables
below show the pre-fix values; the applied fixes follow them.

## Contrast of the fallback pairs (WCAG 2.x, hand-computed)

The workspace falls back to base tokens when `--na-run-*` and `--na-code-*` are undefined. Run cards
sit on `surfaceRaised`. Code view sits on `surfaceInset`. Floor: 4.5:1 for text (ADR 0007 item 4).
Values are rounded to one decimal and should be re-checked with `hexContrast`.

| Pair (foreground on background) | Foundation | Morgul Revenant | Analog 1984 |
| --- | --- | --- | --- |
| Queued label: `textMuted` on `surfaceRaised` | pass (about 6) | pass (6.5) | pass (6.6) |
| In progress: `warning` on `surfaceRaised` | pass | pass (about 7) | pass |
| Success: `accent` on `surfaceRaised` | pass | **fail (3.9)** | pass (8.1) |
| Failed: `danger` on `surfaceRaised` | pass | **fail (4.4)** | pass (5.3) |
| Cancelled: `textDisabled` on `surfaceRaised` | **fail (3.9)** | **fail (3.0)** | **fail (2.7)** |
| Code text: `text` on `surfaceInset` | pass | pass (14.7) | pass |
| Comment, punctuation: `textMuted` on `surfaceInset` | pass | pass (8.8) | pass |
| Keyword: `accent` on `surfaceInset` | pass | pass (5.2) | pass |
| String: `warning` on `surfaceInset` | pass | pass | pass |
| Error and constant tokens (`danger`, `focus`) on `surfaceInset` | pass | pass (5.9) | pass (7.1) |

The five failures are all in the Actions status labels. `contrastFailures()` does not check these
pairs, so the existing skin validation passes while the labels miss the floor.

Status stays distinguishable without color, so no one loses information: each badge carries a text
label and glyph, the card border differs in style (dotted queued, dashed in progress, solid success,
double failed, dotted cancelled) and cancelled text is struck through. The failure is legibility of
the label color, not identification.

## Token changes applied (base tokens only, schema unchanged)

Orchestrator approved editing base tokens. All ratios hand-computed with the WCAG 2.x formula used
by `hexContrast`, on `surfaceRaised` (Morgul `#1F3027`, L 0.0256; Analog `#2B2722`, L 0.0208).
Not machine-verified: no shell here, so re-run the skin tests.

| Skin | Token | Before | After | Ratio before | Ratio after |
| --- | --- | --- | --- | --- | --- |
| Morgul Revenant | `accent` (success) | `#6A9250` | `#78A45C` | 3.87 | 4.81 |
| Morgul Revenant | `danger` (failed) | `#E0705C` | `#E8806C` | 4.39 | 5.12 |
| Morgul Revenant | `textDisabled` (cancelled) | `#66786B` | `#889A84` | 2.95 | 4.63 |
| Analog 1984 | `textDisabled` (cancelled) | `#6E675B` | `#999180` | 2.65 | 4.75 |
| Foundation | `textDisabled` (cancelled) | `#7A8391` | not changed, see below | 3.87 | 4.65 with `#8791A0` |

Unchanged and already passing: queued (`textMuted`) 6.5 Morgul and 6.6 Analog; in progress
(`warning`) 7.4 Morgul; Analog success (`accent`) and failed (`danger` 5.30).

Side effects to check: `borderControl` (`#6A9250`) and the hard-coded spectrum stops keep the old
green, so Morgul controls and accent differ slightly; `onAccent` on the lighter accent only gains
contrast. Disabled text is now close to muted text (Morgul 4.6 against 6.5), so disabled controls
must keep their dimmed `brightness` state and not rely on text color alone.

Foundation is not edited. `FOUNDATION_SKIN` lives in `src/renderer/app/skin/foundation-skin.ts` and
must match `tokens.css` (tested), both outside my write scope. Request to frontend-engineer: set
`textDisabled` to `#8791A0` in both files (4.65:1 on `#232830`), or change the cancelled fallback
to `--na-color-text-muted`, which fixes all three skins without token edits.

## Limitation: no schema or renderer token extension

The `tokens.necrogit` block, `--na-code-*` and `--na-run-*` per skin, surface and frame chrome in
the workspace and the new icon ids are deferred by decision. Until then, skins style NecroGit only
through base tokens, and `contrastFailures()` still does not check run and code pairs. Requests are
in `skin-engine-requirements.md`.

## Planned values once `tokens.necrogit` exists

Each value must reach 4.5:1 on its background. Run colors on `surfaceRaised`, code on `code.bg`.

| Token | Morgul Revenant | Analog 1984 |
| --- | --- | --- |
| `code.bg` | `#0A110D` (void, matches the playlist well) | `#0B0907` (inset, the VU housing) |
| `code.fg` | `#DEE8D4` | `#EDE6D6` |
| `code.gutter` | `#A3B898` | `#B4AC9A` |
| `run.queued` | `#A3B898` | `#B4AC9A` |
| `run.inProgress` | `#E3B75A` | `#FFD23C` |
| `run.success` | `#9BD27A` | `#FFB02E` (amber LED, lit) |
| `run.failure` | `#F0907C` | `#FF6B5A` |
| `run.cancelled` | `#A3B898` with strike-through | `#B4AC9A` with strike-through |

Syntax colors, Morgul: comment `#A3B898`, keyword `#9BD27A`, string `#E3B75A`, constant `#FFE9A8`,
function `#B6E88A`, parameter `#DEE8D4`, punctuation `#A3B898`, link `#FFE9A8`.
Syntax colors, Analog: comment `#B4AC9A`, keyword `#FFB02E`, string `#FFD23C`, constant `#7FD8FF`,
function `#FFB02E`, parameter `#EDE6D6`, punctuation `#B4AC9A`, link `#7FD8FF`.
Hues not yet measured must be run through `hexContrast` before use. Do not use color as the only
signal for syntax or status.

## Panel chrome and icons once the engine can carry them

Differences between skins (art bible rule: geometry, material and type must differ):

| Part | Morgul Revenant | Analog 1984 |
| --- | --- | --- |
| Workspace background | `app` surface: stone tile plus vault | `app` surface: brushed metal |
| Pane frame | `frame-carved` nine-slice, `stone` surface | rack-panel frame with screw heads, sharp corners |
| Pane header | display type, small caps, lancet rule below | stencil label strip, uppercase |
| Code well | `void-tile` grain, inset shadow | recessed display with faint scanline off, amber gutter |
| Run badge shapes | queued: hollow diamond. in progress: diamond with spinner ring. success: filled diamond. failed: cracked diamond. cancelled: diamond with bar | queued: hollow LED. in progress: blinking LED. success: lit LED. failed: lit square LED. cancelled: unlit LED with bar |
| Tree icons | folder as arched door, file as scroll | folder as tab, file as page |

New icons need ids in `ICON_IDS` (`repo`, `folder`, `file`, `branch`, `run-queued`, `run-running`,
`run-success`, `run-failed`, `run-cancelled`). Each icon is original SVG authored in this repository,
recorded in `docs/assets.md` and the skin's `LICENSE-ASSETS.md` when created. Open decision 14 (artwork
provenance) still has no recorded human decision, so the first batch should wait for it.

## Third-party skins

Unchanged. Bundled skins load by id; third-party skin loading stays disabled. Nothing here adds code,
scripts, `@import` or remote `url()` to any skin.
