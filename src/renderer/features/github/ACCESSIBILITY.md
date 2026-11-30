# NecroGit accessibility note

Scope: `src/renderer/features/github` (workspace, launcher card), `features/player/mini-player.tsx`
and the status-bar toggle in `app/app-shell.tsx`.

## Opening, closing and focus

- Three launchers run the same action: the **NecroGit** button in the status region (present in every
  skin layout), the `github` launcher card (only where a skin layout places that region), and
  **View > NecroGit workspace**. The keyboard shortcut is Ctrl+Shift+G (Cmd+Shift+G on macOS).
- Launchers are buttons with `aria-pressed` and `aria-keyshortcuts`.
- Opening moves focus to the workspace heading (`h1`, `tabindex="-1"`). Closing returns focus to the
  launcher that exists (card first, then the status button).
- The player grid is only taken out of layout (`display: none`, so it also leaves the tab order and
  the accessibility tree). It is not unmounted, so playback and its state are untouched.

## Landmarks and headings

| Element                        | Role and name                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| Workspace                      | `section`, labelled by the `h1` "NecroGit"                                             |
| Panes                          | three `section` elements labelled by their `h2` (Repositories, Viewer, GitHub Actions) |
| Pane switcher (narrow layouts) | `nav` "NecroGit panes", buttons use `aria-current`                                     |
| Breadcrumbs                    | `nav` "Repository path", ordered list, last item `aria-current="page"`                 |
| Mini player                    | `section` "Player controls"                                                            |
| Markdown headings              | shifted to `h3` and below, so the document outline stays under the pane `h2`           |

## Keyboard

| Control                                    | Keys                                                                                                                                     |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| File tree (`role="tree"`, roving tabindex) | Up/Down move, Home/End jump, Right expands or enters, Left collapses or goes to the parent, Enter/Space opens a file or toggles a folder |
| Source and table scrollers                 | focusable (`tabindex="0"`), scroll with arrows and Page keys                                                                             |
| Everything else                            | native buttons, inputs, selects and checkboxes in DOM order                                                                              |
| Mini player                                | previous, play or pause, next as buttons (`aria-disabled` when unavailable, still focusable)                                             |

## Names, states and announcements

- Every input has a visible label. The owner/name field marks errors with `aria-invalid` and a
  `role="alert"` message.
- Loading, empty and stale states use `role="status"`. Errors use `role="alert"` and offer a retry.
  Notices (offline, rate limit, expired authorization) share one polite live region.
- Run status is never color alone: each badge has a glyph and a text label (Queued, In progress,
  Success, Failed, Cancelled) and a distinct border style. The in-progress glyph stops spinning under
  `prefers-reduced-motion`.
- Device-code sign-in: focus moves to the prompt, which names the address and the code. The expiry
  countdown is a `role="timer"` with `aria-live="off"`, so it does not chatter. The code is plain text.
- The code view puts line numbers in a CSS pseudo element, so selecting or copying never includes
  them. The copy result is announced through a status region.
- Markdown links are buttons with `role="link"` and a `title` with the destination. External links
  also show their host. Images are not loaded and appear as `[Image not loaded: alt]`.
- `forced-colors` has explicit rules for buttons, tabs and segments.

## Skin hooks for art-director

The workspace uses only `--na-*` tokens. These optional tokens fall back to base tokens when a skin
does not define them:

| Token                                                                                                             | Used for                          | Fallback                                                           |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------ |
| `--na-code-bg`, `--na-code-fg`, `--na-code-gutter`                                                                | source viewer and fenced code     | surface-inset, text, text-muted                                    |
| `--na-code-token-comment`, `-keyword`, `-string`, `-constant`, `-function`, `-parameter`, `-punctuation`, `-link` | syntax colors (Shiki token kinds) | text-muted, accent, warning, focus, focus, text, text-muted, focus |
| `--na-run-queued`, `-in-progress`, `-success`, `-failure`, `-cancelled`, `-other`                                 | Actions status color              | text-muted, warning, accent, danger, text-disabled, text-muted     |

Contrast of every token pair must meet 4.5:1 on its background (the contrast helper in
`app/theme/contrast.ts` applies).

`data-part` hooks (no markup changes needed): `necrogit`, `necrogit-header`, `necrogit-explorer`,
`necrogit-chooser`, `necrogit-repo`, `necrogit-meta`, `necrogit-tree`, `necrogit-viewer`,
`necrogit-file`, `necrogit-file-name`, `necrogit-file-path`, `necrogit-code`, `necrogit-copy`,
`necrogit-markdown`, `necrogit-actions`, `necrogit-run`, `necrogit-run-status` (with
`data-status`), `necrogit-auth` (with `data-status`), `necrogit-device`, `necrogit-device-code`,
`necrogit-notices`, `necrogit-error`, `necrogit-loading`, `necrogit-empty`, `necrogit-stale`,
`necrogit-toggle`, `necrogit-close`, `mini-player`, `mini-previous`, `mini-play`, `mini-pause`,
`mini-next`, `mini-title`, `mini-time`, `github-open`, `github-status`, `github-rate-limit`.
