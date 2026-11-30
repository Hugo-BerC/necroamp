# Kiro CLI headless review

Source: https://kiro.dev/docs/cli/headless/ (fetched during this milestone, Kiro CLI 3.5.0 installed locally).

## What exists

- `scripts/kiro-review.mjs [release|security|packaging]` runs `kiro-cli chat --v3 --no-interactive` with only `read_file,grep_search` trusted, a wall-clock limit (`KIRO_REVIEW_TIMEOUT_MS`, default 10 minutes) and writes JSON Lines output to `.agents/kiro-review/`. It cannot write files or run shell commands.
- `.github/workflows/kiro-review.yml` is `workflow_dispatch` only, read-only `contents` permission, restricted to `main` and `feature/ci-cd-packaging`. It never triggers on pull requests, so `KIRO_API_KEY` is not reachable from untrusted PR content. Ordinary CI does not depend on it.

## Authentication (human setup)

Local: `kiro-cli login` (Builder ID or Identity Center; `--use-device-flow` for headless hosts). A stored login takes precedence over `KIRO_API_KEY`.
CI: generate an API key in the Kiro portal (docs: "Generate an API key") and store it as the repository secret `KIRO_API_KEY`. Never commit it.

## Execution evidence

| Item | Status |
|---|---|
| Script and workflow written | Done (configuration only) |
| `kiro-cli whoami` on the development host | "Not logged in" (exit 1) |
| Authenticated review run | **Not executed.** Blocked on human login or API key. |
| Workflow run on GitHub | **Not executed.** Needs `KIRO_API_KEY` secret. |

No credit was consumed. Run `node scripts/kiro-review.mjs security` after `kiro-cli login` to produce the first real evidence, then record it here.
