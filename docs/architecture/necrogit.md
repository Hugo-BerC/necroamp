# NecroGit: as-built architecture
Branch `feature/necrogit`, commits `9232ba5` to `a640586` (base `b70dc9d`). Decisions: ADR 0011 (Octokit versus fetch), 0012 (device flow and token lifecycle), 0013 (main service, guarded transport, IPC), 0014 (workspace layout). All four ADRs are still **Proposed**; no human has confirmed them. Spec: `.kiro/specs/necrogit/` (requirements, design, tasks). Setup: `docs/engineering/github-auth-setup.md`. Skin notes: `docs/design/necrogit-skins.md`. Security: `docs/security/necrogit-security-review.md`. QA: `docs/testing/necrogit-qa-report.md`.
This note records what was built. Evidence labels follow the QA report: mocked, live, human. No live or human check has been run.

## What it does
NecroGit is an optional, read-only GitHub workspace. A user can browse public repositories without signing in, read source files and READMEs, and inspect GitHub Actions runs. NecroGit is public-only (ADR 0019): it never lists or reads private repositories, and there is no My Repositories list. Signing in with a GitHub App device flow shows the account name and raises the rate limit. A repository reported as private is treated as not found, signed in or not. The workspace opens over the player shell. The mini player stays visible, and playback, playlist, equalizer and skin state are not touched.

## Process boundaries
| Process | Owns | Files |
|---|---|---|
| Shared | Zod contracts, error codes, limits, name and path validation | `src/shared/github/*`, channels in `src/shared/ipc/channels.ts` |
| Main | All network access, auth, token storage, cache, rate limits, external links | `src/main/github/**`, `src/main/ipc/github-handlers.ts`, `src/main/credentials/github-token-store.ts`, `src/main/window/{external-link,github-net-session,system-browser}.ts` |
| Preload | Frozen `necroamp.github` group, 14 allow-listed channels, second Zod validation | `src/preload/create-necroamp-api.ts`, `bridge-types.ts` |
| Renderer | Workspace UI and state, no credentials, no network | `src/renderer/features/github/*`, `src/renderer/stores/necrogit-store.ts`, `src/renderer/app/bridge/github-client.ts` |

## Main-process service
- **Client.** `GithubApiClient` is our interface over `@octokit/request`, with `request.fetch` set to the guarded transport. No Octokit plugin retries, throttles or paginates. The token is passed per call and not held by the Octokit instance (ADR 0011).
- **Guarded transport** (`transport/guarded-transport.ts`, `destinations.ts`). HTTPS only, no userinfo or port. `api.github.com` GET on listed path prefixes. `github.com` POST on the two device-flow paths. 15 s timeout, caller abort, response size cap (content-length and streamed), `redirect: 'manual'` with at most one redirect that is checked against the allow-list again, `authorization` dropped for any other host.
- **Network session.** Requests use the non-persistent `necrogit-net` partition with deny-all permission handlers and `credentials: 'omit'`. The default session carries no GitHub traffic.
- **Public-only gate.** Before contents, README, branches, workflows or runs, the service resolves repository metadata once (cached, shared with `getRepo`) and returns `NOT_FOUND` for `private: true`. Search drops private entries.
- **Cache and limits.** In-memory response cache partitioned by identity and bounded in size. Rate-limit state is tracked from response headers and surfaces a reset time. Pagination is bounded. A request registry gives every call an id so the renderer can cancel it.
- **Offline.** Network failures map to an offline error. Cached data stays readable.
- **Auth** (`auth/`). States: signed out, awaiting authorization (user code, verification URL, expiry), signed in (login, persistence kind), with cancel, expiry and sign-out. Sign-out clears memory, the stored blob and the authenticated cache partition. The client ID is public: the committed `BUILT_IN_CLIENT_ID` (NecroAmp GitHub App), or `NECROAMP_GITHUB_CLIENT_ID` in unpackaged builds only (see NG-03). No client secret exists.
- **Token storage.** `safeStorage` ciphertext, file mode `0o600`, 16 KiB cap, strict schema on read. It fails closed to session-only when async encryption is unavailable or the Linux backend is `basic_text` or `unknown` (ADR 0001). No plaintext file.
- **External links.** The renderer sends structured targets. Main builds GitHub URLs and opens them through the single `shell.openExternal` site: https only, length cap, confirm dialog for hosts outside `github.com`.

## IPC
14 `github:*` channels, all registered through `registerHandler`, so every call passes sender validation first. Request and response payloads are strict Zod schemas, and main re-parses upstream responses before returning them. No channel carries a token.

## Renderer
- `necrogit-store.ts` holds selected repository, ref, path stack, open file, runs filter and scroll state. It lives outside any skin component, so it survives skin switches and closing the workspace (ADR 0014). It holds no credentials.
- Panes: explorer (search, owner and repository selection, repository list, branches, lazy directory tree, breadcrumbs), viewer (source and README), Actions list with filtering by workflow, auth control, notice bar for offline and rate-limit states.
- **Source viewer.** Shiki highlighting with line numbers, language detection, binary and oversized fallback to plain text or a notice, copy action.
- **Markdown.** `marked` is used as a lexer only. Raw HTML is shown as literal text, images are never loaded (alt text only), output is a React tree from a fixed element set. Relative links are resolved inside the repository root and others go through the main-process opener.
- **Actions.** Five visually distinct statuses: queued, in progress, successful, failed, cancelled. Each run links to GitHub through the approved opener. No dispatch, rerun or cancel exists.
- **Layout.** A shell-level workspace (ADR 0014) with a compact mini player (`features/player/mini-player.tsx`) so playback stays controllable. Accessibility notes: `src/renderer/features/github/ACCESSIBILITY.md`.

## Skins
The skin manifest schema is unchanged. NecroGit styling uses the existing `--na-*` tokens. Contrast tokens for the Actions labels were raised in `07ad185`. The skin schema cannot carry NecroGit-specific tokens, and the workspace ignores skin surfaces, frames and icons (see backlog). Details: `docs/design/necrogit-skins.md`.

## Dependencies
`@octokit/request` 10.0.19, `marked` 18.3.0, `shiki` 4.6.0, all MIT, exact pins. See `docs/assets.md`.

## Tests
Unit and property tests sit next to the code (paths, URLs, Markdown, mappers, transport, cache, rate limit, auth, credentials, store, workspace). `tests/e2e/necrogit.spec.ts` runs the production build against a loopback mock of GitHub and wraps `fetch` on the `necrogit-net` session, because `redirect: 'manual'` cancels `webRequest` interception. It covers browsing, file and README reading, five Actions statuses, closing NecroGit during playback, switching skins with state kept, rate-limit and offline messages. Screenshots: `docs/testing/screenshots/necrogit/`.

## Deviations and limits
- Authentication was validated only against mocks. No GitHub App is registered, so real device flow and real token persistence are untested (**live** and **human**).
- ADRs 0011 to 0014 are Proposed. Open decisions 2, 13 and 16 in `structure.md` still need a human decision.
- Security review verdict APPROVED with Low findings NG-01 to NG-05 and Info NG-06 to NG-08 (backlog).
- Notifications (optional in the brief) were not implemented.
- Windows only was exercised.
