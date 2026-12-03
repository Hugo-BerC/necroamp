# GitHub App device flow validation (real github.com)

- Date of run: 2026-12-01
- Commit: `e3591689055ad5685dea7005c1bfa51bdc2bb73c`, branch `feature/ci-cd-packaging`
- GitHub App client ID: the public NecroAmp GitHub App client ID (value not reproduced here; ADR 0018). No client secret, private key or PAT was used or created.
- GitHub was not stubbed. Every result below came from the real github.com API, observed in this run.
- Driver: `tests/manual/github-device-flow.mjs` (manual, human-in-the-loop, not part of any automated suite).
- Human steps: the human entered the user code at `https://github.com/login/device` and authorized the app, once for dev mode and once for the packaged app ("done" / "Done"). The human did not name a private repository and did not answer the revocation question.

## Environments

| Environment | How it was run |
|---|---|
| dev | `pnpm.cmd exec electron-vite build`, then Playwright `_electron.launch` on the repo root with an isolated `NECROAMP_E2E_USER_DATA` profile. `NECROAMP_GITHUB_CLIENT_ID` was removed from the environment, so the built-in ID was used. |
| packaged | Windows `win-unpacked` build from the same commit and the same `out/` build, made with `electron-builder --dir --win` and `extraMetadata.necroampTestHarness=true`. Output went to `%TEMP%\necroamp-harness-github-app`. It ran with `--user-data-dir=<temp>` and `--remote-debugging-port=0`, attached over CDP. `app.isPackaged` is true, so the env override is ignored by design. |

Packaged-build note: the normal build from the previous step (`%TEMP%\necroamp-packaged-github-app\win-unpacked\NecroAmp.exe`) exits at startup when `--remote-debugging-port` is passed. It logs `startup.forbidden_switches`, which is the intended hardening, so the test cannot attach to it. The harness flag only relaxes that check (`src/main/index.ts:78-82`, `allowDebugSwitches`). The auth, IPC, credential and GitHub code is the same. I did not observe the normal build signing in. That remains a residual gap.

## Matrix

| Check | dev | packaged |
|---|---|---|
| Device flow shows user code and `https://github.com/login/device` | observed-pass | observed-pass |
| Human authorizes, app reaches signed-in state (human-observed) | observed-pass | observed-pass |
| Authenticated public repo browsing (`Hugo-BerC/necroamp`: metadata, branch, tree with 27 root entries, README) | observed-pass | observed-pass |
| Authenticated "My repositories" list | observed-pass (3 entries, names not recorded) | observed-pass (3 entries) |
| Private repository browsing | not-tested (the human did not name a private repo the app was installed on) | not-tested (same reason) |
| GitHub Actions run status retrieval (`Hugo-BerC/necroamp`) | observed-pass (30 runs; categories inProgress, success, failure, cancelled) | observed-pass (30 runs; categories success, failure, cancelled) |
| Token persisted encrypted (`github-credential.bin`: 129 bytes, not JSON, no `gh*_`/`github_pat_` prefix, no JSON keys, no login string, about 36% printable bytes, no `.tmp` leftover) | observed-pass | observed-pass |
| Session survives app restart (fresh launch shows signed-in) | observed-pass (3 relaunches) | observed-pass (3 relaunches) |
| Logout clears credential (state signedOut, file removed, next launch signed out) | observed-pass | observed-pass |
| No credential in DOM, localStorage/sessionStorage, renderer console or main-process stdout/stderr (regex scan; only counts recorded) | observed-pass (0 hits on every run) | observed-pass (0 hits on every run) |
| Behavior after the human revokes authorization on GitHub | not-tested (the human did not consent or reply to the revocation question) | not-tested (same reason) |
| Token expiration and refresh against real GitHub | not-tested (needs about 8 h of real token lifetime; outside this run) | not-tested (same reason) |
| Normal packaged build (no harness flag) signing in | n/a | not-tested (rejects the debug switch the test driver needs, by design) |

Limits of the checks:
- The ciphertext check proves the file is not a plaintext token or JSON. It does not prove that DPAPI was the encryptor. That follows from `src/main/credentials/github-token-store.ts`, which I did not observe at runtime.
- The secret scan covers only what the driver could see. It did not cover Chromium's internal log files or the main-process heap.
- The rate-limit text was not found in the visible page (`rateLimitBefore: null`), so rate-limit display was not evaluated.

## Defects

No product defects were observed in this run.

Test-tooling observation (no product change requested): when relaunching dev mode within about a second of the previous close, Playwright's `_electron.launch` sometimes failed with `ECONNRESET` or "Target page, context or browser has been closed". A 3 to 5 second wait between runs avoided it. This is a test-environment issue, not an app defect.

## Screenshots

These are in `docs/testing/screenshots/github-app/`. The user code and the signed-in login are masked with a grey box. No token, device code or Authorization header appears in any of them.

- `dev-status.png`, `dev-device-prompt-code-masked.png`, `dev-signed-in.png`, `dev-repo-public.png`, `dev-actions-public.png`, `dev-signed-out.png`
- `dev-error-browse.png`: a driver locator timeout from the first browse attempt, before the driver was fixed. Login masked.
- `packaged-status.png`, `packaged-device-prompt-code-masked.png`, `packaged-signed-in.png`, `packaged-repo-public.png`, `packaged-actions-public.png`, `packaged-signed-out.png`

## Gaps to close before release

1. Private repository access boundary on real GitHub. Install the app on one private repo, browse it signed in, then confirm it is refused after sign-out.
2. Revocation on GitHub while signed in. Expect the expired or signed-out state, public browsing still working and the credential cleared.
3. Real token expiry and refresh.
4. A manual sign-in on the normal (non-harness) packaged build, observed by a human, because automation cannot attach to it.
5. macOS and Linux packaged auth. Not run; this host is Windows only. On Linux, also check the `session-only` path without a keyring.
