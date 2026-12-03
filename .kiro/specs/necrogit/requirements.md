# NecroGit requirements

Status: Draft for the native Kiro Spec `.kiro/specs/necrogit/` (see plan.md for why it is here). Authority: `product.md`, `tech.md`, `structure.md`, `kiroween.md`; ADRs 0001, 0005, 0011 to 0014. Priorities: P0 browsing, viewers, Actions, skin integration, audio continuity. P1 optional auth and private repositories. P2 notifications and polish.

Verification tags: U unit, P property, I integration, E Playwright, S static or source scan, R review, M manual by the maintainer.

## Assumptions

- A1. github.com only (open decision 13 part 1). Enterprise Server is out of scope.
- A2. Only the endpoints in design section 5 are used. Their parameters are ASSUMED from memory and verified by github-engineer in T0 against official docs.
- A3. Anonymous mode is the default. The built-in client ID is the public NecroAmp GitHub App client ID, injected at build time from configuration (ADR 0018, value not recorded here); a real device-flow run is recorded in `docs/testing/github-app-device-flow-validation.md`. The `unavailable` state remains for builds with no valid client ID.
- A4. Mocked auth tests never count as proof of real GitHub authentication.

## R1 Service and boundaries (P0)

- R1.1 All GitHub requests originate in main through one `GuardedTransport`. No `fetch`, `net` or `XMLHttpRequest` exists elsewhere in `src`, except the named transport directory. S.
- R1.2 The renderer CSP keeps `connect-src 'none'`. S, I.
- R1.3 No GitHub token, client ID value or auth header crosses IPC, appears in renderer state, logs, errors, fixtures or screenshots. S, U (serialization scans), R.
- R1.4 The transport allows only the destinations in ADR 0013 item 2. Any other host, scheme, port, userinfo or redirect returns `BLOCKED_DESTINATION` before a socket opens. U, P (arbitrary URLs never pass).
- R1.5 NecroGit modules import nothing from `src/renderer/audio/**` or `src/shared/audio/**`, and audio modules import nothing from NecroGit. S (lint boundary).
- R1.6 No telemetry, no backend, no webview, no new `BrowserWindow`, no GitHub document in any frame. S, R.
- R1.7 `contextIsolation`, `sandbox`, `webSecurity`, production CSP, sender validation, `registerHandler` and the exposed-key allow-list stay as they are, extended only by R2. Existing tests stay green. I, E.

## R2 IPC (P0)

- R2.1 Channels are constants in `channels.ts`, `domain:action` form, as in design section 4. No literal channel string elsewhere. S.
- R2.2 Every request and response uses a strict Zod schema (`strictObject`, bounded strings, bounded arrays) from `src/shared/github/**`, validated in main on input and in preload and adapter on output. U, P.
- R2.3 Renderer requests carry structured fields only, never URLs, headers or tokens. Main builds URLs. U, P.
- R2.4 Path inputs reject `..`, `.` segments, empty segments, backslash, NUL, control characters, leading `/`, and lengths above 1024. P (arbitrary string never yields a request whose URL leaves the repository contents route).
- R2.5 Failures use the typed error union in ADR 0013 item 8 with fixed messages. No upstream text crosses IPC. U.
- R2.6 The preload exposes named functions only. The key set test is updated and still forbids generic invoke. U, E.

## R3 Reliability (P0)

- R3.1 Every request has a timeout, a requestId and cancellation. Cancel, superseding, sign-out and quit abort in-flight calls and release their map entries. U, I.
- R3.2 Limits in ADR 0013 item 3 are enforced for response size (stream cut at the cap, result `TOO_LARGE`), concurrency (`BUSY`) and pages. P (size cap never exceeded), U.
- R3.3 The cache never exceeds its entry and byte bounds, never persists, is partitioned by identity, and is purged on sign-out. P, U.
- R3.4 Rate limit state is parsed from headers and shown. At zero remaining, uncached calls fail with `RATE_LIMITED` and `retryAt` without a network call. U.
- R3.5 Offline: network errors give `OFFLINE`. Cached entries show as stale. Playback and all non-GitHub features are unaffected. U, E (offline run).
- R3.6 Every upstream response is Zod-parsed. A mismatch gives `UPSTREAM_INVALID`, never a thrown error or a partial render. U, P (arbitrary JSON never throws).

## R4 Repository explorer (P0)

- R4.1 The user can enter `owner/repo`, search by text (bounded query), or pick from the recent list (stored in renderer store memory only; persistence is P2). Results show name, owner, description, language, stars, updated time, private flag, default branch. E.
- R4.2 Repository metadata and the default branch are shown. Empty repositories, archived and fork flags are handled. U, E.
- R4.3 Branch selection lists up to 100 branches per page with a next-page control. Default branch is preselected. U, E.
- R4.4 The directory tree loads one directory per request, on expansion. No recursive tree or clone or archive download. Max 1000 entries per directory, extra shown as "truncated". U.
- R4.5 Breadcrumbs show the path and navigate by segment. Refresh bypasses the cache for the current view. E.
- R4.6 Loading, empty, error, offline, rate-limited and not-found states exist for every list and view, with a retry control where meaningful. Each is a distinct accessible text. E, R.
- R4.7 A private or missing repository without sign-in gives `NOT_FOUND` text that mentions that private repositories need sign-in and the App installation (P1). U.
- R4.8 (superseded by ADR 0019) NecroGit is public-only. There is no "my repositories" list, and private repositories are reported as not found.

## R5 Source and README viewer (P0)

- R5.1 A file view shows repository path, size and ref, line numbers, monospaced text, copy button, and scrolls inside its pane. E.
- R5.2 Highlighting uses Shiki in the renderer on text already fetched. Language is chosen from the file name from an allow-list of bundled grammars, else plain text. Grammars and themes are bundled, never fetched. Highlight output is built from tokens and rendered as React text nodes, never `innerHTML`. U, S.
- R5.3 Files above 1 MiB, binary files (NUL byte or invalid UTF-8 over a threshold), images, submodules and symlinks show a metadata card with "Open on GitHub" and no content. U, P (arbitrary bytes never throw).
- R5.4 Very long lines are capped for rendering (default 2000 chars, marked). Highlighting is skipped above 200 KiB, falling back to plain text. U.
- R5.5 README and `.md` files render through a Markdown pipeline with raw HTML disabled (HTML source shown as text), no `img`, `iframe`, `script`, `style`, `object`, `svg`, no `javascript:`, `data:` or relative URL navigation. Images render as a text placeholder with alt text. U, P (arbitrary Markdown output has no disallowed element or attribute).
- R5.6 Markdown links render as inert anchors that call the external-link channel. The wrapper allows only `https:` and confirms non-GitHub hosts (ADR 0013 item 10). Relative links navigate inside the explorer only if they resolve within the repository. U, E.
- R5.7 No editing. No code from a repository is executed or evaluated. S, R.

## R6 Actions monitor (P0)

- R6.1 For the selected repository the user sees the latest 30 workflow runs (up to 100 with next-page): workflow name, branch, event, status, conclusion, run number, created and updated time, actor login. E.
- R6.2 Status is shown by text and shape plus color for queued, in progress, success, failure, cancelled, and other (skipped, timed out, neutral, action required, unknown). Color is never the only cue. U, E.
- R6.3 Refresh reloads the list. Optional workflow filter and branch filter (P0 if time allows, otherwise P2). U.
- R6.4 Each run has "Open on GitHub", built by main from run identity, through the external-link wrapper. U.
- R6.5 No dispatch, cancel, rerun, delete or any non-GET call exists, except the two device-flow POSTs. S (transport method allow-list), U.
- R6.6 Without sign-in, public repositories work. A repository without Actions shows an empty state. E.

## R7 Authentication (P1)

- R7.1 States: `unavailable` (no client ID), `signedOut`, `awaitingUser` (code, expiry), `signedIn`, `expired`, `error`. The UI shows them distinctly. U, E.
- R7.2 With no client ID, sign-in controls show setup help and public browsing is unaffected. U, E.
- R7.3 The device flow shows the user code, the verification address, remaining time, and a cancel control. Polling honors the interval, `slow_down`, `authorization_pending`, expiry and denial. Cancel, expiry, sign-out and quit stop polling. U (fake timers, mocked server), I.
- R7.4 Persistence follows ADR 0001. The tested cases are available backend, `basic_text`, `unknown`, encryption unavailable, detection error and a corrupt blob. Only the first persists. U.
- R7.5 Sign-out removes the token from memory and storage, aborts authenticated requests, purges the identity cache, and returns to `signedOut`. A 401 does the same and sets `expired`. U, I.
- R7.6 The App registration needs only read-only Contents and Actions (Metadata implicit). No write permission is requested. R, M.
- R7.7 Real authentication is validated only by the maintainer with a registered App (M). Reports label tests "mocked" or "real".

## R8 UX, skins and audio continuity (P0)

- R8.1 The `github` region becomes a launcher card in every skin. Foundation, Morgul Revenant and Analog 1984 each show it legibly at the minimum window size. E (screenshots per skin).
- R8.2 Opening or closing the workspace does not pause, restart, seek or remount audio, and does not change volume, equalizer, playlist or current track. E (playback position monotonic across toggles), U.
- R8.3 A mini-player strip with play or pause, previous, next, title and progress is visible in the workspace. E.
- R8.4 Switching skin while in the workspace keeps the mode, the selected repository, ref, path, open file and filter. Audio is not interrupted. E, U.
- R8.5 The workspace has keyboard access for tree (arrow keys), tab order, visible focus, labelled regions, and a documented toggle shortcut. Axe scan passes. E, R.
- R8.6 Strings are in the typed strings file, English only. S.

## R9 Notifications (P2)

- R9.1 When opted in, a run that finishes while the app is open plays a short sound or shows an in-app notice. Default off. No polling when the workspace is closed unless the user enabled it, with a minimum interval of 60 s, stopping on rate-limit state. U.
- R9.2 Sound assets have a license record in `docs/assets.md` (open decision 15). R.

## Out of scope

Editing, cloning, write operations, GitHub Enterprise, issues and pull requests, GitHub web views, push notifications, disk cache, refresh tokens.
