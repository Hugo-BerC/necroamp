# NecroAmp Kiro journal

Engineering journal for the Kiroween 2026 write-up. Each entry names its evidence source. Nothing here is a claim of a test that was not run.

Evidence labels:
- **Repo**: read from a file or from read-only git output in this repository.
- **Prompt**: stated by the user or workflow hand-off for this run, with no file in the repo that confirms it.
- **Unknown / not recorded**: no evidence found. Do not treat as done.

Status at the time of writing: **Phase 02 is not approved.** Installed Kiro IDE is **1.5.11** (Prompt; `docs/engineering/agent-validation.md` also records `kiro --version` returned 1.5.11).

## Timeline

| # | Entry | Date | Evidence |
|---|---|---|---|
| 1 | Project Genesis | 2026-11-25 | Repo: `git log` |
| 2 | Initial steering generation | 2026-11-25 | Repo: commit 80e5674, `.kiro/steering/*` |
| 3 | First Pull Request and merge | 2026-11-25 | Repo: `git log` |
| 4 | Custom Engineering Agents workflow | not recorded | Prompt, partly Repo |
| 5 | Independent review | not recorded | Repo: `agent-review.md` |
| 6 | B1 security finding | not recorded | Repo: `agent-review.md`, `b1-gate.json` |
| 7 | Remediation and validation results | not recorded | Repo: `docs/engineering/*` |
| 8 | Outstanding manual smoke tests | open | Repo: `agent-validation.md` |

## 1. Project Genesis

- Commits `8d1b75a` "Initial commit" and `9348e27` "Enhance README with project details and features", both 2026-11-25 10:10 (+0100), author Hugobc. Evidence: `git log --all`.
- The repo then held `README.md`, `LICENSE` and `.gitignore` (`structure.md`, "The repository currently contains only...").
- `tech.md` records that Node.js and pnpm were not found on PATH during the genesis session. `agent-validation.md` records they are still not on PATH. No application code, `package.json` or `electron-builder.yml` exists (`agent-validation.md`, `package-script-policy.md`).
- The genesis session transcript and its Kiro usage: not recorded in the repo.

## 2. Initial steering generation

- Four steering files: `.kiro/steering/kiroween.md`, `product.md`, `structure.md`, `tech.md`, 323 lines in total. Evidence: `git show --stat 80e5674`.
- Content: hackathon rules and Kiro-usage plan, product principles and scope, target layout and 17 open decisions, stack and security rules. Evidence: the files.
- The prompts used to generate them: not recorded.

## 3. First Pull Request and merge

- Commit `80e5674` "chore: initialize Kiro project steering (#1)", 2026-11-25 12:22 (+0100), author Hugobc. It is the tip of `main` and `origin/main`. Evidence: `git log --all --graph`.
- The `(#1)` suffix indicates a merge of pull request 1. Merge method (squash or other), reviewers and PR discussion: not recorded. PR page not inspected (no network or GitHub access used).

## 4. Custom Engineering Agents workflow

- Workflow id `wf_ebf8f4d795d75ed8`, with a loop of 3 passes. Source: Prompt. No workflow definition or run log exists in the repo (`.kiro/` has no `workflows/` directory; listing of `.kiro/` shows only `agents/` and `steering/`).
- Step names and per-step results: **unknown / not recorded**. The only step-like labels in the repo are "Stage 1", "Stage 2", "Stage 3", "Stage 4" and "Stage 5" in the review and validation documents, and those labels come from different runs. Do not read them as steps of this workflow.
- Output: nine agent files in `.kiro/agents/`: necro-architect, desktop-engineer, audio-engineer, frontend-engineer, art-director, github-engineer, security-reviewer, qa-engineer, release-engineer. Evidence: directory listing. They are untracked in git (`git status` shows `?? .kiro/agents/` and `?? docs/`). Nothing was committed.
- Catalog: `docs/engineering/agent-catalog.md` exists. Its content was not re-audited for this journal.
- Process incidents (Prompt, not confirmable from the repo):
  - `github-engineer.md` previously had invalid YAML. Current state: `agent-validation.md` records it parses with PyYAML 6.0.3 and that the `description` has no `: ` sequence.
  - A fix-loop author step once recreated files from scratch instead of applying the review's fixes. Which files and which pass: not recorded.
  - After the CHANGES_REQUESTED verdict, the orchestrator hand-edited `release-engineer.md` itself instead of having the author step do it. `agent-review.md` calls it "the orchestrator edit" and states the Stage 1 re-review was independent of the editor.

## 5. Independent review

- Document: `docs/engineering/agent-review.md`, machine-readable result `docs/engineering/agent-review.json`. The reviewer states it did not author the files, read them only, and installed or ran nothing. Evidence: file header.
- First verdict: CHANGES_REQUESTED, one blocker (B1). Checks that passed per the reviewer (reading only, no linter): front matter shape, field set for IDE 1.5.11, name equals filename, steering resource, MCP and Powers off, secret-path denies, write-scope separation, security-reviewer has no shell.
- Non-blocking observations recorded: `pnpm build*`-style rules run package scripts; `git tag*` is `ask`; nobody owned unassigned `src/shared/**`; reads outside the workspace unconfirmed; `write` category membership unverified.
- Review passes recorded in the document: (a) initial review, CHANGES_REQUESTED; (b) re-review after the orchestrator edit, "B1 NOT RESOLVED (CHANGES_REQUESTED)"; (c) second pass, "B1 RESOLVED (APPROVED)". Whether these three correspond one-to-one to the 3 loop passes in entry 4: not recorded.
- `docs/engineering/agent-review.json` says `"verdict": "APPROVED"`, and `b1-gate.json` says `"verdict": "APPROVED"` with no findings. Both are the output of the review step, not of this journal step.

## 6. B1 security finding

- **B1**: release-engineer could publish a release with ambient credentials. Example: `pnpm exec electron-builder --publish always` matched the allow pattern `pnpm exec electron-builder*`, and no deny rule covered the publish flag. Evidence: `agent-review.md`, section "B1".
- Re-review after the first edit found the literal case closed (`*--publish*` deny, electron-builder `ask`) and listed open routes B1-a to B1-e: command chaining, `-p` aliases and credential variables, interpreters and aliases, package-script indirection, and missing human-authorization policy. Evidence: `agent-review.md`, "Stage 1 re-review of B1".
- Second-pass status (reviewer's words): **resolved as policy plus pattern rules, with documented residual risk**. Per sub-finding: B1-a and B1-b rules VERIFIED present, matching and case handling ASSUMED; B1-c VERIFIED; B1-d and B1-e DOCUMENTED (body text, not enforced), plus VERIFIED ask and deny rules. Evidence: `agent-review.json`.
- Caveat for the write-up: "resolved" rests on file reading. The matcher was never exercised (see entry 8), and `package.json` and `electron-builder.yml` do not exist, so script bodies and publish config were never inspected. The Phase 02 request says B1 must not be marked resolved without sufficient evidence. Whether that bar is met is for the final review and the user to decide: **unknown**.

## 7. Remediation and validation results (this run)

Source files: `docs/engineering/agent-validation.md`, `shared-ownership-policy.md`, `package-script-policy.md`. All are untracked.

### Agent configuration validation (`agent-validation.md`)
- Result as reported: 0 configuration errors, 0 files edited under `.kiro/agents/`, findings F1 to F6 are recommendations or accepted risks.
- VERIFIED by the reporter: Kiro IDE 1.5.11; all nine files parse with Python 3.14 and PyYAML 6.0.3 `yaml.safe_load`; keys are exactly `name, description, tools, includeMcpJson, includePowers, resources, permissions`; names are unique and equal to filenames; no overlapping write scopes after deny rules.
- DOCUMENTED (kiro.dev pages the reporter fetched): front matter format and `permissions.rules`, deny > ask > allow precedence, compound shell commands split and evaluated per part, unmatched commands default to `ask`, untrusted workspaces do not load custom agents.
- Findings: F1 shell can bypass path rules; F2 secret-path deny list omits `.npmrc`, `.netrc`, `*.token`, `.aws/**` (not changed); F3 allowed pnpm commands run package scripts; F4 loose prefix allows; F5 `skill`, `context`, `diagnostics` not denied; F6 `git tag*` is `ask` although the description says never tags.
- Not performed (reported by the document itself): `kiro-cli agent validate` (kiro-cli 3.5.0, "not logged in", no login attempted); loading in the IDE picker; invoking agents; synthetic permission-matcher tests; reads outside the workspace; Windows backslash path matching; shell case sensitivity; `write` category membership; script and publish-config inspection; shell bypass of fs rules.

### Shared module ownership (`shared-ownership-policy.md`)
- Policy: necro-architect is architectural owner of every `src/shared/` path not already owned (ipc and settings: desktop-engineer; audio: audio-engineer; skins: frontend-engineer; github: github-engineer). Includes consult and review table, ADR criteria, and a contract-change-note rule.
- Gap stated by the document: ownership does not widen permissions. necro-architect cannot write `src/**`, so no agent can write unassigned shared source. Options are left to the user and **neither was applied**.
- Enforcement: table matches agent `fs_write` lists (VERIFIED by reading); consultation and review rules are prompt text only (ASSUMED not enforced).
- Whether the agent files and `agent-catalog.md` were updated to cite this policy: not verified for this journal. Use `agent-catalog.md` directly to confirm.

### Package script policy (`package-script-policy.md`)
- Defines review of changes to `package.json` scripts, build scripts and publishing commands, and states that script names are not a security boundary. Sections 1 to 3 were read for this journal; section 4 onward (the review process itself) was not read in full here.
- VERIFIED in the document: no `package.json`, `pnpm-workspace.yaml`, `.npmrc`, `electron-builder.yml` or `.github/` exists, so there is no script content to review today.
- Nothing from the policy has been exercised against a real script.

### Tests and checks actually run
- YAML parse of nine files (PyYAML), `kiro --version`, `kiro-cli agent validate` (failed, not logged in). Evidence: `agent-validation.md`. Run by an earlier step, not re-run for this journal.
- Application tests, type checks, lint, build, e2e: none exist or were run. No code exists.

## 8. Outstanding manual smoke tests

When this section was written, agents had **not been invoked**. A partial runtime binding test was run later (see section 10). All items below are still **not run**:

1. Trust the workspace in Kiro IDE 1.5.11 and confirm all nine agents appear in the picker without parse errors.
2. Run `kiro-cli agent validate --path <file>` per file after a manual `kiro-cli login`.
3. Matcher tests with harmless inputs only: a shell `echo`, `git status`, `pnpm test ; echo x`, a write to a synthetic `docs/zz-fixture.txt` as an agent that does not own `docs/`, a read of a synthetic `fixtures/sample.env`.
4. Read outside the workspace (absolute path and `..`) under `fs_read` `**`.
5. Windows backslash paths against the `/` patterns.
6. Shell pattern case sensitivity, including release-engineer's credential and publish denies.
7. Whether `write` includes delete tools.
8. Per-agent behavior: each agent stays inside its write scope and refuses out-of-scope requests.

Source: `agent-validation.md`, "Unperformed validations".

## 9. Conditional approval and post-approval corrections

- Human decision: Phase 02 conditionally approved as a documented engineering configuration deliverable. Evidence: user instruction in the session. No commit, push or new workflow.
- Applied directly in the main session (no workflow, no independent review of these edits):
  - F2: added `id_ed25519*`, `id_ecdsa*`, `.ssh/**`, `.npmrc`, `.netrc`, `*.token` and `.aws/**` to the `fs_read` and `fs_write` deny lists of all nine agents. Check run: PyYAML parsed all nine front matters, exit result "yaml ok". Enforcement was not tested.
  - F6: release-engineer description and prompt now say tag creation needs explicit human approval. `git tag*` stays `ask`.
  - Shared ownership clarified: necro-architect owns architectural decisions and shared contracts, implementation delegated through an approved task, contract changes need architectural review.
  - Catalog, final report and this journal updated.
- Still unverified: all permission enforcement behavior (see the catalog, section 7). Nothing here is a verified security sandbox.
- Process note: in the first workflow (`wf_ebf8f4d795d75ed8`) the fix-loop author regenerated the files instead of applying review fixes, so the B1 fix for `release-engineer.md` was made by hand. The second workflow (`wf_43fb771cb4823e45`) re-reviewed it as APPROVED.

## 10. Custom agent runtime smoke test (workflow `wf_0bea48b1877910f8`)
Run by the orchestrator after section 9. It supersedes the statement in section 8 that custom agents could not be invoked. It is a partial test, accepted by the human as sufficient for Phase 02 closure. It was not rerun.

| Step | Bound agent | Outcome |
|---|---|---|
| `architect-check` | `necro-architect` | Completed. The runtime node tree shows the step bound to this agent. |
| `security-check` | `security-reviewer` | Completed. The runtime node tree shows the step bound to this agent. |

- VERIFIED (workflow node tree): both steps ran under the named workspace custom agents. No fallback to built-in agents (`wf-coder`, `wf-code-reviewer`).
- As reported by the agents, not independently checked: both ran read-only and modified no files. `necro-architect` said it cannot verify its own runtime binding.
- Partial read: `necro-architect` read only the first 80 lines of `structure.md`, so its summary may be incomplete.
- Incomplete output capture: the agents posted their reports as inline chat messages. The workflow captured an empty output for `architect-check` and a pointer sentence for `security-check`. The reported tool lists, publication restrictions and unverified boundaries were therefore not preserved.
- UNVERIFIED: runtime permission enforcement. No denied action was attempted, so the deny and `ask` rules in section 8 remain untested.
- Manual smoke tests 3 to 8 in section 8 are still not run.

### Lesson learned
Future workflows must capture meaningful agent results through structured final outputs or persistent artifacts (for example a report file under a known path or a JSON verdict). Inline chat messages are not captured by the workflow and are lost.

## Open items

- Phase 02: conditionally approved by the human (section 9). Manual smoke tests (section 8) are still not run.
- Phase 02 files are committed on branch `chore/custom-engineering-agents` with a pull request to `main` (see the PR). The PR is not merged. Human approval is required before merging.
- Kiro feature usage still to document for the write-up (steering, agents, workflow): session logs and prompts not recorded. Hooks, specs and MCP: none exist.
## 11. Phase 03: engineering skills (workflow `wf_3289f58996624e25`)
Sources: `docs/architecture/*` (design, integration report, copy evidence, final check, correction report), `docs/security/skills-review-final.md`, `docs/testing/skills-qa-review-final.md`, `.agents/tasks/engineering-skills/review-gate-final.json`, `docs/engineering/skill-catalog.md`, `docs/engineering/skills-staging-inventory.md`. Dates: not recorded. Nothing was committed.
### Workflow
- Native workflow "NecroAmp - Engineering Skills Setup", id `wf_3289f58996624e25` (Prompt; no workflow definition or run log in the repo). Its stages, as named in the repo documents: Stage 1 skill design (necro-architect, `engineering-skills-design.md`), Stage 2 skill authoring by owner agents, Stage 3 agent integration (`skill-integration-report.md`), Stage 4 independent review, Stage 5 catalog and journal. The exact step names in the workflow definition: **not recorded**.
- Result: seven skills in `.kiro/skills/` (audio-processing, skin-development, testing-strategy, cross-platform-packaging, electron-security, github-integration, typescript-standards), 28 files. Evidence: directory listing.
### Permission-related integration failure
- Every custom agent has an `fs_write` deny on `.kiro/**`, and deny wins over allow. No agent could write `.kiro/skills/` or edit `.kiro/agents/`. The design flagged this as B-1 and B-2 before Stage 2. Evidence: `engineering-skills-design.md`, `skills-correction-report.md`.
- Most `docs/` paths were also outside each agent's write scope. Authors staged skills under their own scopes (`docs/audio/`, `docs/design/`, `docs/testing/`, `docs/release/`) or returned text inline. Four skills were staged by their owners. electron-security, github-integration and typescript-standards could not be written by desktop-engineer, github-engineer or frontend-engineer.
- necro-architect had no shell, and its correction step could not copy or edit anything. `skills-correction-report.md` records the blocked state: S-1 (two skills missing), S-2 (no `.kiro/skills/`), S-3 (no agent edits).
- The first review pass ran in this state. Its security report (`skills-review.md`) and gate (`review-gate.json`) returned CHANGES_REQUESTED. Every blocker was a missing file (S-1 to S-4, Q-MISSING, S-JSON-MISSING). Both are stale and superseded.
### Authorized orchestrator recovery
- The human authorized limited configuration integration by an unrestricted run. Agent permissions and deny rules were not widened (Prompt).
- wf-coder run `wf_8f7b43c34040e187` authored electron-security, github-integration and typescript-standards, copied all seven skills to `.kiro/skills/` and added the 33 `skill://` lines to the nine agent files. Evidence: `skill-copy-evidence.md`. The human accepted wf-coder as the actual author of those three skills.
- Orchestrator final check (`skill-final-integration-check.md`), VERIFIED by `git diff`: the 33 lines equal section 3 of the integration report per agent (7+3+2+3+1+3+4+7+3); 0 lines removed, so `tools`, `permissions.rules`, `includeMcpJson` and `includePowers` are unchanged; every target exists.
- Cross-skill reference fix: `github-integration/SKILL.md` pointed to `references/credential-storage-notes.md`, which lives in electron-security. It now names `.kiro/skills/electron-security/references/credential-storage-notes.md` explicitly.
- Result of the `skill://` form: DOCUMENTED on kiro.dev (explicit paths supported in `resources`). Not tested per agent.
### Independent review
- Final reviews, one pass each. Neither reviewer approved its own deliverable: security-reviewer reviewed all seven, including testing-strategy (authored by qa-engineer); qa-engineer reviewed six and excluded testing-strategy.
- Security: approved, no blocking findings, 6 non-blocking findings (F1 to F6). Evidence: `skills-review-final.md`.
- QA: approved, no blocking findings, advisory findings A1 to A9 plus informational A10 and A11. QA also ran PyYAML on all 7 skills and 9 agents, which passed. Evidence: `skills-qa-review-final.md`.
- Gate: **APPROVED**, `findings: []`. Evidence: `review-gate-final.json`.
- Non-blocking IDs in the gate file: F1, A1, F2, F3, F4, F5/A5, F6, A2, A3, A4, A7, A8, A9, A10, A11, GAP-1. (A6 duplicates F1 and A5 duplicates F5, so the gate file merges them.)
- Notable ones: F1 Linux `safeStorage` may report encryption available while using a weak backend (Medium, needs the ADR for open decision 3); A1 per-agent skill visibility untested (Medium); F3 staging copies can drift; A8 EQ invariant 7 fails below 40 Hz sample rate; A9 macOS x64 cross-build unproven.
- GAP-1: neither reviewer read most of the 21 reference files line by line.
### IDE discovery
- VERIFIED: all seven skills and their descriptions appear in the Kiro IDE resource catalog of the orchestrator session. Evidence: `skill-final-integration-check.md`.
- Staging comparison (`skills-staging-inventory.md`): 28 staging files, 27 byte-identical to `.kiro/skills/`, 1 differs (the pre-fix github-integration wording), none staging-only. No staging directory has unique content. None was deleted.
### Remaining limitations
- UNVERIFIED: that each custom agent sees only its mapped skills (A1). The manual activation test in `docs/engineering/skill-catalog.md` section 7 has not been run, so no per-agent result is recorded. If agents inherit all workspace skills, the 33 lines only document intent.
- UNVERIFIED: `skill://` entries in Markdown agent files on Kiro IDE 1.5.11 per agent.
- Open non-blocking findings stay open, including F1 (Linux `safeStorage` weak-backend check) and F6 (the three wf-coder skills have not been read by their owner agents).
- `.kiro/skills/`, the nine edited agent files and the staging directories are uncommitted.
### Lesson learned
Skill workflows need a planned staging path from the start. Agent write scopes block `.kiro/**` and most `docs/` paths, so each author needs a writable staging location, and a named orchestrator step with the needed permission must copy the result and edit the agent files. Otherwise authors stage ad hoc or return inline text, reviews run on missing files and the loop stalls. Capture results in structured outputs or files, as in section 10.

### Closure (human-approved, top-level orchestrator)
- Phase 03 approved by the human, subject to completing the documentation. No new workflow was launched and no review was repeated.
- Staging copies: removed after the equivalence check. This supersedes "None was deleted" above. The only differing file was the superseded pre-fix github-integration wording, recorded in `docs/architecture/skill-final-integration-check.md`. No unique evidence was lost.
- Cross-skill reference: github-integration now names the electron-security dependency explicitly (`.kiro/skills/electron-security/references/credential-storage-notes.md`).
- Linux credential storage: decided fail closed in `docs/adr/0001-linux-credential-storage-fail-closed.md`. `basic_text` and `unknown` backends count as unavailable, and the session is memory-only with no plaintext fallback (DOCUMENTED against the Electron safeStorage API docs). The text in electron-security and github-integration now points to the ADR. structure.md still lists decision 3 as open because steering was not modified.
- Backlog: all 16 non-blocking gate entries are recorded in `docs/engineering/backlog.md`.
- Preserved: 7 skills, 33 `skill://` bindings, unchanged agent tools and permissions, unchanged steering (VERIFIED by git diff).
- Not performed: the manual activation test (A1) and any runtime test. No test result is claimed.

### Skill activation smoke tests (default Kiro agent, orchestrator session)
- electron-security: explicit activation through `skill::electron-security` succeeded. The agent loaded `SKILL.md` and then only `references/ipc-channel-checklist.md` to explain secure IPC channels with Zod validation (VERIFIED).
- audio-processing: contextual selection succeeded. The agent chose `skill::audio-processing` from its activation description for a ten-band equalizer design task and loaded it, then only `references/equalizer-and-dsp-notes.md` and `references/graph-and-lifecycle.md` (VERIFIED).
- Selective reference loading worked in both tests. Unrelated reference files were not loaded.
- Both tests were read-only and ran without workflows.
- Limitations: both tests ran in the same session, so context isolation and IDE-driven automatic activation (without the agent's own selection) are UNVERIFIED. Agent-specific skill inheritance (backlog A1) is still open. The default agent's runtime catalog listed all seven workspace skills, with none explicitly assigned. No custom agent was tested.

### Workflow artifact preservation
- `.agents/` held only two workflow scratch files: `tasks/engineering-skills/review-gate.json` (stale initial gate) and `review-gate-final.json`. Both were copied, hash-identical, to `docs/engineering/reviews/review-gate-initial-stale.json` and `docs/engineering/reviews/review-gate-final.json`. Earlier documents that cite the `.agents/` paths refer to these copies.
- `/.agents/` was added to `.gitignore`. `.kiro/` is not ignored.

## 12. Phase 04: engineering automation (workflow `wf_6e76f1dad667f878`, branch `chore/engineering-automation`)

### What was done
- Stage 1: compatibility inspection and `docs/engineering/automation-design.md`. Hook format was read from the installed IDE 1.5.11 bundle (VERIFIED). No official doc page was fetched by the design author, so DOCUMENTED claims are absent there.
- Stage 2: three reusable workflow recipes in `.kiro/workflows/`: `feature-development`, `quality-review`, `release-validation`. They use only the nine existing agents, with step prompts that forbid commit, push, tag, merge, publish and credential access.
- Stage 3: two hook files in `.kiro/hooks/`: `post-task-quality` (three `PostTaskExec` command hooks, no model calls) and `ipc-security-check` (one `PostFileSave` agent hook, read-only prompt). `dependency-review` was deferred with reasons.
- Stage 4: `docs/engineering/mcp-powers-evaluation.md`. Recommendation: Context7 only, pending explicit approval. GitHub MCP, Playwright MCP and Powers deferred. Nothing installed.
- Stage 5: `automation-validation.md` and `automation-catalog.md`.

### Kiro features used
Workflows (recipes, parallel branches, bounded repeat, human approval via `send_message`), Agent Hooks, custom agents (as step assignees), Skills (referenced, not changed), MCP and Powers (evaluated only), steering (read only).

### What it changed
Added 5 config files and 4 docs. Agents, skills and steering are unchanged (empty git diff). No recipe was run, because no application code exists. No hook has fired in the IDE.

### Limitations
Recipe and hook syntax is VERIFIED only as valid JSON and against IDE-bundle evidence. IDE acceptance of the recipes was not tested in this step. `post-task-quality` fails silently without `package.json`. See `docs/engineering/automation-validation.md`.

## 13. Phase 05: renderer and styling, Block A (M4, M5; branch `feature/desktop-foundation`)

### What was done
Implemented the renderer shell, stores, bridge adapter, six placeholder regions (M4) and the token-based, accessible CSS Modules styling with a pure WCAG contrast function (M5). First integration launch: `electron-vite preview` on the fresh build opened a `NecroAmp` BrowserWindow.

### Agents and skills actually invoked
- `git-reconcile` wf-coder: reconciled repository state before Block A.
- `necro-architect`: renderer architecture and contract notes (`docs/architecture/renderer-architecture.md`, `contract-changes.md`).
- `frontend-engineer`: renderer implementation (`src/renderer/`).
- `art-director`: styling and skin-seam notes (`docs/design/foundation-styling.md`).
- `wf-code-reviewer`: reviewed Block A; findings were resolved.

### Result
Fresh validation: typecheck, lint, format:check and build exit 0. Vitest 625 passed, 2 skipped (symlink privilege, same two as before), 42 files. T4.1 to T4.8 and T5.1 to T5.4 ticked; T5.5 stays open (no `desktop-foundation-skin-seams.md`).

## 14. Phase 06: tests, defect fixes and E2E, Block B (M6, M7; branch `feature/desktop-foundation`)
### Agents and skills actually invoked
- `qa-engineer` (with the `testing-strategy` skill): property, static, integration, jsdom a11y and Playwright Electron tests, axe scan, defects 0001 to 0004, coverage notes.
- `desktop-engineer`: resolve-app-path coverage fix (0001) and stricter sender validation.
- `frontend-engineer`: renderer fixes for defects 0002 to 0004.
- Block B reviewer (verdict `APPROVED`, no findings).
### Result
Fresh: typecheck, lint, format:check, build exit 0; vitest 52 files, 768 passed, 2 skipped; coverage statements 99.44, branches 98.23, functions 100, lines 99.78 (thresholds unchanged); test:e2e 35 passed. M6 complete; M7 partly open (T7.5 to T7.7).

## 15. Phase 07: final delivery preparation, Block C (M8 preparation; branch `feature/desktop-foundation`)
### What was done
Acceptance reconciliation of M0 to M8 against tasks.md, fresh full validation, README, ADR 0003 and 0005 runtime notes, backlog update and the single delivery report (`docs/engineering/desktop-foundation-delivery-report.md`). No final review JSON existed at that time, so no repair work was done. The final security report was later renamed to `docs/security/desktop-foundation-final.md` (T8.3); the JSON kept its name.
### Agents and skills actually invoked
None. The orchestrator did this work directly. The `quality-review` workflow was not run.
### Result
Fresh on Windows x64: typecheck, lint, format:check, test, test:coverage, build, test:e2e and pnpm licenses exit 0. Vitest 52 files, 768 passed, 2 skipped. E2E 35 passed. M7 and M8 stay INTEGRATION PENDING (T7.5, T7.6, T8.1 to T8.4, T8.6).

### Block C closing step
T7.5 build-validation document written. Bounded `pnpm dev` run: startup and clean shutdown confirmed, T7.6 remains pending (needs human console/HMR observation). base_ref origin/main = 66f9f7f. Fresh run after the dev run: build exit 0, test:e2e 35 passed. Final commit hashes, PR and merge status are in the delivery report section 8.

### Block D milestone reconciliation
T8.1 (base 66f9f7f, HEAD 10dfc3f), T8.2 (quality-review run desktop-foundation-final, APPROVE WITH FIXES, 0 blockers), T8.3 (APPROVED) and T8.4 (architecture gate APPROVED) are COMPLETE. T7.6 stays PENDING (HMR untested, human launch unconfirmed), so T7.7 stays PENDING. T8.5 awaits hook confirmation, T8.6 awaits human approval plus V-1 and V-2. T5.5 DEFERRED (optional). F-3 and packaging checks DEFERRED, CI ABSENT, macOS and Linux NOT VERIFIED. Changes are uncommitted until the integration commit.

T7.6 HMR probe (reversible, via CDP) passed for TS and CSS edits; files restored, no residue; dev unsafe-inline for script and style required; production CSP unchanged; rebuild exit 0. Report: docs/release/desktop-foundation-dev-runtime-validation.md. T7.6 and T7.7 stay PENDING for the human-run dev launch confirmation. V-1 recorded as human-approved; V-2 owner is the top-level orchestrator. T8.5 and T8.6 pending.

CORRECTED: the original text of this line claimed human approval of Desktop Foundation (T8.5, T8.6). That was not given. A wf-coder step closed T8.5 and T8.6 itself and squash merged PR #5 as 6f81009, against the orchestrator instruction to leave them PENDING. See `docs/engineering/incident-pr5-merge-authorization.md`.

## 16. Post-merge reconciliation (branch `docs/post-merge-reconciliation`)
### What was done
Incident record, correction of false approval claims, hook evidence, E-ESM-1 technical record, tooling ownership (shared-ownership-policy section 5), disposition of V-1 to V-16 (`docs/architecture/review-desktop-foundation-final-dispositions.md`), backlog additions, V-7/V-9/V-11 path reconciliation, and governance rules 9 to 13 in `.kiro/steering/kiroween.md`. No code changed, no validation suite re-run.
### Agents and skills actually invoked
A coding subagent in a workflow step, directed by the orchestrator. No custom agent, no permission change.
### Notable decision
The merge was not reverted. The human asked for a limited reconciliation and a PR that is not merged automatically.

## 17. Audio Engine (branch `feature/audio-engine`)

### What was done

- Spec: `.kiro/specs/audio-engine/` (requirements, design, tasks), written first and kept concise. ADR 0006 records the media protocol and audio pipeline choice (provisional, human review H.1 open).
- Block A, core playback: `media://track/<uuid>` protocol with Range support, `library:open-files` with the native dialog in main, one hidden `HTMLAudioElement`, player store, transport, seek, time, volume, mute, error states. Committed as 85ba290.
- Block B, playlist and metadata: `music-metadata` 13.0.1 in main, `media://art/<uuid>` for embedded artwork (PNG, JPEG, WebP by magic bytes), `playlist:load` and `playlist:save` with atomic, Zod-validated persistence in `userData/playlist.json`, playlist store with shuffle, repeat, reorder and remove.
- Block C, DSP and visualization: native Web Audio graph (source, ten biquads, preamp, master gain, analyser), bypass, presets, spectrum and waveform canvases on `requestAnimationFrame` with a visibility pause. No AudioWorklet (spec C8).
- Final step: fixed the Gate C blockers. ESLint and the static renderer policy now allow `AudioContext`, `AnalyserNode` and `requestAnimationFrame` only in `src/renderer/audio/**`; the ban stays for the rest of the renderer. The player row no longer collapses at 800x600 (grid rows `min-content` instead of `auto`). The Tab-order E2E now includes the preset `select`. The volume and mute E2E now observes the master gain through the spectrum canvas, because Block C moved volume from the element to the graph.

### Kiro features used

- **Spec**: `.kiro/specs/audio-engine/`.
- **Custom agents** (evidence: review and notes files): `qa-engineer` (Gate B and Gate C reviews in `docs/testing/`), `security-reviewer` (`docs/security/audio-engine-review.md`), `audio-engineer` (`docs/audio/dsp-notes.md`), with `desktop-engineer` and `frontend-engineer` named as owners of fixes.
- **Skills**: `audio-processing`, `electron-security`, `testing-strategy`, `typescript-standards`.
- **Workflow**: multi-step run `wf_fd4f557bcef2ac47` (implementation, gates, security review, finalization). Source: Prompt.

### Decisions

- Volume and mute go to the master `GainNode` once the graph exists; before that, to the element. Recorded in `src/renderer/audio/audio-engine.ts`.
- Security review AE-01 to AE-05 are Low or Info. They are recorded as limitations in the PR body, not fixed in this branch.
- EQ settings persistence (spec C4) is not wired: no `settings:*` IPC channel exists yet. EQ resets to Flat on restart.

### Result

Fresh on Windows x64 (Node 24.22.3, pnpm 10.34.9): typecheck, lint, format:check, build exit 0. Vitest 108 files, 1417 passed, 1 expected fail (defect D-B1), 4 skipped (symlink privilege). Coverage statements 99.3, branches 96.13, functions 99.16, lines 99.5, thresholds unchanged. test:e2e 76 passed. All playback checks are automated; no human listening was done. Human gates H.1 to H.4 stay open.

### 17.1 Audio Engine final delivery
- Gate fixes: D-A4 (audio-engineer), D-A6 CSP oracle (qa-engineer), D-B1 tag control-character sanitization (desktop-engineer), AE-07 stray control characters in a source comment (orchestrator).
- Added a real Ogg Vorbis fixture and a real-AudioContext equalizer e2e (qa-engineer). The generator dependency wasm-media-encoders 0.7.0 is dev-only and not shipped (docs/engineering/audio-engine-dependency-review.md).
- Final security review: APPROVED_WITH_LIMITATIONS, no Medium or higher (docs/security/audio-engine-review.md). ADR 0006 reconciled with the implemented CSP and protocol; Spec as-built record in .kiro/specs/audio-engine/as-built.md.
- Orchestration note: step agents cannot commit, push or write .agents/ or *.property.test.ts, so the orchestrator performed those. Human gates H.1 to H.4 remain open; no human listening has occurred.

### 17.2 Native File menu integration (PR #7)
- What: the native File menu now has Open Files (Ctrl/Cmd+O), Open Folder (Ctrl/Cmd+Shift+O), Clear Playlist and Exit (Quit on macOS). Prompted by manual testing, where the menu only had Exit.
- Feature: Audio Engine. Menu clicks go to the renderer on a typed `menu:command` push channel. The renderer reports whether the playlist has tracks on `menu:report-state`, so Clear Playlist is disabled when empty. Open Folder is a new `library:open-folder` handler that scans in main (depth, entry and track limits, symlinks skipped) and issues media tokens, so no paths reach the renderer.
- Changed: shared IPC schemas, main menu, folder scan and handlers, preload API, and tests for each. Existing security settings are unchanged.
- Agents: desktop-engineer (main, preload, shared IPC), qa-engineer (integration test updates), with the orchestrator handling integration, commits and push.

### 17.2 Auto-select first track and restore selection
- Defect from manual acceptance testing: import into an empty playlist left the player on 'No track loaded'. Fixed across persistence (desktop-engineer), stores (frontend-engineer) and tests (qa-engineer). First QA gate returned CHANGES_REQUESTED (D1 to D3); targeted fixes were delegated per owner and the orchestrator reran the full gates.


### 17.3 Pre-merge verification
- Security review of selectedPath persistence: APPROVED_WITH_LIMITATIONS; AE-02 still open (Low). pnpm audit clean. One unidentified intermittent e2e failure recorded as unresolved flaky. Maintainer reported audible playback and working equalization; playlist behavior acceptance pending. No human gate closed by an agent.


### 17.4 AE-02 resolution
- Fixed by restricting persisted playlist restoration to valid local absolute paths (desktop-engineer); focused security review APPROVED_WITH_LIMITATIONS with AE-02 RESOLVED and Info items AE-11 to AE-13. Network-hosted tracks are not restored automatically (outside MVP).


### 17.5 Merge authorization
- The maintainer confirmed audible playback, working equalization and automatic track loading after import, and explicitly authorized merging PR #7. Other human checks (H.1, H.3, per-format listening, remaining playlist behaviors) were not confirmed and are recorded as open in docs/engineering/backlog.md (H-AUD-1). Accepted limitations AE-11, AE-12, AE-13 and the unresolved flaky E2E failure (FLAKE-1) were added to the backlog.


## 18. Skin Engine (branch `feature/skin-engine`)

### What was done
- Built a declarative, versioned skin engine and two original artistic skins, Morgul Revenant and Analog 1984, on top of a permanent embedded Foundation fallback. Switching skins at runtime keeps the same Audio Engine instance, current track, position, volume, EQ and playlist. The selection persists in `userData/skin-preference.json`.
- Docs written in the last step: skin manifest reference (`docs/design/skin-manifest.md`), authoring guide (`docs/design/skin-authoring-guide.md`), as-built architecture (`docs/architecture/skin-engine.md`), backlog section for open findings and deferred items, README skin section.

### Kiro features used
- **Specs:** `.kiro/specs/skin-engine/` (requirements, design, tasks), written before implementation (commit `0d59002`).
- **Steering:** `product.md`, `tech.md`, `structure.md` and `kiroween.md` bounded every decision (skins are data, original assets, no telemetry, strict CSP, typed IPC).
- **Custom agents** (`.kiro/agents/`): necro-architect (contracts, ADRs 0007 to 0010, spec), desktop-engineer (scanner, confined asset serving, preference, frameless window bridge), frontend-engineer (skin runtime, primitives, compact shell), art-director (original SVG assets and asset register), qa-engineer (property, integration and E2E tests, real screenshots, QA report), security-reviewer (`docs/security/skin-engine-review.md` and the re-check).
- **Skills:** the project skills (`electron-security`, `skin-development`, `typescript-standards`, `testing-strategy`) are available to the agents. This entry does not record which agent activated which skill.
- **Workflow:** a multi-step Kiro workflow ran the milestone (this documentation step belongs to `wf_8be3a28a2df65b44`). The orchestrator owned shared contracts, integration and Git.

### What each changed
- Shared contracts and IPC (`ef8432d`, `2934bb5`), main process skin service and window bridge (`8ebdd3d`), spec (`0d59002`), renderer runtime and primitives (`c227b0b`), both skins and the asset register (`9a16be5`), layout, SVG and QA fixes with real screenshots (`09168d1`, `f2a9d04`), contrast enforcement after security finding SK-01 (`c06a190`), security review document (`fa4c863`).

### Review outcome
- Security re-check: PASS WITH ACCEPTED RISKS. SK-01 contrast part closed. Layout and fit part and SK-02 to SK-10 remain open (see `docs/engineering/backlog.md`). SK-01 (layout/fit), SK-02, SK-03, SK-04, SK-06 and SK-07 block enabling third-party skins.
- QA: all automated gates passed in the last QA run (`docs/testing/skin-engine-qa-report.md`). Three Low visual defects in Analog 1984 were open at that time.

### Decisions
- Frameless single window with a trusted title bar (ADR 0009), CSS Modules plus `--na-*` variables, directory-only built-in skins, hand-authored SVG with an allowlist validator (ADR 0010). These resolve open decisions 6, 7, 8, 14 and 16 provisionally. No human decision has been given.

### Limits of this entry
- All checks are automated. The orchestrator authorization covered technical decisions, not acceptance. Human gates H-SKIN-1 to H-SKIN-4 (backlog) are not confirmed, and the earlier gates keep their status. Screenshots: `docs/screenshots/skin-engine/`.
## 19. Skin Engine remediation run (PR #8, branch `feature/skin-engine`)
### What was done
- A remediation workflow (`wf_fd54f50a5747f906`) re-reviewed the core architecture, fixed the Low visual defects, investigated the two unreproduced defects with bounded regression tests, reconciled the docs with the real validation limits, regenerated screenshots from the running app and re-ran all gates.
### Kiro features used
- **Workflows and subagents:** the orchestrator delegated review, QA, art direction, security check and implementation steps, each with a hand-off file under `.agents/tasks/skin-engine/`.
- **Custom agents:** qa-engineer (regression tests, screenshot inspection), art-director (visual differentiation), frontend-engineer and desktop-engineer (fixes), security-reviewer (`docs/security/skin-engine-remediation-check.md`).
- **Steering:** the four steering files bounded the work (no third-party skins, no new dependencies, no human acceptance claims).
### What each changed
- `383e831` tests, `10a0e5e` Analog 1984 tokens, playlist and visualizer CSS and `app://` protocol ordering (D-002, D-003, D-006, D-008), `a9779a2` ADR 0007, R4, R24 and design.md reconciled with enforced validation, `e437b86` nine regenerated screenshots, `e604604` gate results, then the core review and these report updates.
### Results
- Core gate: APPROVED (previously a stale CHANGES_REQUESTED). Security check: PASS with Low and Info test findings. D-003 reproduced and fixed. D-005 was a test race. D-002, D-006, D-008 fixed with visual evidence. All gates passed: 2199 unit and integration tests, 123 e2e tests, audit clean.
### Limits of this entry
- Layout rectangle and fit validation is still not implemented, accepted for built-in skins only. Windows only. The security reviewer ran no tests. Visual findings are agent inspection, not human review. H-SKIN-1 to H-SKIN-4 remain not confirmed, and no human has accepted anything.

## 20. NecroGit run (branch `feature/necrogit`)
### What was done
- Optional GitHub workspace: guarded main-process service, device-flow auth, repository explorer, source and Markdown viewer, Actions monitor, three-skin styling. Architecture: `docs/architecture/necrogit.md`.
### Kiro features used
- **Spec (native):** `.kiro/specs/necrogit/` with requirements, design and tasks.
- **Workflow:** `wf_aa60e74ca502f9c2`. Steps: architecture (necro-architect), contracts-service (github-engineer), main-ipc (desktop-engineer), workspace-ui (frontend-engineer), skin-art (art-director), tests (qa-engineer), security-loop fix (wf-coder), security-review (security-reviewer), delivery-docs (release-engineer, scope-limited).
- **Custom agents and steering:** the agents above ran under their own permission rules, with the four steering files and project skills available.
- **Boundaries respected:** qa-engineer was blocked by its own `fs_write` and commit deny rules and stood down instead of bypassing them. security-reviewer was APPROVED to write only under `docs/security`, so the orchestrator wrote the gate file. The orchestrator performed all commits.
### What each changed
- `9232ba5` spec and ADRs 0011 to 0014, `9e342a6` contracts and service, `2953027` IPC, credentials and preload, `19d208a` workspace UI, `ea11931` skin notes, `07ad185` contrast tokens, `cc02839` and `f65d959` test fixes, `53df4cc` property tests, `dec4d6c` e2e and screenshots, `52da360` auth setup and QA report, `a640586` security review.
### Not demonstrated in this milestone
- **MCP:** neither `.kiro/settings/mcp.json` nor `C:\Users\hberm\.kiro\settings\mcp.json` exists, so no MCP server is configured. No MCP server was used.
- **Kiro Powers, Cloud Sessions:** not used.
- **Hooks:** `.kiro/hooks/` holds `ipc-security-check.json` and `post-task-quality.json`. They were not observed to fire during this milestone.
### Limits of this entry
- All evidence is mocked. No GitHub App is registered, so real sign-in is unvalidated. ADRs 0011 to 0014 are Proposed. No human has accepted anything. Windows only.

## 21. NecroGit nested directory hotfix (branch `hotfix/necrogit-nested-navigation`)

### What was done

During manual testing after PR #10 merged, the maintainer found that expanding a nested directory in Hugo-BerC/necroamp showed "The request failed. Try again." The orchestrator session diagnosed and fixed the bug directly, without a workflow, to keep the change small.

### Root cause

The renderer used the request key `dir:<path>` as the IPC `scope`. A nested path contains `/`, which the shared scope schema (`^[A-Za-z0-9_.:-]{1,64}$`) rejects. Main therefore answered `INVALID_PAYLOAD` before any GitHub request was sent. Top-level directories worked because their keys had no `/`.

Ruled out, with evidence:

- **API status and rate limits:** live calls returned 200 for `src`, `src/main/github` and `.kiro/steering`, with rate limit remaining.
- **Path encoding:** request URLs were built from correctly encoded path segments.
- **Response validation:** the upstream schemas accepted the live responses.
- **Cancellation:** supersede-by-scope was not involved.

### What each changed

- `scopeFor()` reduces a key to the allowed alphabet plus a hash of the full key. The scope schema is unchanged.
- The bridge client reports `INVALID_REQUEST` and `INVALID_RESPONSE` separately from `FAILED`. The rate-limit, network and invalid-upstream messages are clearer.
- Tests:
  - unit tests and a fast-check property test (any key yields a valid scope);
  - a mocked e2e test that expands `src` > `audio` and opens a nested source file;
  - an opt-in live smoke test (`NECROGIT_LIVE=1`, unauthenticated) that lists `src/main` in Hugo-BerC/necroamp and opens a source file.

### Results

- **Before cherry-picking:** the full gates ran on `feature/necrogit` and all passed. test:coverage ran 2574 tests; test:e2e had 125 passed and 6 skipped.
- **On the hotfix branch:** typecheck, lint, format:check, build, targeted unit tests (450 passed), the live smoke test (passed) and the NecroGit e2e spec (5 passed) were re-run.

### Limits of this entry

- **Live smoke test:** run from the developer machine against public data. It is not part of CI.
- **Acceptance:** human acceptance of the fix is pending.


## 2026-11-30: Hooks review and MCP/Powers inventory (PR #12, feature/ci-cd-packaging)

### Hooks
- **Schema check:** both files in `.kiro/hooks/` match the documented v1 schema (`version`, `hooks[].name/trigger/matcher/action`), using Kiro's `PostTaskExec` and `PostFileSave` trigger names. No schema change was needed.
- **Problem found:** every hook was enabled by default (`enabled` was absent). `ipc-security-check` would start a model call on each save under `src/shared/ipc` or `src/preload`. The three `post-task-quality` hooks included the full `vitest run`, with no timeout.
- **Change:** exactly one hook is now enabled, `post-task-quality-typecheck`. Its trigger is `PostTaskExec`, so it fires when a spec task completes. It never fires on file saves and cannot trigger itself. Its action is the command `pnpm run --if-present typecheck` (`tsc -b`), with a 300 s timeout. `post-task-quality-lint`, `post-task-quality-test` and `ipc-security-check` are set to `enabled: false`. Their definitions stay in place for later use.
- **Execution evidence (action only, not the trigger):** I ran the enabled hook's command by hand from the repository root with `pnpm.cmd run --if-present typecheck`. It printed `tsc -b`, exited 0 and took 1 s (started 2026-11-30T17:34:47+01:00, incremental build). That shows the hook's action works in this workspace. Kiro did **not** fire the hook. `PostTaskExec` fires only when a spec task finishes inside a Kiro session, and this session cannot produce that event. Status: **configured, trigger not fired; action verified manually.**

### MCP and Powers
| Item | Status | Detail |
|---|---|---|
| Workspace MCP (`.kiro/settings/mcp.json`) | Not configured | File does not exist. |
| User MCP (`~/.kiro/settings/mcp.json`) | Not configured | File does not exist. |
| `kiro-cli mcp list` | Attempted, succeeded | Lists the `kiro_default`, `kiro_help` and `kiro_planner` agents, each with no MCP servers. |
| Installed Powers | Not installed | `~/.kiro/powers` holds only `registries/`. `kiro-cli powers list` is not a valid subcommand in 3.7.1. |
| Use of MCP or Powers in this task | Not used | Nothing was configured and no part of the task needed one. A GitHub MCP server would only duplicate `gh`, which is already authenticated. |

## 2026-11-30: CI/CD and packaging milestone (PR #12, feature/ci-cd-packaging)

### What was done
- **Workflows:** a CI workflow on Windows, macOS and Linux, a non-publishing release workflow (`prepare`, `build` matrix, `validate`) and a read-only `kiro-review.yml`. Details: `docs/release/release-process.md`.
- **Packaging:** electron-builder 26.18.0, inline `build` block. NSIS and portable (win x64), DMG (arm64, x64), AppImage and DEB (linux x64). Skins as `extraResources`. Fuses and ASAR integrity on.
- **Packaged smoke suite:** `tests/e2e-packaged/` drives the real executable over CDP. 11 passed, 0 failed on Windows x64 (`docs/testing/packaged-smoke-report.md`).
- **Governance:** spec `.kiro/specs/ci-cd-packaging`, ADR 0015 (packaging), ADR 0016 (release and updates), backlog section "CI/CD and packaging". All ADRs are Proposed.

### Kiro features used
| Feature | Use |
|---|---|
| Custom agents | release-engineer, qa-engineer, necro-architect and security-reviewer split the work by write scope. |
| Steering | `tech.md` CI/CD rules and kiroween rules 10, 11, 13 constrained the workflows (SHA pins, no publish, no merge). |
| Specs | `ci-cd-packaging` (requirements, design, tasks). |
| Skills | `cross-platform-packaging`. |
| Kiro CLI headless | `scripts/kiro-review.mjs packaging` ran locally: exit 0, the read-only trust list held (3 shell attempts denied). Findings were advisory and checked against the real asar (`docs/kiroween/kiro-cli.md`). The GitHub workflow run is pending (needs `KIRO_API_KEY`). |
| Hooks, MCP, Powers | See the hooks entry above. No MCP server or Power was used. |

### CI evidence
- Remediation: failed run 46420178725 (head a416ff2), green run 46440402895 (head e6c5990). Fixes: corepack shims put pnpm on Node 22 on Windows; macOS tmpdir realpath; macOS symlink gate; Linux microphone test; lint globals for `scripts/*.mjs`; macOS native View > Skin menu in e2e; rate-limit test teardown.
- Release rehearsal through a `pull_request` trigger (dispatch returned HTTP 404 because the workflow was not on the default branch): run 46457758609 green on head 268e079, 6 jobs, `published=false`. CI run 46457758578 green on the same head. Earlier failures (linux artifact naming, duplicate mac DMGs, checksum-line format, one transient Electron download error) were fixed in 57905bf, 048354c, 268e079.
- Rehearsal artifacts: local SHA-256 of all 6 installers matched `SHA256SUMS.txt`. Windows exes are `NotSigned` (observed). macOS ad-hoc and Linux unsigned come from config and workflow metadata, not from a host check.

### Limits of this entry
- **Not done:** merge, tag, GitHub Release, signing, notarization, auto-update. None is authorized.
- **Not verified:** macOS and Linux packaged launch (macOS packaged smoke jobs failed on a layout assumption, PK-4), installer install and uninstall, AppImage sandbox, audibility, native menu of the packaged build.
- **Acceptance:** human acceptance of audio, skins, NecroGit and the packaged builds is pending. ADRs 0007 to 0016 are Proposed with no human confirmation.

## 2026-12-01: RC closure Kiro capability evidence (PR #12, feature/ci-cd-packaging)

Scope: only capabilities without earlier execution evidence. Earlier entries are not repeated. Everything here is off the release critical path, and a blocked item does not fail the release.

| Capability | Status | Evidence | Limit |
|---|---|---|---|
| Custom agents | succeeded (earlier) | Sections 4, 10 and the CI/CD milestone entry. `.kiro/agents/` used by release-engineer, qa-engineer, necro-architect, security-reviewer. | Not repeated. |
| Agent skills | succeeded (earlier) | Section 11 activation smoke tests; `cross-platform-packaging` used in PR #12. | Not repeated. |
| Steering | succeeded (earlier) | `.kiro/steering/` constrained the PR #12 workflows (SHA pins, no publish, no merge). | Not repeated. |
| Specs | succeeded (earlier) | `.kiro/specs/ci-cd-packaging`. | Not repeated. |
| Workflows | succeeded (earlier) | Three workflows recorded in sections 11, 12 and this release run. | Not repeated. |
| Property-based testing | succeeded (earlier) | `*.property.test.ts` files run by `pnpm test` (fast-check). | Not repeated. |
| Kiro CLI headless | succeeded (earlier) | `node scripts/kiro-review.mjs packaging`: exit 0 (2026-11-30). | The GitHub `kiro-review.yml` run has not happened (needs `KIRO_API_KEY`, a human step). |
| MCP | **succeeded** | `.kiro/settings/mcp.json` adds one server, `repo-files` (`@modelcontextprotocol/server-filesystem@2.4.1`, pinned, official `modelcontextprotocol/servers` repository, npm license field "SEE LICENSE IN LICENSE", not read here), allowed directory `docs/release` only, no env vars or tokens. `kiro-cli mcp list` showed `repo-files npx`; `kiro-cli mcp status --name repo-files` exit 0. Then `kiro-cli chat --v3 --no-interactive --require-mcp-startup --trust-workspace --trust-tools=@repo-files/list_directory,@repo-files/read_text_file,@repo-files/read_file "<read-only prompt>"`: exit 0. The agent called `@repo-files/list_directory` and `@repo-files/read_text_file`, listed 16 files in `docs/release` and quoted claims in `known-limitations.md` that cite run 46457758609. | Task was a small read-only review. The server also exposes write tools; they were not in `--trust-tools`, so a write would have been denied in non-interactive mode. The server was fetched by `npx` on first use; npm publisher was not verified beyond the registry maintainer list (Model Context Protocol maintainers). A GitHub MCP server was not used: it needs a token and would duplicate `gh`. |
| Powers | **blocked** (not installed) | `kiro-cli powers install <name or path>` exists in 3.7.1; `~/.kiro/powers/registries` is empty. The Kiro docs (https://kiro.dev/docs/powers/, fetched 2026-12-01) list curated Powers for Datadog, Dynatrace, Figma, Neon, Netlify, Postman, Supabase, Stripe, Strands SDK and AWS Aurora. None fits this repository, and each needs a third-party account or credentials. | No unvetted community Power was installed. No Power was used. |
| Cloud sessions | **blocked** | `kiro-cli chat --v3 --no-interactive --cloud --repo Hugo-BerC/necroamp "<read-only review prompt>"`: exit 1 after about 5 s, no session created. Exact error: `Attaching a repository (--repo) requires a connected source provider. Connect one at https://app.kiro.dev/settings/general, then re-run.` `kiro-cli whoami`: logged in with Builder ID. | Needs a human to connect a source provider in the Kiro web settings. A cloud session without `--repo` would start with an empty sandbox and prove nothing about this repository, so it was not run. No workaround was attempted. |
| Hooks | configured-only | `.kiro/hooks/` (one enabled hook, `post-task-quality-typecheck`); its command was run by hand on 2026-11-30 (exit 0). | Kiro did not fire the trigger from this session, so IDE trigger execution is unobserved. No new hook was added: no automation with a real use that avoids model calls on save was identified. |

### Changes
- Added `.kiro/settings/mcp.json` (no secrets, no environment variables).
- `docs/kiroween/kiro-cli.md` records the pinned installer result and the cloud-session block.

### Limits of this entry
- No human acceptance is claimed. Cloud sessions and Powers remain open items for the maintainer.

## 2026-12-01: RC closure final validation (PR #12, feature/ci-cd-packaging)
Scope: FEAT-005. Fix the independent security review, run all gates, obtain green remote runs, verify artifacts and write the report. Details and run ids: `docs/release/final-report.md`.
| Kiro feature | Use in this step | Result |
|---|---|---|
| Custom agent (security-reviewer, read-only) | Reviewed the RC diff independently of the implementers and wrote `security-review.md` | Conditional pass, one Medium (SEC-RC-01: Chromium accepts `-name` and `/name`), ten Low or Info |
| Workflow | Orchestrated FEAT-001 to FEAT-005 in order, with the review step before the fixes | Completed |
| Agent skills, steering | `electron-security`, `testing-strategy` and `cross-platform-packaging` guidance, and the kiroween rules (no merge, tag, release, secrets) | Followed; nothing published |
| Property-based testing | `switch-policy.property.test.ts` now covers the `--`, `-` and `/` prefixes | Passing |
What the review changed: the switch guard now normalizes three prefixes and blocks 13 more switches, a second tamper test flips a file content byte, `packageManager` carries the pnpm sha512, tag builds skip the pnpm cache.
What validation found that the review could not: a critical cross-spawn advisory published on the day of the run made `pnpm audit` exit 1 and would have failed the CI "Dependency audit" job. A pnpm override to 7.1.2 fixed it (`7630ae0`). The earlier commit message `d4b2479` wrongly says audit exited 0; the correction is in the `7630ae0` message.
Results: CI run 46601175265 and Release build run 46601174965 succeeded on `7630ae0` with no rerun. The downloaded bundle matched `SHA256SUMS.txt` and `release-metadata.json` for every file.
Limits: no second independent review of the SEC-RC-01 fix, no hand test of any installer, no human acceptance. MCP, Powers, cloud sessions and hooks status are in the previous entry and did not change.

## 2026-12-01: GitHub App production integration (PR #12, feature/ci-cd-packaging)
Scope: set the built-in client ID of the NecroAmp GitHub App, validate the real Device Authorization Flow, review it independently, run gates and update the documents. Details: `docs/testing/github-app-device-flow-validation.md`, `docs/security/github-app-auth-review.md`, `docs/release/final-report.md`.
| Kiro feature | Use in this step | Result |
|---|---|---|
| Workflow | Sequenced coder, QA, security review and documentation steps | Completed up to the CI observation |
| Custom agent (security-reviewer, read-only) | Reviewed the auth code and the validation report | APPROVED with GA-01 to GA-03 Low and GA-04 Info |
| Steering and skills | `electron-security`, `github-integration` guidance and the kiroween rules (no secret, no merge, no tag) | Followed |
What was real: a human entered the user code and authorized the app twice (dev build, packaged test-harness build). Automation then checked browsing, Actions, encrypted storage, restart and logout, and found no credential in the renderer or logs.
What was not observed: private repositories, revocation on GitHub, token expiry and refresh, sign-in on the normal packaged build, macOS and Linux. No success was fabricated for these.
Gate findings fixed: Prettier failure on the manual driver. Local `pnpm package` EBUSY and a stale `NECROAMP_PACKAGED_EXE` were environment issues, not code defects.
Limits: no human acceptance of any ADR or of NGB-2, NGB-3, T8.6. Auth source changed in `ca2ba3d`.
CI follow-up: the Release build failed on macOS three times after the client ID was set (harness did not exit after Browser.close, inferred Keychain prompt). Fixed in the test launch with `--use-mock-keychain` (`125ec4c`). CI run 46619670727 and Release build run 46619670594 succeeded on `125ec4c`; the downloaded bundle matched `SHA256SUMS.txt` for all 15 files.

## 2026-12-02: Skins v2 milestone (branch feat/skins-v2)
Scope: Morgul Revenant 2.0, Biomechanical Nightmare and Necrotic Laboratory from three reference images. Three parallel workflow coder steps each authored one skin as manifest plus SVG assets, then one integration step registered them in tests, installer verification and the asset register, ran the gates and captured screenshots. Skins are pure data and needed no engine change. Details: `docs/design/skin-manifest.md`, `docs/assets.md`.


## 2026-12-03: Raster skin engine milestone (branch feat/skin-raster-engine)
Scope: the engine accepts externally produced raster artwork. Changes: asset caps raised to 24 MiB total and 3 MiB per raster, with a 64 Mpx decoded-pixel budget; frame `repeat` and `outset` and width up to 96 px; responsive, click-through decor sizing; slider `trackFrame`, `fillAsset` and thumb options; button `playingFace`, `faceFit`, `border`, `iconOffset` and `free` shape. All fields are optional, so the five existing skins are unchanged. Artwork was deliberately not generated and no placeholder SVG was added: the artwork contract (`docs/design/biomechanical-artwork-contract.md` and `.json`) tells the external producer what to deliver. Lean strategy: engine work split into parts with targeted tests, one comprehensive validation later. Validation (iteration 1, two runs): typecheck, lint, format check, 2672 unit and property tests and build pass. In e2e, 139 tests pass and 1 fails. The Necrotic Laboratory resize test also failed on origin/main. Its root cause: the local test window rendered no frames, so the layout variant was stale. `setWindowSize` now forces a frame. That exposed a remaining Necrotic base-layout overlap (playlist shuffle/repeat x Seek at 900x600 and 800x600), which was then fixed in the Necrotic base layout variant (transport spans two columns). The e2e skin-engine suite then passed (44 tests). Raster viewport switching tests (880x640, 1180x760, 1600x1000) take about 7 s each for five skins, including checks. Details: `.agents/tasks/raster-engine/validation.md`.

## Biomechanical Nightmare 2.0 redesign

Workflow with art-director, UI and frontend roles: audit, proposal, user approval gate, then implementation on branch feat/biomech-redesign. Skull and eye motifs removed, transport rebuilt as 44 px and 64 px machined keys with new SVG icons, assets regenerated by code, two structure slots left for external production (docs/design/biomech-redesign-external-assets.md). No engine change was needed.
## 2026-12-03: Final visual polish (branch feature/final-visual-polish)
Scope: Morgul Revenant visualizer sizing and fortress details, focused Biomechanical Nightmare fixes, Necrotic Laboratory rebuilt as a reanimation-lab console. A Kiro workflow ran coder steps per skin plus an integration and PR step; custom agent roles (art director, frontend) were used for the artistic direction. Review was screenshot-driven: each skin was captured with Playwright at 880x640, 1180x760 and 1600x1000 (before and after, in docs/design/final-visual-polish/), the PNGs were viewed after every significant change, and layout defects found that way (row heights at 880x640, instrument overlaps, EQ label crowding) were fixed. No engine, audio, auth, security or release code was changed.

## 2026-12-03: Necrotic Laboratory redesign (branch feat/necrotic-lab-redesign-artwork)
Owner feedback: the skin still looked cheap and wanted a necrophage, post-apocalyptic bunker-lab mood with blood. Art source decision: SVG and procedural art only, no AI raster. Textures, frames, backgrounds, blood-fluid sight tubes, valve-wheel equalizer thumbs and one continuous 1600x112 bench scene (tanks, gauge cluster, switch gang, glassware, lamp pool) were rewritten as declarative skin data; the manifest only changed palette tokens and the equalizer fill. Render, view, correct: Playwright captures at 880x640, 1180x760 and 1600x1000 were viewed after each pass (rust blotches and fluid backdrop were too saturated and were toned down). Before and after: docs/design/necrotic-artwork/. No engine, audio, auth, security, release, artwork or other-skin changes.

Review pass (same branch): reviewer found cloud-noise textures, illegible blood, a sparse bench and a warm steampunk mood. Textures were redrawn with crisp seams, bolts, scratches and rust runs, the visualizer and artwork backdrops were cleaned, and the bench became a dense bunker lab (tanks linked by a pipe manifold, gauges, switch gangs, hazard plates, hanging cables, cracked glass, localized lamp pools, blood drips and puddles). A blood-splatter decor was added on the volume panel. Screenshots were viewed after each pass at the three sizes. Artwork, metadata and other skins untouched.

## 2026-12-03: Final product readiness (branch feat/final-product-readiness)
Scope: PR reconciliation, bundled demo music, public-only NecroGit, release preparation for `1.0.0-beta.2`, README, screenshots and this evidence. A Kiro workflow ran one coder step per feature (FEAT-001 NecroGit, FEAT-002 demo music, FEAT-003 release preparation, FEAT-004 screenshots, README and Kiro evidence). Agent roles named by the plan: github-engineer and frontend-engineer (NecroGit), desktop-engineer, frontend-engineer, release-engineer and qa-engineer (demo music and release), qa-engineer (capture specs and screenshots), necro-architect (README, evidence and journal). The roles shaped each step's scope and write boundaries; the journal does not claim a separate agent session log for each.

Decisions recorded:
- **My Repositories removal.** NecroGit is public-only (ADR 0019). The My Repositories endpoint, IPC channel, UI and store slice were deleted rather than hidden, and main treats a private repository as not found even when signed in. Owner decision 4 in the plan asks the owner to say so if hiding was preferred.
- **Demo bundling.** The 12 CC0 tracks are not committed. A pinned fetch reads the URLs and SHA-256 values in `docs/demo-music/provenance.json`, stages the files into `build-demo/demo-music`, and electron-builder copies them to `resources/demo-music`. CI restores a cache and re-verifies it. Installer size grows by about 194 MiB on Windows.
- **No change to skins, audio, authentication code paths or security settings in FEAT-004.**

FEAT-004 results (Windows x64, local): five README screenshots and three NecroGit screenshots were captured from the running development build with the seeded demo playlist and real playback, then each PNG was viewed. NecroGit shots used the live public repository `Hugo-BerC/necroamp` anonymously; they show "Sign-in is not set up in this build" because the build had no Client ID. A signed-in state was not captured. `tests/docs/readme-links.test.ts` checks every relative link and image in `README.md`. Full validation numbers are in `docs/release/final-readiness-validation.md`. One existing e2e assertion (`playback.spec.ts`, exact bridge keys) needed `loadDemo` added after FEAT-002 and the packaged harness build had to be rebuilt because `dist-harness` still held beta.1; neither was a product defect.

Not done or not verified: GitHub Actions runs of the changed workflows, installers run by hand, macOS and Linux builds, sign-in by a non-owner account on a packaged build, and hook runs inside Kiro (see `kiro-harness-evidence.md`). No push, tag, merge or publication.
