# NecroGit design

Companion to `requirements.md`. Decisions: ADR 0011 (client), 0012 (auth), 0013 (transport, IPC), 0014 (layout). Evidence note: no documentation tool was available when this was written, so GitHub endpoint details are ASSUMED and verified in T0.

## 1. Process map

```mermaid
flowchart LR
  subgraph Renderer[renderer - untrusted]
    UI[features/necrogit] --> Store[stores/necrogit-store]
    UI --> Client[necroamp-client adapter]
    Shell[app shell + mini player]
  end
  Client -->|window.necroamp.github| Preload[preload bridge]
  Preload -->|typed IPC, registerHandler| IPC[main/ipc/github*]
  IPC --> Svc[main/github service]
  Svc --> Cache[(bounded cache)]
  Svc --> Cred[main/credentials CredentialStore]
  Svc --> Tr[GuardedTransport]
  Tr -->|https allow-list| GH[(api.github.com, github.com/login)]
  Cred --> SS[safeStorage]
```

Dependency direction as `structure.md`: `renderer -> shared`, `preload -> shared`, `main -> shared`. `src/shared/github` has no Electron, DOM or Node imports. The service has no import from audio code.

## 2. Main-side modules (`src/main/github/`)

| Module | Responsibility |
|---|---|
| `transport/guarded-transport.ts` | allow-list, method allow-list (GET, plus the two device-flow POSTs), timeout, abort, size-capped body reader, manual redirects, header parsing. Only place that calls `fetch`. |
| `transport/destinations.ts` | pure URL validator (property tested). |
| `api/github-api-client.ts` | `GithubApiClient` interface and implementation over `@octokit/request` (ADR 0011). One method per endpoint. |
| `api/endpoints.ts` | route constants and URL part builders. |
| `cache/response-cache.ts` | bounded LRU with ETag, identity partitions. Pure, injectable clock. |
| `rate-limit/rate-limit-state.ts` | pure state from headers, gate decision. |
| `request-registry.ts` | requestId to AbortController map, scope superseding, bounds. |
| `auth/device-flow.ts` | state machine with injected transport and clock. |
| `auth/auth-service.ts` | `AuthState`, token holder, uses `CredentialStore`. |
| `github-service.ts` | facade used by handlers: validation of ids, cache, rate-limit gate, error mapping. |
| `errors.ts` | maps failures to the error union. |
| `__fixtures__/` | recorded and synthetic JSON responses. No real tokens. |

Handlers: `src/main/ipc/github-handlers.ts` (github-engineer scope `src/main/ipc/github*`) call the facade through `registerHandler`.

## 3. Shared contracts (`src/shared/github/`, owner github-engineer, architectural review necro-architect)

| File | Content |
|---|---|
| `index.ts` | public barrel |
| `limits.ts` | the constants of ADR 0013 item 3 |
| `names.ts` | `ownerSchema`, `repoNameSchema`, `refSchema`, `repoPathSchema` (R2.4), pure `normalizeRepoPath` |
| `errors.ts` | `githubErrorCodeSchema`, fixed messages |
| `repo.ts` | `repoSummarySchema`, `repoDetailSchema`, `branchSchema`, `searchResultSchema` |
| `contents.ts` | `dirEntrySchema`, `dirListingSchema`, `fileContentSchema` (text, size, sha, encoding, `kind: text or binary or tooLarge or symlink or submodule`) |
| `actions.ts` | `workflowSchema`, `workflowRunSchema`, `runStatus` normalization (pure `classifyRun` to `queued, inProgress, success, failure, cancelled, other`) |
| `auth.ts` | `authStateSchema` (discriminated union per R7.1), `deviceFlowPromptSchema` |
| `rate-limit.ts` | `rateLimitStateSchema` |
| `requests.ts` | request and response schemas per channel, `requestEnvelope` with `requestId` (uuid) and `scope` |
| `*.test.ts`, `*.property.test.ts` | co-located, qa-engineer owns property tests |

Upstream-response schemas (`*Upstream*`) are separate from IPC schemas so the renderer never gets fields it does not need (no avatar URLs, no API URLs, no emails).

## 4. IPC catalog

New constants in `src/shared/ipc/channels.ts` (desktop-engineer). Request and response schemas live in `src/shared/github/requests.ts`.

| Constant | Channel | Request | Response | Prio |
|---|---|---|---|---|
| `githubGetState` | `github:get-state` | `[]` | `{ auth, rateLimit, online }` | P0 |
| `githubSearchRepos` | `github:search-repos` | `{ requestId, query, page }` | `{ items, page, hasNext, stale }` | P0 |
| `githubGetRepo` | `github:get-repo` | `{ requestId, owner, repo }` | `repoDetail` | P0 |
| `githubListBranches` | `github:list-branches` | `{ requestId, owner, repo, page }` | `{ items, page, hasNext }` | P0 |
| `githubListDir` | `github:list-dir` | `{ requestId, owner, repo, ref, path, refresh }` | `dirListing` | P0 |
| `githubGetFile` | `github:get-file` | `{ requestId, owner, repo, ref, path }` | `fileContent` | P0 |
| `githubGetReadme` | `github:get-readme` | `{ requestId, owner, repo, ref, dir }` | `fileContent` | P0 |
| `githubListWorkflows` | `github:list-workflows` | `{ requestId, owner, repo }` | `{ items }` | P0 |
| `githubListRuns` | `github:list-runs` | `{ requestId, owner, repo, workflowId?, branch?, page, refresh }` | `{ items, page, hasNext }` | P0 |
| `githubOpenExternal` | `github:open-external` | `{ url }` or `{ target: 'run' or 'repo' or 'file', ... }` | `{ opened }` | P0 |
| `githubCancel` | `github:cancel` | `{ requestId }` | `{ cancelled }` | P0 |
| `githubAuthStart` | `github:auth-start` | `[]` | `deviceFlowPrompt` | P1 |
| `githubAuthCancel` | `github:auth-cancel` | `[]` | `{ ok }` | P1 |
| `githubSignOut` | `github:sign-out` | `[]` | `{ ok }` | P1 |
| `githubListMyRepos` | `github:list-my-repos` | `{ requestId, page }` | `{ items, page, hasNext }` | P1 |

Push event in `IPC_EVENT_CHANNELS` (name `githubStateChanged`, `github:state-changed`): payload `{ auth, rateLimit, online }`, validated by the preload before delivery, as `skins:changed` is.

Preload adds `necroamp.github` with one named function per channel and one `onStateChanged(listener)` that returns an unsubscribe function. All return `unknown`, parsed again in the renderer adapter.

## 5. Endpoints used (ASSUMED, verify in T0)

All `GET` on `api.github.com` unless noted. Header `Accept: application/vnd.github+json` and a pinned `X-GitHub-Api-Version`. Auth header only when signed in.

| Use | Route |
|---|---|
| Search repositories | `GET /search/repositories` (`q`, `per_page`, `page`). Anonymous search has a very low rate limit, show it. |
| Repo detail, default branch | `GET /repos/{owner}/{repo}` |
| Branches | `GET /repos/{owner}/{repo}/branches` |
| Directory or file | `GET /repos/{owner}/{repo}/contents/{path}?ref=` (directory returns an array; file with media type `application/vnd.github.raw+json` returns raw text up to the cap) |
| README | `GET /repos/{owner}/{repo}/readme` (with `ref`) or contents of a `README*` file |
| Workflows | `GET /repos/{owner}/{repo}/actions/workflows` |
| Runs | `GET /repos/{owner}/{repo}/actions/runs` (`per_page`, `page`, `branch`) or `/actions/workflows/{id}/runs` |
| Signed-in repos (P1) | `GET /user/installations` then `GET /user/installations/{id}/repositories` (App user tokens). `GET /user/repos` is for OAuth tokens and likely does not apply (ASSUMED). |
| Signed-in profile | `GET /user` (login only is kept) |
| Rate limit | taken from response headers, `GET /rate_limit` not needed |
| Device flow (POST, `github.com`) | `/login/device/code`, `/login/oauth/access_token`, body is form encoded with `client_id`, no secret |

Path segments are percent-encoded per segment by the builder. The raw media type avoids download URLs.

## 6. Viewer pipeline (renderer, `features/necrogit`)

1. File arrives as `fileContent` data (text or a "no preview" kind).
2. Pure `detectLanguage(fileName)` returns a bundled Shiki language id or `text`.
3. Shiki tokenizes (async, lazy-loaded grammar chunk) with a theme built from tokens. Output is token lists rendered as React spans. No HTML string, no `innerHTML`.
4. Markdown: parse with a CommonMark parser with raw HTML disabled, walk the tree, render an allow-listed element set to React elements. Links and images follow R5.5 and R5.6. The parser dependency is chosen by frontend-engineer under tech.md rules (license recorded). Hand-rolled sanitization is not acceptable.
5. Dependencies (Shiki, Markdown parser) are P0 additions needing install approval. `pnpm add` asks the user. Orchestrator records licenses in the PR.

## 7. Renderer state (`stores/necrogit-store.ts`)

Slices: `mode` (`player` or `necrogit`, held in an app-level workspace store), `selection { owner, repo, ref, pathStack }`, `openFile`, `runsFilter`, `auth` (from state events), `rateLimit`, per-view `status` (`idle, loading, ok, empty, error, stale`), `scroll` positions. No token or client ID. The store survives skin changes because skins only change CSS variables and layout, not the React tree above the workspace.

## 8. Failure and edge cases

Empty repo (`409` or empty array): empty state. Missing path: `NOT_FOUND` with link to parent. Symlink, submodule: card. Rate limited: banner with reset time. Offline: stale badge. Expired auth: banner, continues anonymously. Upstream shape change: `UPSTREAM_INVALID`. Large directory: truncated notice. Cancelled: silent.

## 9. Maintainer setup (for the human, not for agents)

Agents must not do these steps. Nothing here is needed for public browsing.
1. Register a GitHub App owned by the maintainer account. Name `NecroAmp`. Homepage is the repository URL.
2. Enable device flow. Leave the callback and webhook empty and webhook inactive.
3. Repository permissions: Contents read-only, Actions read-only, Metadata read-only. Nothing else.
4. Decide token expiration (ADR 0012 item 6). Keep it enabled unless long sessions matter.
5. Copy the Client ID only. Do not generate or store a client secret or private key.
6. Provide the ID as `NECROAMP_GITHUB_CLIENT_ID` for development, or put it in the committed constant file named in task T6.1.
7. Users install the App on their account or repositories to expose private repositories.

## 10. File ownership (one owner per file, no overlaps)

| Path | Owner |
|---|---|
| `src/main/github/**` (except `credentials`), `src/main/ipc/github*`, `src/shared/github/**` | github-engineer |
| `src/main/credentials/**` (`CredentialStore`, safeStorage adapter, ADR 0001 backend check) | desktop-engineer |
| `src/main/window/external-links.ts` (new https wrapper, confirm dialog) | desktop-engineer |
| `src/main/index.ts` wiring (create service, register handlers, abort on quit) | desktop-engineer |
| `src/shared/ipc/channels.ts`, `necroamp-api.ts`, `src/preload/**` | desktop-engineer |
| `src/renderer/features/necrogit/**`, `features/github/**` (launcher card), `stores/necrogit-store.ts`, `stores/workspace-store.ts`, `app/**` shell toggle and mini player, `app/strings/en.ts`, `components/**` | frontend-engineer |
| `src/renderer/features/necrogit/necroamp-client` additions: the renderer adapter file for `window.necroamp.github` | frontend-engineer |
| `skins/**` decorative `data-part` styling for the workspace, `docs/design/**`, `docs/assets.md` | art-director |
| `tests/**`, `*.property.test.ts`, `*.integration.test.ts`, `vitest.config.ts`, `playwright.config.ts`, `docs/testing/**` | qa-engineer |
| `eslint.config.mjs`, `package.json` dependencies, static-policy exemption | orchestrator (desktop-engineer may edit `package.json` and `tsconfig*.json` per its scope; dependency installs ask the user) |
| `docs/security/**` | security-reviewer |
| `docs/adr/**`, `docs/architecture/**`, `docs/requirements/**` | necro-architect |
| `.kiro/specs/necrogit/**`, `.agents/**` | orchestrator (no agent file scope covers them) |

Unit tests named `*.test.ts` sit next to the code and are written by the owner of that code. Property and integration tests are qa-engineer's, because other agents are denied those patterns.

Handoff dependency order: shared contracts (github-engineer, reviewed by necro-architect) then channels and preload (desktop-engineer) then renderer (frontend-engineer). A contract change after that point needs a note in `docs/architecture/contract-changes.md`.

## 11. Security checklist for review

No token to renderer (R1.3). Destination allow-list property tested. `registerHandler` only. Preload key set. CSP unchanged. No default-session use. No `innerHTML`, no raw HTML, no remote images. External links through the wrapper only. Logs carry codes only. Third-party skin loading stays disabled. AE-04 respected.
