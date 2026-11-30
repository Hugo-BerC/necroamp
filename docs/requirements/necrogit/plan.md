# NecroGit plan summary

Copy this to `.agents/tasks/necrogit/plan.md` (orchestrator; necro-architect cannot write there).

- Scope: optional, read-only GitHub integration. All requests from main through one guarded transport (allow-list `api.github.com`, plus `github.com/login/*` for optional device flow, a needs-human-decision item).
- Decisions (all Proposed): ADR 0011 narrow Octokit (`@octokit/request` with injected guarded fetch; fallback to plain fetch needs a human steering decision), ADR 0012 GitHub App device flow, no secret, ADR 0001 storage, ADR 0013 transport, limits, IPC, ADR 0014 shell-level workspace with mini player, no skin schema change.
- Priorities: P0 browse, file and README viewer, Actions, skin integration, audio continuity. P1 auth and private repos. P2 notifications and polish.
- Ownership: github-engineer `src/main/github/**`, `src/main/ipc/github*`, `src/shared/github/**`. desktop-engineer credentials, channels, preload, external-link wrapper, wiring. frontend-engineer renderer and stores. art-director skin styling. qa-engineer property and e2e tests. orchestrator specs, eslint, dependencies.
- Order: T0 verify, T1 contracts, T1a channels, then main service and renderer in parallel, then auth, then QA and security review.
- Blockers needing the human: confirm ADR 0012 and 0013 (open decisions 2, 13), allow `github.com/login` host, approve dependency installs (Octokit request, Shiki, Markdown parser), register the App and supply a client ID for real auth validation.
- Not found: no earlier GitHub auth ADR exists, and no validated external-navigation policy exists yet (`shell.openExternal` is not called anywhere). Both are created by this plan.
- Full detail: `docs/requirements/necrogit/{requirements,design,tasks}.md`; target Spec path `.kiro/specs/necrogit/`.
