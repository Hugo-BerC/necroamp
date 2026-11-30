# NecroGit: GitHub sign-in setup (maintainer)

Sign-in is optional. Without it NecroGit browses public repositories anonymously and lists Actions runs for public repositories. This guide is for the human maintainer. No agent registered a GitHub App, account or credential, and none is needed to build or test NecroAmp.

Design basis: ADR 0012 (GitHub App, device flow, no client secret).

## What the build needs

Only the public **client ID** of a GitHub App. The code accepts it from two places, in this order:

1. The environment variable `NECROAMP_GITHUB_CLIENT_ID`, read in the Electron main process.
2. `BUILT_IN_CLIENT_ID` in `src/main/github/config.ts` (empty by default).

A valid value matches `^[A-Za-z0-9._-]{8,64}$`. Anything else is ignored and sign-in shows "not set up in this build". A client ID is public. A client secret, private key or webhook secret is never read and must never be committed.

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

For release builds, set `BUILT_IN_CLIENT_ID` in `src/main/github/config.ts` in a normal commit (the value is public), or tell users to set the environment variable.

## What the user sees

1. The user chooses **Sign in with GitHub** in NecroGit.
2. NecroAmp shows a one-time code and the address `https://github.com/login/device`.
3. The user opens the address, types the code and approves the app.
4. NecroAmp shows the signed-in login name. The code expires after the time GitHub returns (about 15 minutes). The user can cancel at any time.

Private repositories appear only where the GitHub App is installed. The user installs it from the app's GitHub page onto an account or selected repositories. A private repository the app cannot read looks like "not found".

## Token handling

- The access token exists only in the main process. It is never sent to the renderer, written to logs or placed in an error message.
- It is persisted only when `safeStorage` has a real OS secret store. On Linux without a keyring, or when encryption is unavailable, the token stays in memory for the session (fail closed, ADR 0001).
- A 401 response clears the token and moves to "expired". Public browsing continues.
- **Sign out** removes the in-memory and stored token and clears authenticated cache entries. It does not revoke the authorization. Users can revoke it in GitHub **Settings > Applications**.

## Validation status

Automated tests use a mocked device flow and an in-memory credential store. A **real** sign-in has not been performed. After registering the app, run the checklist in `docs/testing/necrogit-qa-report.md` ("Human validation checklist").
