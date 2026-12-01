# Security review: GitHub App device-flow authentication

- Reviewer: security-reviewer (independent, read-only)
- Branch: `feature/ci-cd-packaging`
- Verdict: **APPROVED** (no HIGH or MEDIUM finding). Four LOW or INFO items and open release-gating checks are listed below.
- Authority: `tech.md` (Electron architecture and security), `product.md` principles 1 to 4, ADR 0012, ADR 0017.

## Method and limits

I have no shell. I could not run `git diff c80b568...HEAD` or read `.git`, so I did not read commit messages or the diff itself. I reviewed the resulting files in `src/main/github/**`, `src/main/credentials/github-token-store.ts`, `src/main/ipc/github-handlers.ts`, `src/shared/github/auth.ts` and `src/main/index.ts` (client ID wiring), the QA report `docs/testing/github-app-device-flow-validation.md`, and ADR 0012 and 0017 by search. Tests were not re-run. Labels: VERIFIED = read in source, DOCUMENTED = stated in a repo document, ASSUMED = not checked.

Not reviewed: `src/renderer/features/github/**` beyond the shared `AuthState` schema, the test files, `src/main/github/api/**` and `cache/**` internals, `preload`, the release workflow, and the directory listing of `src/main/credentials/` (blocked by an agent permission rule; I read the one file directly).

## Requirement checks

| Requirement | Result | Evidence |
|---|---|---|
| Built-in Client ID is the public value, no secret, key or PAT | VERIFIED | `config.ts:12` holds only the client ID. `device-flow.ts` sends only `client_id`, `device_code`, `grant_type`. No secret field exists in any request. |
| Packaged build ignores the env override | VERIFIED | `config.ts:21-26` returns `{}` when `isPackaged`. `index.ts:258-260` passes only `clientIdEnv(..., app.isPackaged)`. Values are pattern-checked (`CLIENT_ID_PATTERN`) and fall back to the built-in. |
| Token stored as `safeStorage` ciphertext only | VERIFIED | `credentials/github-token-store.ts`: `encryptStringAsync` then write. Persistence is `secure` only if encryption is available and, on Linux, the backend is not `basic_text` or `unknown`. Errors resolve to `session-only`. No plaintext path. Runtime ciphertext check is DOCUMENTED in the QA report (129-byte non-JSON blob). |
| Token not in logs, IPC or renderer state | VERIFIED | `AuthState` (`shared/github/auth.ts`) is a strict union with no token or client ID. `AuthService` keeps the token in `#token`. Auth handlers log only an error code (`github-handlers.ts`). `TransportError` carries a code only. The `Authorization` header is dropped for any host other than `api.github.com` (`guarded-transport.ts`). Runtime scans with 0 hits are DOCUMENTED. |
| Expiry, 401 and logout lead to a clean signed-out state | VERIFIED | `tokenForRequest` and `restore` check `expiresAt`. A 401 on an authenticated call runs `markExpired` (memory cleared, cache partition purged, in-flight requests cancelled, file removed) and the state becomes `expired` (`github-service.ts:274`, `auth-service.ts`). `signOut` does the same and returns `signedOut`. |
| Refresh | VERIFIED as not implemented | No refresh token is read or stored. Refreshing a GitHub App user token needs the client secret (ADR 0012, ASSUMED there, consistent with docs.github.com). Expiry therefore forces a new device flow. This matches "no Client Secret" and is the safer behavior. See F-02. |
| Unauthenticated public browsing preserved | VERIFIED | `cachedGet` sends no token when none is held and fails with `NOT_AUTHENTICATED` only for `requiresAuth` specs. QA reports public browsing after sign-out as observed on dev and packaged (harness) builds. |
| Private repos only when the app is installed and the user has access | DOCUMENTED, not live-tested | Enforcement is server side (GitHub App installation scope and read-only permissions). The client adds no bypass: cache keys are partitioned by identity and purged on sign-out. Not exercised live (QA gap 1). |

## Findings

| ID | Severity | Location | Evidence | Fix | Owner |
|---|---|---|---|---|---|
| GA-01 | Low | `src/main/github/github-service.ts:215` and `:274` | `token` is read before `await registry.acquire` and `await api.get`. A 401 for the old token then calls `auth.markExpired()`, which clears whatever session is current. If the user signed out and signed in again during the request, the new session is wrongly expired. Impact is a forced re-login, not a disclosure. | Capture an auth generation counter with the token and call `markExpired` only if it still matches. Add a test for sign-out and sign-in during an in-flight request. | desktop-engineer |
| GA-02 | Low | `src/main/github/auth/device-flow.ts:93-99` and `auth-service.ts` (`signOut`) | If the App has user-token expiration disabled, `expiresIn` is absent, `expiresAt` is `null`, and the token is valid at GitHub until revoked. Sign-out deletes the local copy but does not revoke at GitHub (ADR 0012 item 7, needs a secret). So a copied token would survive logout. Local file is DPAPI or keyring protected, which limits exposure. | Confirm in the App settings that "Expire user authorization tokens" is enabled (maintainer action, ASSUMED unverified). State in the UI, README and `SECURITY.md` that sign-out does not revoke and where to revoke on github.com. | maintainer, release-engineer |
| GA-03 | Low (release gate) | `docs/testing/github-app-device-flow-validation.md`, "Gaps to close before release" | Real-GitHub behavior is not observed for: private repo boundary, revocation while signed in, real expiry, sign-in on the normal packaged build, macOS and Linux. Runtime evidence comes from the harness build, which differs only by the asar flag (DOCUMENTED, ADR 0017; guarded by `verify-installers.mjs`). | Run the five listed manual checks, or record them as accepted residual risk in the release notes. Do not claim them as verified. | qa-engineer, maintainer |
| GA-04 | Info | `src/main/github/auth/auth-service.ts` `restore()` | A restored token is trusted until first use, then a 401 clears it. This is consistent with ADR 0012 (no startup network call, principle 4). No action needed. | None. | none |

No finding concerns the Client ID, the override restriction, secret handling, log content, IPC payloads or renderer state.

## Residual risks

- Harness build is not the shipped binary (see GA-03). A human upload of `dist-harness` is mitigated by `verify-installers.mjs` and `release-process.md` (DOCUMENTED).
- Chromium internal logs and the main-process heap were not scanned by QA.
- `safeStorage` on Linux without a keyring becomes session-only (ADR 0001). The `session-only` path was not run live.

No source modified.
