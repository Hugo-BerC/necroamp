# ADR 0012: Optional GitHub authentication, device flow and token lifecycle

- Status: Proposed. Open decisions 2 and 13 in `structure.md` are **needs human decision**. The task brief states a preference for a GitHub App with device flow, but no earlier ADR records that choice (only ADR 0001 on token storage exists). Public browsing does not depend on this ADR.
- Related: ADR 0001 (fail-closed storage, accepted), ADR 0013, `docs/requirements/necrogit/design.md`, skill `github-integration`.

## Context

Sign-in is optional (product principles 1 and 2). It raises the API rate limit and gives access to private repositories the user may read. A desktop app cannot hold a client secret. The maintainer owns any registration, and agents must not create a GitHub App, account or credential. GitHub details below were not re-read from official docs in this step (no documentation tool available) and are ASSUMED until github-engineer verifies them in T0.

## Options

| Option | Secret in app | Least privilege | Simplicity | Notes |
|---|---|---|---|---|
| A. GitHub App, device flow | None for device flow (client ID only). | Fine-grained permissions chosen by the maintainer (read-only Metadata, Contents, Actions). Access limited to repositories where the App is installed. | Moderate. No redirect or local server. | ASSUMED: the App must have "Enable Device Flow" on. User tokens may expire (about 8 hours) with a refresh token. ASSUMED: refreshing needs the client secret, so we cannot refresh. |
| B. OAuth App, device flow | None for device flow. | Coarse scopes (`repo` is read and write). Violates read-only least privilege for private repos. | Simple. | Rejected on privilege. |
| C. OAuth authorization code with PKCE | Secret still required by GitHub for the token exchange (ASSUMED). | Coarse. | Needs loopback server or custom scheme. | Rejected. |
| D. Personal access token pasted by user | None. | User-controlled, fine-grained tokens possible. | Simplest. Token passes through the renderer input. | Fallback only. Token would be typed into untrusted UI, which violates "no credentials in renderer state". |

## Decision (proposed)

Option A.

1. **Configuration.** The GitHub App client ID is read in main from `NECROAMP_GITHUB_CLIENT_ID` (environment) or a committed build-time constant file left empty by default. It is public, never a secret, and is never sent to the renderer except as a boolean `authAvailable`. No client secret, private key or webhook secret exists anywhere in the repository.
2. **Missing client ID.** Auth state is `unavailable` (reason `NOT_CONFIGURED`). Sign-in controls show setup text. All public browsing, repository viewing and Actions listing work unauthenticated.
3. **Flow.** Main calls the device-code endpoint, receives `user_code`, `verification_uri`, `expires_in`, `interval`. Main sends only `userCode`, `verificationUri` (validated to be exactly `https://github.com/login/device`), `expiresAt` and `intervalSeconds` to the renderer. The renderer shows the code and a button that asks main to open the verification page through the external-link policy. Main polls the token endpoint at the returned interval, honors `slow_down` and `authorization_pending`, and stops on `expired_token`, `access_denied`, cancellation, sign-out or app quit. At most one flow runs at a time.
4. **Permissions (maintainer registers).** Read-only: Metadata (implicit), Contents, Actions. Nothing else. No write permission, no webhooks, no callback URL needed. Setup steps are in `docs/requirements/necrogit/design.md` section 9 and are for the human maintainer.
5. **Token handling.** The access token exists only in main: a holder object, never logged, never in an error message, never in IPC, never in `userData` plaintext. Persistence uses `safeStorage` through a `CredentialStore` interface owned by desktop-engineer and follows ADR 0001: persist only if encryption is available and a real backend is selected, otherwise keep memory-only for the session. A detection error counts as unavailable. The renderer sees `signedIn`, `login`, `avatar`-free profile fields, `persistence: 'secure' | 'session-only'`.
6. **Expiry.** If the token carries an expiry, main treats it as expired at that time. On any 401 for an authenticated call, main clears the in-memory token, deletes the stored one and moves to `expired`, then continues as unauthenticated for public data. The user re-runs device flow. No refresh token is stored (no secret available). If the maintainer registers the App with token expiration disabled, the stored token lives until revoked or sign-out.
7. **Sign-out.** Clears memory and the stored blob, cancels in-flight authenticated requests, clears the authenticated cache partition (ADR 0013), and returns to `signedOut`. Sign-out does not call a revocation endpoint (needs a secret, ASSUMED). The UI says the user can revoke authorization in their GitHub settings.
8. **Cache isolation.** Responses fetched with a token are cached under the account identity and are purged on sign-out or expiry. Anonymous cache entries never mix with authenticated ones.
9. **Tests.** Automated tests use a mocked device-flow server and an in-memory `CredentialStore`. They never use a real client ID or token. Real-account validation is a separate manual checklist that only the maintainer can run, and reports must label it "real" versus "mocked".

## Consequences

- Private repository access requires the maintainer to register an App and the user to install it on the target account or repository. The UI must explain this when a private repo returns 404.
- Without refresh, long sessions on expiring tokens end in re-authentication. Accepted.
- Linux without a keyring is session-only per ADR 0001.
- Needs human decision: client ID value and App registration (owner: maintainer), and confirmation of option A.

## Alternatives rejected

Options B, C and D above. See the table.
