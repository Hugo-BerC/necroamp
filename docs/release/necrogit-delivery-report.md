# NecroGit delivery report

Branch: `feature/necrogit` (base `main`).
PR: https://github.com/Hugo-BerC/necroamp/pull/10
Human acceptance: **NOT given.** All human gates stay open. This report does not claim acceptance, merge, tag or release.

Author: release engineering. Scope of this report: gate results and delivery state. The journal, as-built document, backlog and assets register are owned by the orchestrator.

## Commits

`git log --oneline 9232ba5^..HEAD` at the time of the gate runs (HEAD `a640586`, equal to `origin/feature/necrogit`):

| Hash | Subject |
|---|---|
| 9232ba5 | docs: add NecroGit spec and ADRs 0011-0014 |
| 9e342a6 | feat(github): add NecroGit shared contracts and main-process GitHub service |
| 2953027 | feat(github): add NecroGit IPC handlers, credentials and preload bridge |
| 19d208a | feat(necrogit): add NecroGit workspace UI |
| ea11931 | docs: add NecroGit skin design notes |
| cc02839 | test: update source policy tests for NecroGit bridge and transport |
| 07ad185 | fix(skins): raise NecroGit Actions label contrast tokens |
| f65d959 | test: fix stale bridge key lists and warm Shiki in highlight test |
| 53df4cc | test: add fast-check properties for NecroGit paths, URLs, Markdown and parsing |
| dec4d6c | test(e2e): add NecroGit Electron tests with mocked GitHub and screenshots |
| 52da360 | docs: add NecroGit auth setup guide and QA report (mocked, live and human labelled) |
| a640586 | docs(security): add NecroGit security review |

Commits made after a640586 (journal, as-built, backlog, assets, this report) are listed by the orchestrator in the PR.

## Pre-run script check

`package.json` scripts were read before running anything. There are no `pre*` or `post*` hooks. No script publishes, pushes, tags, calls `gh` or `curl`, or reads tokens. `package.json` has no `package` script yet, so packaging was not run (out of scope for this task).

## Gate results

Run locally on Windows (PowerShell), Node and pnpm as declared in `package.json`, on top of HEAD `a640586`.

| Gate | Result | Detail |
|---|---|---|
| `pnpm typecheck` | PASS | `tsc -b`, exit 0 |
| `pnpm lint` | PASS | `eslint .`, exit 0 |
| `pnpm format:check` | PASS | "All matched files use Prettier code style!" The scan also listed `.worktrees/...` paths. |
| `pnpm test:coverage` | PASS | 184 test files, 2579 tests, 8 skipped, exit 0. Coverage: statements 93.44% (6384/6832), branches 88.01% (4062/4615), functions 90.44% (1372/1517), lines 94.54% (5787/6121). |
| `pnpm build` | PASS | electron-vite built main, preload and renderer. Rollup printed comment-annotation warnings from `zod`. They are not errors. |
| `pnpm test:e2e` | PASS | Playwright Electron, 130 tests: 124 passed, 6 skipped, 0 failed (11.6 min). |
| `pnpm audit` | PASS | "No known vulnerabilities found" |

Caveats on these results:

- The working tree was not clean during the runs. `tests/e2e/lifecycle.spec.ts` had an uncommitted modification and `docs/architecture/necrogit.md` was untracked. The results therefore describe HEAD plus that edit. The orchestrator must commit it (or confirm it is intended) and re-run `pnpm test:e2e` if it changes behavior. I did not touch it.
- The 8 unit skips and 6 e2e skips were not individually audited by me.
- `.worktrees/` is untracked and must never be staged.
- Gates ran on Windows only. The CI matrix (Windows, macOS, Linux) was not executed by me.

## What is validated versus mocked

| Area | Status |
|---|---|
| GitHub service, IPC handlers, Zod validation, caching, pagination, rate-limit and offline handling | Validated by unit, integration and property tests against **mocked** transports. |
| NecroGit UI in the three skins | Validated by component tests and Electron e2e with **mocked** GitHub responses, plus axe checks in e2e. |
| Device-flow authentication | Validated against a **mock** only. |
| Real GitHub API calls (public browsing, Actions runs) | **Not validated live** by me. Tests are offline by design. |
| Credential storage via `safeStorage` | Exercised through test doubles. Real Windows, macOS and Linux keyring behavior is not validated. |
| Installers and packaging | Not started (out of scope). |

## Remaining limitations

- **No real GitHub App is registered.** Real GitHub App authentication is unvalidated, because no client ID exists. Registering the app is a human action. Setup steps are in the auth setup guide added in `52da360`.
- ADRs 0011 to 0014 are still **Proposed**. They have no human acceptance.
- Skin schema token limitation: NecroGit styling depends on the existing skin token set. Contrast fixes in `07ad185` used the available tokens. Skins cannot yet express NecroGit-specific tokens through the schema. See `docs/design` skin notes from `ea11931`.
- Security review (`docs/security/necrogit-security-review.md`) verdict is APPROVED with no High or Medium findings. Open Low findings:
  - NG-01: transport allow-list is broader than the endpoints used (github-engineer).
  - NG-02: any `github.com` link opens without a confirm dialog (desktop-engineer).
  - NG-03: packaged builds still honor `NECROAMP_GITHUB_CLIENT_ID` (desktop-engineer).
  - NG-04: token length limit is 2048 in the device flow and 512 in the credential store, so a long token would be lost on restart (github-engineer).
  - NG-05: Shiki and `marked` tokenize untrusted text on the renderer thread (frontend-engineer).
  - Info items NG-06 to NG-08 are in the review.
- The security review did not cover git history for secrets, `.github/workflows/**`, Electron Fuses, licenses or advisories of new transitive dependencies. It is a static read, not a live test.
- Auto-update, code signing and Linux targets (open decisions 10 to 12) are unchanged and undecided. No release or tag exists.

## Manual acceptance instructions

Prerequisites: Node 24 LTS and pnpm 10 installed. Use `pnpm` only.

1. `git fetch origin` then check out `feature/necrogit` in a clean checkout.
2. `pnpm install --frozen-lockfile`
3. Run the gates: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test:coverage`, `pnpm build`, `pnpm test:e2e`, `pnpm audit`. All should pass as in the table above.
4. `pnpm dev` and, with no network sign-in:
   1. Open NecroGit from the shell. Close it again.
   2. Select a public repository by owner and name. Check the metadata, default branch and branch selection.
   3. Navigate directories and use the breadcrumbs. Open a source file and check line numbers, highlighting and copy. Open the README.
   4. Open a binary file and an oversized file. Both should show a safe fallback.
   5. Open the Actions view. Check the queued, in progress, success, failed and cancelled styling, refresh, and the external link to GitHub.
   6. Click an external link. It must follow the approved navigation policy.
5. Play a local track, open NecroGit, then switch among Foundation, Morgul Revenant and Analog 1984. Playback must continue. Track, position, volume, equalizer, playlist and GitHub navigation must be preserved.
6. Go offline (disable the network). Playback and the player must work. NecroGit must show a clear offline state.
7. Optional, needs a human-registered GitHub App: follow the auth setup guide, set the client ID through the documented configuration, and run the device flow. Confirm sign-in, sign-out, expiry, cancellation and credential removal. Confirm no token appears in logs or the UI.
8. Record the outcome in the PR. Merging into `main` requires explicit human authorization naming the PR.

## Requested changes outside my scope

| Item | Owner |
|---|---|
| Commit or discard `tests/e2e/lifecycle.spec.ts` and `docs/architecture/necrogit.md`, then re-run e2e if needed | orchestrator |
| Fill in the PR URL above | orchestrator |
| NG-01, NG-04 | github-engineer |
| NG-02, NG-03, NG-07 | desktop-engineer |
| NG-05, NG-08 | frontend-engineer |

## Correction after merge: nested directory navigation (hotfix)

- **Problem:** manual testing found that expanding nested directories failed with "The request failed. Try again."
- **Root cause:** the IPC scope was built from the directory path. The `/` in nested paths is outside the scope schema alphabet, so main rejected the payload as `INVALID_PAYLOAD` and no GitHub request was sent.
- **Fix:** branch `hotfix/necrogit-nested-navigation`, based on `main` at `07a0280`.
- **Fix details:**
  - Scopes are sanitized and hashed.
  - The UI shows distinct invalid-request, invalid-response, rate-limit and network messages.
  - No security control changed.
- **Tests added:**
  - scope unit and property tests;
  - a mocked e2e test that expands nested directories and opens a source file;
  - an opt-in live smoke test against Hugo-BerC/necroamp. It passed.
- **Validation on the hotfix branch:** typecheck, lint, format:check, build, targeted unit tests, the live smoke test and the NecroGit e2e spec. The full gates passed on the same code on `feature/necrogit` (test:e2e: 125 passed).
- **Manual acceptance:**
  1. Open NecroGit and enter `Hugo-BerC/necroamp`.
  2. Expand `src` > `main` > `github`.
  3. Open `github-service.ts`. The source must appear highlighted, with no error.
