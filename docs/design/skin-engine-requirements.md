# Skin engine requirements from art-director

Owner of the schema and loader: frontend-engineer. Disputes go to the architect.

## NecroGit (feature/necrogit)

Evidence and numbers: `docs/design/necrogit-skins.md`.

1. **Optional `tokens.necrogit` block (schema version stays 1, field optional).** Strict object with
   hex colors only:
   `code { bg, fg, gutter, selection, comment, keyword, string, constant, function, parameter, punctuation, link }`
   and `run { queued, inProgress, success, failure, cancelled, other }`.
   `skinToCssVariables` maps them to `--na-code-*` and `--na-run-*` (names already used in
   `necrogit.module.css`). Absent block keeps today's fallbacks.
2. **Contrast checks.** Add to `contrastFailures` PAIRS: each `run.*` on `surfaceRaised`, `code.fg`,
   `code.gutter` and every syntax color on `code.bg`, all at the 4.5 floor. Today the Actions labels
   fail for Morgul success, Morgul failed and cancelled in every skin, and validation does not notice.
3. **Cancelled fallback (renderer).** Use `--na-color-text-muted`, not `--na-color-text-disabled`.
   `text-disabled` is exempt from WCAG for disabled controls but the cancelled label is live text.
4. **Workspace chrome.** Let the workspace pane, header and code well read `--na-surface-*` (for
   example `stone`, `plaque`, `well`) and use `frame-*` nine-slice, so each skin can give the
   workspace its own material. Today it reads only base color tokens. Proposed mapping: pane `stone`,
   header `plaque`, code well `well`, run card `iron`.
5. **Icon ids.** Extend `ICON_IDS` with `repo`, `folder`, `file`, `branch`, `run-queued`,
   `run-running`, `run-success`, `run-failed`, `run-cancelled`, and let the workspace render
   them from `manifest.icons` with the current text glyph as fallback. Status must keep its text
   label and glyph. The icon never replaces them.
6. **Region.** No bundled layout places `github`. If the architect wants the launcher card in the
   bundled skins, say so and art-director will add an area and frame to both layouts.
7. **Hidden grid.** With `display: none` on the player grid, `decor` layers targeting `app` still
   paint behind the workspace. Confirm this is intended, or hide decor in workspace mode.

Limits: any new asset keeps the existing size and count limits. No new asset type is requested.
