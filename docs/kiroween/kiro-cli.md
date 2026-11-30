# Kiro CLI headless review

Source: https://kiro.dev/docs/cli/headless/ (fetched during this milestone, Kiro CLI 3.5.0 installed locally).

## What exists

- `scripts/kiro-review.mjs [release|security|packaging]` runs `kiro-cli chat --v3 --no-interactive` with only `read_file,grep_search` trusted, a wall-clock limit (`KIRO_REVIEW_TIMEOUT_MS`, default 10 minutes) and writes JSON Lines output to `.agents/kiro-review/`. It cannot write files or run shell commands.
- `.github/workflows/kiro-review.yml` is `workflow_dispatch` only, read-only `contents` permission, restricted to `main` and bound to the `kiro-review` GitHub Environment (required reviewers; `KIRO_API_KEY` is an environment secret, never a repository secret). The CLI installer is downloaded unpinned from `cli.kiro.dev`, which is why the secret is limited to that environment. It never triggers on pull requests, so `KIRO_API_KEY` is not reachable from untrusted PR content. Ordinary CI does not depend on it.

## Authentication (human setup)

Local: `kiro-cli login` (Builder ID or Identity Center; `--use-device-flow` for headless hosts). A stored login takes precedence over `KIRO_API_KEY`.
CI: generate an API key in the Kiro portal (docs: "Generate an API key") and store it as the repository secret `KIRO_API_KEY`. Never commit it.

## Execution evidence

| Item | Status |
|---|---|
| Script and workflow written | Done (configuration only) |
| `kiro-cli whoami` before login | "Not logged in" (exit 1) |
| `kiro-cli whoami` after human login | "Logged in with Builder ID" |
| Earlier attempt by release-engineer step (`--trust-tools=fs_read`, no script) | Exit 1, no findings. Not counted as success. |
| `node scripts/kiro-review.mjs packaging` (2026-11-30, local Windows) | **Succeeded:** exit 0, final stream record `runFinished` status `success`. Output ~300 KB JSONL in `.agents/kiro-review/` (not committed). |
| Workflow run on GitHub | **Not executed.** Needs `KIRO_API_KEY` secret. |

Observed behavior of the successful run: the agent tried shell commands three times and each was denied (`[denied] tool permission approval is not supported in non-interactive mode`), which confirms the read-only trust list holds. Without shell it could not open the built `app.asar`, so it reviewed `package.json`, `electron.vite.config.ts` and the file listing only.

Findings it reported (advisory, triaged by the orchestrator):
1. `wasm-media-encoders` is excluded only implicitly (the `files` allow-list re-includes only `zod`); verify against the real asar.
2. `tests/`, `docs/`, `.agents/`, `.kiro/` and `__fixtures__` are excluded by omission; explicit negative patterns would pin the intent.
3. The `zod` re-include pattern was flagged for review.

These were fed into the packaging validation report; the packaged asar inspection is the authoritative check.
