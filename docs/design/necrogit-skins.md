# NecroGit skin presentation

Status: design and contrast report. No skin file was changed for this document (reasons below).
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
`docs/assets.md` and both `LICENSE-ASSETS.md` files are unchanged and still accurate.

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

## Fixes, by owner

Neither fix is in `skins/**` without a schema change or a renderer change.

1. frontend-engineer, renderer: change the cancelled fallback from `--na-color-text-disabled` to
   `--na-color-text-muted`. The strike-through and the dotted border already separate it from
   queued. This fixes cancelled in all three skins.
2. frontend-engineer, schema (see `skin-engine-requirements.md`): add an optional, validated
   `tokens.necrogit` block so each skin can set run colors and code colors. Then art-director sets the
   values below and `contrastFailures` checks them.
3. Until item 2 lands, Morgul success and failed need a base token change: lighter `accent`
   (about `#78A45C` reaches 4.8:1) and `danger` (about `#E8806C` reaches 5.1:1). I did not apply it.
   `accent` also feeds borders, the spectrum stops (`#6A9250` is hard-coded there) and `onAccent`,
   and I cannot run the skin tests here, so the change is unverified.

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
