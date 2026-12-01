# Kiro CLI headless review

Source: https://kiro.dev/docs/cli/headless/ (fetched during this milestone, Kiro CLI 3.5.0 installed locally).

## What exists

- `scripts/kiro-review.mjs [release|security|packaging]` runs `kiro-cli chat --v3 --no-interactive` with only `read_file,grep_search` trusted, a wall-clock limit (`KIRO_REVIEW_TIMEOUT_MS`, default 10 minutes) and writes JSON Lines output to `.agents/kiro-review/`. It cannot write files or run shell commands.
- `.github/workflows/kiro-review.yml` is `workflow_dispatch` only, read-only `contents` permission, restricted to `main` and bound to the `kiro-review` GitHub Environment (required reviewers; `KIRO_API_KEY` is an environment secret, never a repository secret). The CLI installer script is downloaded to a file, checked against a committed SHA-256 and run with a pinned `--version` (ADR 0017). The secret stays limited to that environment because the installer comes from a third-party origin. It never triggers on pull requests, so `KIRO_API_KEY` is not reachable from untrusted PR content. Ordinary CI does not depend on it.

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

## Pinned installation and update procedure

`kiro-review.yml` pins `KIRO_CLI_VERSION` (3.7.1, the version `kiro-cli --version` reported locally on 2026-11-30) and `KIRO_INSTALL_SHA256` (SHA-256 of `https://cli.kiro.dev/install`, computed on 2026-11-30: `a8bce4c6b740deb61009e3ad10995ec3027a51e6345025f1a2e5048ffdbf4b84`). Version 3.7.1 is listed with `x86_64-linux` packages in `https://prod.download.cli.kiro.dev/stable/index.json`. The journal also records 3.5.0 from an earlier date, which is why the local value was read again.

To update:

1. Pick a version from `https://prod.download.cli.kiro.dev/stable/index.json` and confirm it has an `x86_64-linux` package.
2. Download `https://cli.kiro.dev/install`, read it, and compute `sha256sum`.
3. Change both values in the workflow in one reviewed commit and record the date.

Honest limit: the script verifies the package SHA-256 from a manifest served from the same origin. No publisher signature is documented. The pin gives integrity in transit and detects silent script changes. It does not prove the publisher's identity. The workflow was not run on GitHub (no `KIRO_API_KEY` secret exists).

## RC closure results (2026-12-01)

- **Cloud session:** blocked. `kiro-cli chat --v3 --no-interactive --cloud --repo Hugo-BerC/necroamp "<read-only prompt>"` exited 1 with `Attaching a repository (--repo) requires a connected source provider. Connect one at https://app.kiro.dev/settings/general, then re-run.` A human must connect a source provider. No session id exists.
- **Local MCP headless run:** succeeded with the pinned `@modelcontextprotocol/server-filesystem@2.4.1` configured in `.kiro/settings/mcp.json`, `--require-mcp-startup` and read-only `--trust-tools`. Details are in `kiro-journal.md`.
- **Pinned installer:** the pin in `kiro-review.yml` (3.7.1 and the install script SHA-256 above) was not re-run on GitHub. The workflow still needs the `kiro-review` environment and `KIRO_API_KEY`, which are human setup. This step did not change the workflow.
