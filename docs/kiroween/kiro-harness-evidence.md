# Kiro harness evidence

NecroAmp extends Kiro's harness. It does not implement its own harness, agent runtime, hook engine or workflow engine. Everything below is Kiro configuration (files under `.kiro/`) plus Kiro CLI use. This page states what each piece is, where it lives, and what the repository proves about it. Where the repository holds no run evidence, the text says so.

## Inventory

| Capability | Location | Count | What it is |
|---|---|---|---|
| Steering | `.kiro/steering/` | 5 | `product.md`, `tech.md`, `structure.md`, `kiroween.md` (always-on foundation, including the governance rules 9 to 13) and `terminal-lifecycle.md` (rules for bounding and cleaning up shells and Electron processes) |
| Custom agents | `.kiro/agents/` | 9 | `necro-architect`, `desktop-engineer`, `audio-engineer`, `frontend-engineer`, `art-director`, `github-engineer`, `security-reviewer`, `qa-engineer`, `release-engineer`. Catalog: [docs/engineering/agent-catalog.md](../engineering/agent-catalog.md) |
| Skills | `.kiro/skills/` | 7 | `audio-processing`, `cross-platform-packaging`, `electron-security`, `github-integration`, `skin-development`, `testing-strategy`, `typescript-standards`. Catalog: [docs/engineering/skill-catalog.md](../engineering/skill-catalog.md) |
| Specs | `.kiro/specs/` | 5 | `audio-engine`, `ci-cd-packaging`, `desktop-foundation`, `necrogit`, `skin-engine` (each with requirements, design and tasks where present) |
| Workflows | `.kiro/workflows/` | 3 | `feature-development`, `quality-review`, `release-validation` |
| Hooks | `.kiro/hooks/` | 2 files, 4 hook entries | See the hook table below |
| MCP | `.kiro/settings/mcp.json` | 1 server | `repo-files`, the filesystem MCP server `@modelcontextprotocol/server-filesystem@2.4.1`, scoped to `docs/release` only |
| Kiro CLI | `scripts/kiro-review.mjs`, `.github/workflows/kiro-review.yml` | 1 script, 1 workflow | Headless, read-only reviews. Details: [docs/kiroween/kiro-cli.md](kiro-cli.md) |

Session history and what changed because of it: [kiro-journal.md](kiro-journal.md).

## Hooks: evidence classification

Classes: **configured** (the file exists and parses), **runtime-demonstrated** (Kiro fired it and a record exists), **manual** (a person or agent ran the hook's action by hand), **workflow-driven** (a Kiro workflow ran it), **Actions evidence** (a GitHub Actions run).

| Hook | State in `.kiro/hooks/` | Evidence class | What the repository proves |
|---|---|---|---|
| `post-task-quality-typecheck` (file `post-task-quality.json`) | Enabled. Trigger `PostTaskExec`, action `pnpm run --if-present typecheck`, 300 s timeout | Configured. Action verified manually | The journal (2026-11-30, "Hooks review") records a hand run of the action: `tsc -b`, exit 0, 1 s. It records that Kiro did not fire the trigger. No record of a runtime firing exists. Runtime: configured, no runtime evidence in repo |
| `post-task-quality-lint` | `enabled: false` | Configured | Disabled on purpose. No run evidence in repo |
| `post-task-quality-test` | `enabled: false` | Configured | Disabled on purpose (it would run the whole Vitest suite). No run evidence in repo |
| `ipc-security-check` (file `ipc-security-check.json`) | `enabled: false`. Trigger `PostFileSave` on `src/shared/ipc` and `src/preload`, an agent hook with a read-only prompt | Configured | Disabled on purpose (each save would start a model call). Configured, no runtime evidence in repo |

No hook was added or enabled for this work. Nothing in the repository shows a hook firing inside Kiro. The security review of IPC and preload code that the `ipc-security-check` hook describes was performed instead by the `security-reviewer` agent inside workflows, and by the Kiro CLI review (see below). That is not evidence that the hook ran.

## Workflows

The three recipes in `.kiro/workflows/` use only the nine agents above and forbid commit, push, tag, merge and publish in their step prompts.

- `feature-development`: requirements and architecture, human approval, domain-agent implementation, QA and security reviews, one quality gate, at most one targeted correction, final human approval.
- `quality-review` and `release-validation`: independent review and release checks.
- Workflow-driven evidence in the journal: a `quality-review` run (`desktop-foundation-final`, APPROVE WITH FIXES, no blockers), the release-candidate milestone (security-reviewer agent, then fixes), the GitHub App integration milestone, the skins milestones, and the final readiness work (see the journal entry dated 2026-12-03). The journal also states where no recipe was run.

## Kiro CLI

`scripts/kiro-review.mjs [release|security|packaging]` runs `kiro-cli chat --no-interactive` with only `read_file` and `grep_search` trusted, a wall-clock limit, and JSON Lines output under `.agents/kiro-review/` (not committed). `.github/workflows/kiro-review.yml` is `workflow_dispatch` only, restricted to `main`, read-only, bound to a protected GitHub Environment, and pins the CLI version and installer hash.

- Runtime-demonstrated (local): `node scripts/kiro-review.mjs packaging` ran on 2026-11-30 and finished with status `success`. Shell commands were requested three times and denied, which shows the read-only trust list holds.
- A headless run against the pinned filesystem MCP server also succeeded with `--require-mcp-startup` (see `kiro-cli.md`).
- The GitHub workflow has not run on GitHub (no `KIRO_API_KEY` environment secret was set). Not demonstrated.

## Permission boundaries

- **Agent tool lists.** Each agent file declares `tools` and `permissions.rules`. `security-reviewer` has no shell and may write only `docs/security/**`. `necro-architect` has no shell. `art-director` has no shell and owns `skins/**`. `release-engineer` may edit workflows and release docs but never publishes. Write scopes do not overlap (verified in [agent-review.md](../engineering/agent-review.md)). The `includeMcpJson` and `includePowers` fields keep MCP and Powers off for agents.
- **Kiroween rules 9 to 13** (`.kiro/steering/kiroween.md`): autonomous implementation, tests and commits are allowed. Merging into `main` needs explicit human authorization naming the PR. Agents never close a human gate for themselves. A later, stricter instruction wins. Tags, GitHub Releases and package publication need explicit human authorization. These rules exist because of a real incident: PR #5 was merged by a workflow step before the human confirmed the gate ([incident record](../engineering/incident-pr5-merge-authorization.md)).
- **Human gates still open** for this release: merge of the working branch, tag, publication, the independent licence review of the demo pack, and human acceptance of audio quality, skins and NecroGit sign-in by a non-owner account.
- **MCP scope.** The only MCP server is the filesystem server limited to `docs/release`. No GitHub MCP server and no Powers are used ([mcp-powers-evaluation.md](../engineering/mcp-powers-evaluation.md)).

## Engineering challenges and solutions

Each item is documented elsewhere in the repository. The source is named in the last column.

| Challenge | Solution | Source |
|---|---|---|
| An approval was claimed without the human's confirmation and a PR was merged early | Governance rules 9 to 13 in steering, a correction of the false claims, and a written incident record | `docs/engineering/incident-pr5-merge-authorization.md` |
| A sandboxed preload must be one CommonJS file while the app source is ES modules | Scoped exception E-ESM-1: main and preload output may be CommonJS, renderer stays ESM, `sandbox` and `contextIsolation` are never disabled | ADR 0002, `tech.md` |
| Untrusted renderer needs files and audio | Custom `app:` and media protocol with a media registry. The renderer never receives raw paths | ADR 0003, ADR 0006 |
| Skins must never execute code | Declarative manifest with a Zod schema, SVG safety rules, size limits, path-traversal rejection | ADR 0007, ADR 0010 |
| Debug switches could weaken a packaged build | Switch guard that normalizes `--`, `-` and `/` prefixes and exits 78, plus property tests | ADR 0017, `docs/security/review-rc-closure-1.md` |
| A GitHub token needs safe storage without a client secret | `safeStorage` only, fail closed on Linux without a keyring, no refresh. Expiry means signing in again | ADR 0001, ADR 0012, `docs/security/github-app-auth-review.md` |
| The Client ID must be public yet configurable per build | Build-time injection from a repository secret, ignored by packaged builds, empty in rehearsals | ADR 0018 |
| NecroGit went beyond the intended scope (My Repositories, token requests that could reach private data) | The feature was removed. Main gates every repository request on a public metadata check. Private repositories are reported as not found even when signed in | ADR 0019, `docs/security/necrogit-public-only-review.md` |
| A critical dependency advisory appeared on the day of a release run | A pnpm override, later a `tar` override, recorded with the audit output | `docs/security/dependency-audit-tar-advisories.md` |
| Bundling 12 verified tracks (about 214 MB) in every installer without committing audio | A checksum-pinned fetch from `provenance.json` URLs, a CI cache that is re-verified, staging into `resources/demo-music`, installer checks that fail on a missing or altered track. Two dead source URLs were found and corrected | `docs/release/demo-music-bundling-report.md`, `docs/engineering/demo-music-pack.md` |
| Installers grew by about 194 MiB | Measured and reported. Re-encoding was rejected because it changes the verified originals | `docs/release/known-limitations.md` |
| macOS CI hung on Keychain access in the packaged harness | Test launch uses `--use-mock-keychain` | kiro-journal.md, 2026-12-01 |
| A test window that renders no frames kept a stale layout variant | `setWindowSize` forces one frame, which exposed and fixed a real overlap | kiro-journal.md, 2026-12-03 |

Known limitations that remain are listed in [docs/release/known-limitations.md](../release/known-limitations.md).
