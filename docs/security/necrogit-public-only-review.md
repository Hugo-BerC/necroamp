# NecroGit public-only scope and sign-in review

Date: 2026-12-03. Scope: FEAT-001 of the final product readiness work. Decision record: `docs/adr/0019-necrogit-public-only-scope.md`.

## Official GitHub documentation consulted

Retrieved 2026-12-03 with a web fetch of each page.

| Topic | URL |
|---|---|
| Generating a user access token for a GitHub App (web flow and device flow, errors) | https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app |
| Refreshing user access tokens (expiry, refresh request, `client_secret`) | https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/refreshing-user-access-tokens |

## What the documentation says

- Desktop applications should use the Device Flow. It follows OAuth 2.0 Device Authorization Grant (RFC 8628). The maintainer must enable Device Flow in the App settings, otherwise GitHub answers `device_flow_disabled`.
- The device code and user code expire after `expires_in` (default 900 s). After that the flow must restart (`expired_token`). Polling must respect `interval`, and `slow_down` adds 5 s. A cancel by the user gives `access_denied`.
- With expiring user tokens (the default for new Apps) an access token lives 8 hours (`expires_in` 28800) and comes with a refresh token that lives 6 months.
- Refresh is `POST https://github.com/login/oauth/access_token` with `grant_type=refresh_token`. The page lists `client_secret` as "Required unless the user access token was generated using the device flow".
- A user access token is limited to what both the App and the user may access, so on a public repository it adds no data, only rate limit.

## Finding: refresh and the client secret

The earlier project documents said that refresh always needs the client secret. The current page says the secret is not required for tokens produced by the Device Flow. This review corrects that statement.

NecroAmp still does not refresh tokens. The reasons are design reasons, not a secret requirement:

1. Refresh needs a stored refresh token valid for six months. Today the service drops the refresh token and stores only the access token, login and `expiresAt`. Storing a longer-lived credential widens the credential surface for a feature whose only benefit is a higher rate limit on public data.
2. The brief says to handle expiry by re-authentication when refresh is not clearly safe in the desktop-only architecture. Public browsing never stops, so re-authentication costs the user one code entry every 8 hours at most.
3. Refresh was not verified against real GitHub in this work. It is not claimed to work.

If refresh is wanted later, it needs an ADR, secure storage of the refresh token, and a live check with a device-flow token. No client secret, private key or personal access token is read, stored or documented anywhere in the repository.

## Verified in code and tests (mocked, offline)

| Behaviour | Where |
|---|---|
| Unset client ID gives `unavailable` / `NOT_CONFIGURED`, public browsing works | `src/main/github/config.test.ts`, `github-service.test.ts` |
| Packaged builds ignore the run-time environment variable | `src/main/github/config.ts`, `config.test.ts` |
| Device flow prompt, polling, `access_denied`, `expired_token`, network failure, sign-out | `src/main/github/auth/auth-service.test.ts` |
| 401 on a token request marks the session expired and keeps public browsing | `github-service.test.ts`, `auth-service.test.ts` |
| Private repository gives `NOT_FOUND`, signed in and signed out, with exactly one request sent | `github-service.test.ts` (public-only scope) |
| Search drops private entries | `github-service.test.ts` |
| No `listMyRepos` in the preload surface | `src/preload/create-necroamp-api.github.test.ts` |
| Tokens never leave main | existing redaction and IPC contract tests |

## Not verified

- A real sign-in by a non-owner GitHub account on a packaged build. This needs a human at a browser.
- That the repository Secret `NECROAMP_GITHUB_CLIENT_ID` holds the official Client ID, that Device Flow is enabled on the App, and that the App can be installed by any account. No agent can read the Secret or the App settings.
- Token refresh, revocation on GitHub and token expiry against real GitHub.