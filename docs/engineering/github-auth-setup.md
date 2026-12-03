# NecroGit: GitHub sign-in setup (maintainer)

Sign-in is optional. NecroGit is **public-only** (ADR 0019): with or without sign-in it searches, opens, browses and reads public repositories and lists their Actions runs. Sign-in adds the account name and a higher rate limit. It never adds private repositories, and there is no My Repositories list. The maintainer registered the dedicated NecroAmp GitHub App. Its public client ID is not stored in the repository: it is injected at build time (ADR 0018). No agent registered an app, account or credential, and none is needed to build or test NecroAmp.

Design basis: ADR 0012 (GitHub App, device flow, no client secret).

## What the build needs

Only the public **client ID** of a GitHub App. The code accepts it from two places, in this order:

1. The environment variable `NECROAMP_GITHUB_CLIENT_ID`, read in the Electron main process. **Unpackaged (development) builds only.** Packaged builds ignore it (NG-03, ADR 0017).
2. `BUILT_IN_CLIENT_ID` in `src/main/github/config.ts`: a constant that the main-process build fills from `NECROAMP_GITHUB_CLIENT_ID` through a Vite `define` (ADR 0018). It is empty when the build had no value. The renderer bundle never receives it.

A valid value matches `^[A-Za-z0-9._-]{8,64}$`. Anything else is ignored. If no valid value remains, sign-in shows "not set up in this build". A client ID is public. A client secret, private key or webhook secret is never read and must never be committed.

## Why dev shows "not set up"

The message "Sign-in is not set up in this build. Public repositories can still be browsed." appears when no valid client ID reached the main process. A development run (pnpm dev) has no built-in ID unless NECROAMP_GITHUB_CLIENT_ID was set when the main bundle was built, and it reads the variable at run time only from the main-process environment of an unpackaged app. Packaged builds ignore the run-time variable (clientIdEnv in src/main/github/config.ts) and use only the value injected at build time. The official client ID is not stored in the repository. The maintainer supplies it locally:

```powershell
$env:NECROAMP_GITHUB_CLIENT_ID = '<client id>'
pnpm dev
```

With the variable unset, status is `unavailable` / `NOT_CONFIGURED` and public browsing keeps working (covered by `src/main/github/config.test.ts` and `src/main/github/github-service.test.ts`).

## Register the GitHub App (one time, on github.com)

1. Open GitHub **Settings > Developer settings > GitHub Apps > New GitHub App**. Use an organization account if the app should belong to one.
2. Name it, for example `NecroAmp`. Set the homepage URL to the repository URL.
3. Leave **Callback URL** empty. Untick **Webhook > Active**. No webhook secret is needed.
4. Tick **Enable Device Flow**.
5. Permissions, read-only only: Repository permissions > Contents: Read-only, Actions: Read-only. Metadata is read-only and implicit. Grant nothing else.
6. Under "Where can this GitHub App be installed?" choose **Any account** if other users should be able to sign in.
7. Create the app and copy the **Client ID**. Do not generate a client secret or private key. NecroAmp does not use them.
8. Check the option names against the current official GitHub documentation for device flow, because labels change.

## Use the client ID

Development or a local build:

```powershell
$env:NECROAMP_GITHUB_CLIENT_ID = '<client id>'
pnpm dev
```

Build time: set the same variable in the shell before `pnpm build` or `pnpm package`, and the value is embedded in the main bundle. A template with a fictitious value is in `docs/engineering/github-client-id.example`. With no value, the build prints one warning (without any value) and sign-in shows "not set up in this build". A malformed value fails the build with a message that names the variable and the rule, never the value. To test with another GitHub App in a development run, set the variable at run time.

Official release builds: the release workflow, on tag pushes only, sets `NECROAMP_RELEASE_BUILD=true` and takes the value from the GitHub Actions **Secret** `NECROAMP_GITHUB_CLIENT_ID` (repository Settings > Secrets and variables > Actions), only in the package and harness build steps. If the secret is missing, empty or malformed the build fails before packaging. Pull request, manual rehearsal (`workflow_dispatch`) and ordinary CI builds do not receive it and build with an empty value, and it is never exposed to `pull_request_target` or fork workflows.

The client ID is a **public identifier, not a secret**. Using a Secret keeps it out of the repository and the logs; it does not hide it at runtime. Anyone can read it from the shipped binary, from the device-code request, or from earlier commits. It is not rotated and history is not rewritten.

## What the user sees

1. The user chooses **Sign in with GitHub** in NecroGit.
2. NecroAmp shows a one-time code and the address `https://github.com/login/device`.
3. The user opens the address, types the code and approves the app.
4. NecroAmp shows the signed-in login name. The code expires after the time GitHub returns (about 15 minutes). The user can cancel at any time.

Private repositories are out of scope. A repository that GitHub reports as private is shown as "not found or not public", signed in or not, and NecroAmp sends no further request for it (ADR 0019).

## Token handling

- The access token exists only in the main process. It is never sent to the renderer, written to logs or placed in an error message.
- It is persisted only when `safeStorage` has a real OS secret store. On Linux without a keyring, or when encryption is unavailable, the token stays in memory for the session (fail closed, ADR 0001).
- A 401 response clears the token and moves to "expired". Public browsing continues.
- **Expiry and refresh.** GitHub App user access tokens expire by default (8 hours, `expires_in` 28800) and come with a refresh token (6 months). Refreshing a token calls `POST https://github.com/login/oauth/access_token` with `grant_type=refresh_token`. GitHub's current documentation lists `client_secret` as required unless the token came from the device flow (see `docs/security/necrogit-public-only-review.md`). NecroAmp has no client secret and does not refresh, by design: it would have to store a six-month refresh token, and the only gain is a higher rate limit on public data. It records `expiresAt` from `expires_in`, drops the refresh token without storing it, and at expiry (or on a 401) moves to "expired" and offers a new device flow. Public browsing is unaffected. A token without `expires_in` (app opted out of expiring tokens) is kept until a 401.
- **Revocation.** Revoking a token by API (`DELETE /applications/{client_id}/token`) also needs the client secret, so Sign out is local only. If the user revokes the app in GitHub settings, the next call returns 401 and NecroAmp signs out cleanly.
- **Private repositories.** Not used. The service treats `private: true` as not found (ADR 0019).
- **Sign out** removes the in-memory and stored token and clears authenticated cache entries. It does not revoke the authorization. Users can revoke it in GitHub **Settings > Applications**.

## Validation status

Automated tests use a mocked device flow and an in-memory credential store. A **real** sign-in on github.com was performed on Windows (dev build and packaged test-harness build) with a human authorizing the app. Results, limits and open gaps are in `docs/testing/github-app-device-flow-validation.md`. Not yet observed live: revocation, token expiry and refresh, the normal packaged build, macOS and Linux. The independent review is `docs/security/github-app-auth-review.md`.

### Human steps still needed for sign-in

(a) The owner confirms that the repository Secret `NECROAMP_GITHUB_CLIENT_ID` holds the official Client ID, that Device Flow is enabled on the App, and that the App can be installed by any account. (b) A GitHub account other than the owner's completes the browser authorization on a packaged build, or the owner sets the variable locally and tests with `pnpm dev`. Until then, sign-in for other accounts is unverified in this work.
