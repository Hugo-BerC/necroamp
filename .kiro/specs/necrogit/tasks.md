# NecroGit tasks

Order: T0 and T1 first, then T2 and T3 in parallel, then T4. Each task lists owner, requirements and done criteria. "Done" includes typecheck, lint and tests offline. Dependency installs ask the user.

## M0 Verification and contracts (P0)

- T0 (github-engineer) Verify endpoints, media types, header names, device flow host and paths, and Octokit bundling against official docs (`docs.github.com`, `octokit.github.io`). github-engineer reports results in its final message (it cannot write `docs/**`); necro-architect records them in `docs/architecture/necrogit-verification.md`. Done: ASSUMED marks in ADR 0011, 0012, 0013 and design section 5 resolved or flagged. R: A2.
- T1 (github-engineer) `src/shared/github/**` schemas, limits, names, errors with unit and arbitrary-input tests. Review: necro-architect. Done: R2.2, R2.4, R3.6 partial.
- T1a (desktop-engineer) Channel constants, `necroamp-api` types, preload group, key-set update. Needs T1. R2.1, R2.6.
- T1b (necro-architect) Contract change note entry. Done in this step (draft).

## M1 Main service (P0)

- T2.1 (github-engineer) `transport/` with allow-list, timeout, abort, size cap, redirects. R1.4, R3.1, R3.2.
- T2.2 (github-engineer) cache and rate-limit state, pure modules. R3.3, R3.4.
- T2.3 (github-engineer) `GithubApiClient`, endpoints, facade, error mapping, fixtures, handlers `src/main/ipc/github-handlers.ts`. R2.5, R4, R5.3, R6.
- T2.4 (desktop-engineer) wiring in `src/main/index.ts`, external-links wrapper, quit aborts. R5.6, R1.7.
- T2.5 (orchestrator) static policy and ESLint exemption for the transport directory only, boundary rule NecroGit versus audio. R1.1, R1.5.

## M2 Renderer P0 (parallel with M1 after T1a)

- T3.1 (frontend-engineer) workspace store, shell toggle, mini player, launcher card in the `github` region, strings. R8.
- T3.2 (frontend-engineer) explorer: search, owner/repo entry, branches, tree, breadcrumbs, states. R4.
- T3.3 (frontend-engineer) viewer: Shiki, plain-text fallback, copy, Markdown renderer. R5. Needs approved dependencies.
- T3.4 (frontend-engineer) Actions list, filters, status badges, open links. R6.
- T3.5 (art-director) optional per-skin decorative styling for the workspace and launcher through `data-part`. No manifest change. Licensed or original assets with records.

## M3 Auth P1

- T4.1 (desktop-engineer) `src/main/credentials/**` per ADR 0001, tests for the listed backend cases. R7.4.
- T4.2 (github-engineer) device flow and auth service with mocked server. R7.1, R7.3, R7.5.
- T4.3 (desktop-engineer) config reading for the client ID (`NECROAMP_GITHUB_CLIENT_ID`) without secrets. R7.2.
- T4.4 (frontend-engineer) sign-in UI states, code display, cancel, sign-out, banner for expiry. R7.
- T4.5 (maintainer) Real App registration and manual validation, labeled "real". R7.7. Needs human.

## M4 Quality

- T5.1 (qa-engineer) property tests: destination validator, path normalization, cache bounds, size cap, Markdown output, upstream JSON arbitrary input.
- T5.2 (qa-engineer) Playwright smoke with a local mocked GitHub (injected transport via test-only main flag that cannot be enabled in production): browse, view file, README, runs, offline, rate limit, audio position monotonic across toggles and skin switch, screenshots in three skins. R8.
- T5.3 (qa-engineer) extend static tests: no token in IPC schemas, CSP snapshot unchanged, preload key set.
- T5.4 (security-reviewer) review of transport, IPC, viewer, auth. Output in `docs/security/`.

## M5 P2

- T6.1 Notifications (R9), recent repos persistence, workflow filter polish. Optional.
- T6.2 (orchestrator) update `docs/kiroween/kiro-journal.md` and `structure.md` open-decision status after human approval.

## Definition of done for the milestone

R1 to R6 and R8 verified. P1 verified with mocks and labeled. Open decisions 2 and 13 still marked needs human decision until the maintainer replies. No control weakened (ADR 0005, 0003).
