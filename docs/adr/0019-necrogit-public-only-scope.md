# ADR 0019: NecroGit is public-only

Status: Accepted by the FEAT-001 final-readiness work (owner decision 4 in the plan: remove, not hide). The project owner has not signed this ADR separately.

## Context

The product brief limits NecroGit to public repositories. Anonymous mode searches, opens, browses and reads public repositories and public Actions runs. Optional sign-in (GitHub App Device Flow, ADR 0012) exists to raise rate limits and show the account name. It is not a way to reach private data.

The code before this change went further:

- `GET /user/repos` (`endpoints.myRepos`), `GithubService.listMyRepos`, channel `github:list-my-repos`, the preload method `listMyRepos`, the "My repositories" list in the explorer and the `myRepos` store slice.
- A "Private" badge for repositories flagged `private: true`.
- Token-bearing requests for repository, contents, README, branches, workflows and runs, which can return private data wherever the GitHub App is installed.

## Decision

1. Remove the My Repositories feature end to end (endpoint, service method, IPC channel, preload method, bridge client, store slice, UI mode, strings, tests).
2. Enforce public-only in `GithubService`. Before serving repository, contents, README, branches, workflows or runs for `owner/repo`, the service resolves repository metadata once (cached, shared with `getRepo`). If GitHub reports `private: true`, the result is `NOT_FOUND` and no further request for that repository is sent. This holds signed in and signed out. Search results drop private entries.
3. Keep the token on public requests. It raises the core rate limit from 60 to 5,000 requests per hour and has no other effect on public data.
4. Remove the Private badge from the UI. `isPrivate` stays in the shared repository contract because the gate and the search filter read it.
5. Error text for `NOT_FOUND` now says "not found or not public".

## Consequences

- Least privilege: the app no longer lists or reads anything that only the signed-in user may see. No new GitHub permission is requested, and the GitHub App permissions (Contents and Actions, read-only) do not change.
- One extra cached request per repository (`GET /repos/{owner}/{repo}`), reused by `getRepo`. It is counted against the core rate limit once per cache window (60 s).
- Existing security tests (token redaction, guarded transport, IPC schema checks) are unchanged. Tests for the removed list were removed with it. This is not a weakening: the surface they covered no longer exists. New tests cover the gate for every read operation, signed in and out.
- A repository that the signed-in user can read but that is private looks like "not found". That is the intended product behaviour.
- The IPC surface shrinks from 15 to 14 `github:*` channels.

## Alternatives

- Hide the My Repositories UI but keep the code. Rejected: dead privileged code and an unused authenticated listing path remain.
- Block private repositories in the renderer only. Rejected: the main process must enforce scope.