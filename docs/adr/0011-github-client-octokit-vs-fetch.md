# ADR 0011: GitHub REST client, Octokit versus plain fetch

- Status: Proposed. Conforms to `tech.md` (stack table lists Octokit), so no steering conflict. The narrowing in option B and the fallback in the Decision need human confirmation.
- Related: ADR 0013 (transport and IPC), `.kiro/skills/github-integration`, `docs/requirements/necrogit/design.md`.

## Context

NecroGit needs about ten read-only REST calls (repository search and metadata, branches, directory contents, file contents, README, workflows, workflow runs, rate limit) and, for optional sign-in, two form posts for the device flow. All calls run in the Electron main process. `connect-src 'none'` stays in the renderer CSP.

Evidence limits. Context7 and web documentation tools were not available to this agent in this step, so Octokit package layout, current major versions, module format and GitHub REST details were not re-read from official sources. Items marked ASSUMED must be verified by github-engineer in task T0 before any dependency is added. No version number is chosen here (`tech.md`: resolve at install).

Constraints that matter:
- Main is built as CommonJS (E-ESM-1, ADR 0002). Recent Octokit packages are, to our recollection, ESM-only (ASSUMED), so they must be bundled into the main output instead of externalized.
- Every request must pass a destination allow-list, a timeout, an abort signal, a response size cap and rate-limit accounting (ADR 0013). Those controls must not be bypassable by a library default.
- `tech.md` forbids new runtime dependencies without need and requires a recorded license.

## Options

| Option | Correctness | Simplicity | Reversibility | Consistency with steering |
|---|---|---|---|---|
| A. Full `octokit` meta-package (REST, pagination, throttling, retry, auth, webhooks, app strategies) | Good typings. Built-in throttle and retry plugins make timing less predictable and can retry without our cache or cancel logic. | Largest dependency tree and bundle in main. | Hard to drop later. | Matches the stack table. |
| B. Narrow Octokit: `@octokit/request` (route templating, headers, typed errors) with an injected `fetch` that is our guarded transport. No throttling or retry plugins. Our own Zod validation, pagination, cache and rate-limit state. | Library never touches the network on its own. Our transport enforces all limits. Responses are validated by Zod, not trusted from Octokit types. | Small surface. Two thin modules. | Transport and endpoint modules sit behind our own `GithubApiClient` interface, so swapping to C touches one file. | Matches "Octokit" in the stack table. |
| C. Plain `fetch` with hand-written route builder | Full control. We must write header, error, `Link` parsing and URL building ourselves. | Smallest dependency count, most own code. | Easy. | Departs from the stack table. Needs a steering change. |

## Decision

Adopt option B, narrowly.

1. github-engineer implements `GithubApiClient` (our interface) over `@octokit/request` with `request.fetch` set to the guarded transport from ADR 0013. No Octokit plugin that retries, throttles or paginates by itself is used. Auth tokens are passed per call from the credential holder, never stored in the Octokit instance for its lifetime.
2. Response bodies are parsed with strict Zod schemas in `src/shared/github/**`. Octokit and OpenAPI types are not part of any shared or IPC contract.
3. Gate T0 (before adding the dependency): github-engineer confirms (a) license is permissive and recorded in the PR, (b) the package bundles into the CommonJS main output with electron-vite, (c) the custom `fetch` hook receives the abort signal and every request, (d) bundle cost is acceptable. Install is an approval-gated action (`pnpm add`). The ADR 0004 script policy applies, and no install script may be approved.
4. If T0 fails on (b) or (c), fall back to option C behind the same interface. That departs from the `tech.md` table, so it needs a human decision and a steering update. Nothing else in the design changes.

## Consequences

- Public browsing does not depend on Octokit specifics. The interface and the fixtures are written first and are reusable under either option.
- The main bundle grows by the size of `@octokit/request` and its dependencies. Measured in T0.
- Two parsers of truth are avoided: Octokit types are advisory, Zod is authoritative.
- Device-flow posts to `github.com/login/...` use the same transport directly without Octokit (they are not REST API routes).

## Alternatives rejected

- Full `octokit` (A): hidden retries and throttling conflict with explicit cancellation and the visible rate-limit state.
- Renderer-side Octokit or fetch: forbidden by `tech.md` (network only in main).
