# ADR 0014: NecroGit as a shell-level workspace, not a skin region or window

- Status: Proposed. Relates to open decision 16 (single window, accepted for this phase in ADR 0005). Skin manifest schema is unchanged.
- Related: ADR 0007 (skin manifest and layout model), ADR 0009 (frameless chrome), `docs/design/skin-manifest.md`.

## Context

The shell renders skin layout regions in a grid, including a `github` region (`RegionId`, `layout-engine.module.css`). Today `github` is a compact placeholder. A repository tree, a code viewer and a run list need far more room than a skin region gives, and the player must stay small. The player must keep playing, and skin switches must not discard NecroGit state.

## Options

| Option | Correctness | Simplicity | Reversibility | Consistency |
|---|---|---|---|---|
| A. Enlarge the existing `github` region in each skin layout | Every skin variant must fit three panes and a viewer. Layout fit is not validated (R4a). | Touches both skins and the layout validator. | Hard. | Skin manifest change. |
| B. New region id `necrogit` in the manifest | Needs a `schemaVersion` bump and changes to both skins. | Large. | Hard. | Breaks the skin contract. |
| C. Shell-level workspace view toggled from the `github` region and the menu. Player layout stays mounted (hidden with an attribute), a slim mini-player strip stays visible. Workspace styled by the same CSS variables (tokens) | No skin change. Audio is never touched, the player tree is not unmounted. | One new feature folder and a toggle in the shell. | Easy to remove. | Uses tokens, which skins already map. |
| D. Second `BrowserWindow` | Violates single window (ADR 0005), more IPC surface. | Moderate. | Medium. | Conflicts with ADR 0005 item 7. |

## Decision

Option C.

1. The `github` region remains in all skin layouts as a **launcher card**: sign-in state, rate-limit summary, and an "Open NecroGit" button. It keeps its `RegionFrame` and `data-part` hooks, so skins style it as before.
2. A `workspace` state (`player` or `necrogit`) lives in a Zustand store in `src/renderer/stores/`. In `necrogit` mode the shell shows the NecroGit workspace in place of the player grid, plus a mini-player strip (previous, play or pause, next, title, progress). The player grid stays mounted but is made inert and hidden (`hidden`/`inert`), so the audio graph, element and state are untouched. Closing the workspace restores the grid with no remount.
3. The mini-player strip reads and calls the existing player and playlist stores only. NecroGit code (`features/necrogit`) does not import audio modules. The shell composes the strip. Audio does not depend on NecroGit.
4. NecroGit state (selected repo, ref, path stack, open file, runs filter, scroll positions) lives in `src/renderer/stores/necrogit-store.ts`, never inside a skin-scoped component, so it survives skin switches and closing the workspace. Fetched data is cached in main (ADR 0013) and re-requested cheaply after a renderer reload. The store holds no credentials.
5. The workspace uses only CSS custom properties from the active skin tokens and the foundation tokens, with a monospace token fallback. Each bundled skin may add optional decorative classes through `data-part` hooks owned by art-director. A skin that lacks them still renders correctly.
6. Layout inside the workspace: three columns at width at least 900 px (explorer tree, viewer, runs or details), two below, one below 600 px with tabs. Minimum window is 800 by 600 (ADR 0005), so the two-column form is mandatory. Every pane scrolls internally.
7. Keyboard: a documented shortcut and menu item toggles the workspace. Focus returns to the launcher button on close. Skin switching while in the workspace keeps the mode.

## Consequences

- No manifest schema or skin validator change. art-director work is optional polish, not a blocker.
- The hidden player still holds memory and timers, as it does today. The visualizer must pause when hidden (existing rule in `tech.md`). frontend-engineer verifies that the existing hidden handling applies to an inert grid.
- Windows below 900 px give a denser workspace, which is verified in the layout tests.

## Alternatives rejected

A and B (skin contract changes, unvalidated fit), D (second window).
