# NecroGit QA report

Branch `feature/necrogit`. Evidence is labelled **mocked** (automated, no network, no account), **live** (real GitHub over the network) or **human** (needs the maintainer). No **live** or **human** check has been run.

## Gates

| Gate | Result |
|---|---|
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm format:check` | pass |
| `pnpm test:coverage` | pass (180 files before the new tests; thresholds unchanged) |
| `pnpm build` | pass |
| `pnpm test:e2e` | the result for the final commit is in that commit's message |
| `pnpm audit` | no known vulnerabilities |

## Defects found and fixed

| Defect | Fix |
|---|---|
| Source-policy tests flagged `fetch(` in the GitHub transport and `openExternal` as an IPC method name | Narrow exemptions for the transport files, `system-browser.ts`, `bridge-types.ts`, `create-necroamp-api.ts` and the renderer GitHub bridge adapter. The forbidden list is unchanged for every other file. |
| Preload key-list tests lacked `github` | Updated the expected lists. |
| `highlight.test.ts` and `shell-a11y.test.tsx` failed once under full-suite load | They pass in isolation and in the full coverage run. Both are timing-sensitive (Shiki grammar load, 21 axe tests). Not changed. |

## Coverage by area (mocked)

| Area | Where |
|---|---|
| Auth transitions, expiry, cancel, logout | `src/main/github/auth/auth-service.test.ts`, `github-service.test.ts` |
| Secure storage, fail-closed storage | `src/main/credentials/*.test.ts` |
| Pagination, rate limits, cache, offline, timeouts, cancellation | `github-service.test.ts`, `rate-limit-state.test.ts`, `response-cache.test.ts`, `guarded-transport.test.ts`, `request-registry.test.ts` |
| Malformed responses, binary and oversized files | `mappers.test.ts`, `github-service.test.ts`, `mappers.property.test.ts` |
| Unsafe URL rejection | `destinations.test.ts`, `destinations.property.test.ts`, `github-handlers.test.ts` |
| Markdown sanitization | `markdown.test.ts`, `markdown.property.test.ts` |
| Actions status rendering | `necrogit-workspace.test.tsx` |
| Repository path validation | `names.test.ts`, `names.property.test.ts` |
| IPC validation and preload surface | `contracts.test.ts`, `create-necroamp-api.github.test.ts`, `github-client.test.ts` |
| End to end | `tests/e2e/necrogit.spec.ts` (Electron production build, loopback mock) |

### End-to-end mechanism

`tests/e2e/necrogit.spec.ts` starts a loopback HTTP server that plays GitHub, and wraps `fetch` on the `necrogit-net` session from the test through `app.evaluate`. The production transport calls `fetch` with `redirect: 'manual'`, which cancels `webRequest` redirects (probed: "Redirect was cancelled"), so `webRequest` interception does not work for this path. No production code changed for the tests.

Scenarios: browse a repository, read a file and a README, see all five Actions statuses, close NecroGit with playback still running, switch skin with GitHub state and playback kept, rate-limit message, offline message.

## Screenshots (production build, mocked GitHub data)

`docs/testing/screenshots/necrogit/` holds `foundation`, `morgul-revenant` and `analog-1984`, each as `-viewer.png` and `-actions.png` (1100x700). Regenerate with `NECROAMP_CAPTURE_SCREENSHOTS=1 pnpm test:e2e tests/e2e/necrogit.spec.ts`. The Actions list scrolls, so the Failed and Cancelled runs are below the visible area in the images.

## Not verified

| Item | Kind |
|---|---|
| Sign-in with a real GitHub App (device code, token persistence in the OS store) | human |
| Anonymous browsing against the real api.github.com and its real rate limits | live |
| Private repository access through an installed App | human |
| `safeStorage` on macOS Keychain, Windows DPAPI and a Linux keyring | human, per platform |
| Screen reader pass over NecroGit | human |

## Human validation checklist

1. Follow `docs/engineering/github-auth-setup.md` and set `NECROAMP_GITHUB_CLIENT_ID`.
2. Sign in and approve. Confirm the login name shows and no token appears in logs or DevTools.
3. Restart. Signed-in state persists where a secure store exists.
4. Open a private repository where the App is installed, and a public one.
5. Sign out, restart and confirm the app is signed out.
6. Disconnect the network. The offline message appears, cached data stays readable and audio is unaffected.
