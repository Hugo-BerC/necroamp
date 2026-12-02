# Pre-release hardening: security review

- Date: 2026-12-02
- Baseline: 723e474
- HEAD: 8baf6f35ed4683997b8ad2059c3e24081207cfba

The review below is persisted verbatim from the independent reviewer.

---

**Verdict: PASS WITH FINDINGS.** I found no BLOCKING issue and no HIGH issue. The two MEDIUM items are an untested tag-build path and an unhashed `evidence/` folder in the demo pack.

**How I checked.** I have no shell, so I could not run `git diff 723e474...HEAD`, scan git history, or run `pnpm audit`. I read the files in the worktree directly and used grep over its tracked paths. Every conclusion below is VERIFIED from file contents unless it is marked DOCUMENTED (stated in the validation report or docs, not re-run) or ASSUMED.

## Workstream A: Client ID as a build-time secret

| ID | Sev | Location | Evidence | Fix / owner |
|---|---|---|---|---|
| A-1 | INFO (VERIFIED) | tracked tree | I grepped `Iv1.`, `Iv23li` and `Ov23` over `src`, `docs`, `tests`, `scripts`, `.github`, `.kiro`, `SECURITY.md` and the root configs. Every hit is fictitious: `Iv23liExampleOnly0000`, `Iv23liBuiltIn`, `Iv1.abcdef123`. No real ID is in the tracked tree. | None. |
| A-2 | INFO (VERIFIED) | `src/main/github/config.ts`, `client-id-build.ts`, `electron.vite.config.ts` | `BUILT_IN_CLIENT_ID` is the `define` constant, or `''` when absent. `electron.vite.config.ts` passes the constant to the main build only, and `clientIdEnv` still ignores the environment in packaged builds (NG-03). With no ID, `AuthService` starts as `{status:'unavailable', reason:'NOT_CONFIGURED'}`, and `start()` returns `NOT_CONFIGURED`. The renderer text is "not set up in this build". Error messages name the variable and the rule, never the value. | None. |
| A-3 | INFO (VERIFIED) | `release.yml` lines 173-174 and 188-189 | `NECROAMP_RELEASE_BUILD` is `true` only when `github.event_name == 'push'`, and the secret is passed only on push. The only push trigger is `tags: ['v*']`. An empty or missing secret with the flag on throws in `resolveBuildClientId`, so a tag build fails closed. | None. |
| A-4 | INFO (VERIFIED) | `release.yml` | There is no `pull_request_target`, no `set -x`, and no `add-mask`. The secret appears only in those two `env:` blocks. The reproducibility and validate jobs get no secret, and no step echoes it. Top-level `permissions` is `contents: read`, and no job overrides it. All third-party `uses:` lines are pinned by 40-character SHA. The tag-build `cache:` is empty, which addresses SEC-RC-07. | None. |
| A-5 | MEDIUM | `release.yml`, `docs/release/release-checklist.md` section 1 | The tag path that embeds the ID has never run. The run in `validation-final.md` (46929787221, DOCUMENTED) was `workflow_dispatch`, so the ID was empty and the guard off. No step or test checks that a tag-built installer contains a valid ID. The checklist leaves this to a human ("confirm ... offers sign-in"). A tag build that never passed the secret would otherwise show as green. | Add a tag-only assertion that the packaged `app.asar` main bundle holds a string matching `CLIENT_ID_PATTERN`. Print only pass or fail, never the value. Also have `write-release-metadata.mjs` record `clientIdEmbedded: true/false`, and have `verify-release-bundle.mjs` require `true` on tags. Owner: release-engineer. |
| A-6 | LOW | `release.yml` lines 9-10 and 336-370 | `workflow_dispatch` and `pull_request` produce a `release-bundle-<version>` artifact with an empty ID and 30-day retention. Its name matches a real release bundle. The release docs say to publish from a tag, but the artifact itself is not marked as a rehearsal. | Name rehearsal artifacts differently (for example `rehearsal-bundle-*`), or record the event and flag in `release-metadata.json`. Owner: release-engineer. |
| A-7 | LOW | `release-checklist.md:17` | It says to "fix the secret and re-tag". Moving or reusing a published tag undermines tag immutability and the main-ancestry check. | Say to use a new tag, for example `-beta.N+1`, or to delete and recreate it only before any publication. Owner: release-engineer. |
| A-8 | LOW | repository settings (ASSUMED) | Any user with write access can push a `v*` tag from a branch and run a modified workflow with the secret. The ID is public, so the impact is nil today. If the secret list ever grows, a protected environment is needed. | Move the secret to a `release` Environment with a tag-pattern rule if signing secrets are added later. Owner: release-engineer and maintainer. |
| A-9 | INFO (DOCUMENTED) | `docs/adr/0018-...md` | ADR 0018 states that the real ID is still in git history and that history was not rewritten. I could not scan history. The ID is a public identifier, no client secret exists, and the docs do not reproduce it. | None. The history scan ("A0") was not done by me. |
| A-10 | INFO | artifacts | A tag installer contains the ID in `out/main`. That is by design, and the checklist, ADR 0018 and `config.ts` all say the ID is public. The harness build also embeds it but is never uploaded. The workflow collects only `dist/*.exe\|dmg\|AppImage\|deb`. The smoke-failure upload covers `test-results-packaged/`. The secret never reaches the test steps, so it is not in Playwright launch environments. GitHub masks the secret in logs if it appears there. | None. |

## Workstream E: tar

| ID | Sev | Location | Evidence | Fix / owner |
|---|---|---|---|---|
| E-1 | INFO (VERIFIED) | `pnpm-workspace.yaml:20`, `pnpm-lock.yaml` | The override `'tar@<8.0.0': 8.0.5` is applied. The lockfile resolves `tar@8.0.5`, and both `app-builder-lib` entries point to it. The override is documented in `docs/security/dependency-audit-tar-advisories.md`. | None. |
| E-2 | INFO (VERIFIED) | `ci.yml` audit job, `package.json`, `.npmrc`, `pnpm-workspace.yaml` | CI runs `pnpm audit --audit-level high` with no `ignoreCves`, `ignoreGhsas` or `--ignore`. Nothing suppresses the audit. | None. |
| E-3 | MEDIUM-LOW | `pnpm-workspace.yaml:20` | The override forces a major-version jump (7 to 8) in code that `app-builder-lib` only tested against `^7.5.7`. The tar doc admits that tar 8.0.5 is new and `app-builder-lib` has not been released against it. The `create` and `extract` paths pass in the doc's own check. The release run on four platforms passed (DOCUMENTED). Installer verification covers `.deb` and AppImage, so a broken `tar` would likely have shown up. | Keep it. The remaining risk is residual, and the doc states it with an exit condition. Re-check on every electron-builder bump. Owner: desktop-engineer. |
| E-4 | LOW | `dependency-audit-tar-advisories.md` | The claim "audit reports no known vulnerabilities" is DOCUMENTED, not verified by me. The doc also says "17 advisories", while the workspace comment says "5 more" for a total of 6 named. This is cosmetic. | Reconcile the counts. Owner: security docs, release-engineer. |

## Workstream F: steering file

| ID | Sev | Location | Evidence | Fix / owner |
|---|---|---|---|---|
| F-1 | INFO (VERIFIED) | `.kiro/steering/terminal-lifecycle.md` | The file has `inclusion: auto` front matter, runs to 25 lines, and contains no secrets, no remote includes, and no instruction that weakens a security rule. "Never kill a process you did not start" and the PID-based cleanup rule are safe. | None. |
| F-2 | LOW | `terminal-lifecycle.md`, "Boundaries" | The rule does not conflict with `tech.md`, but nothing in it prevents an agent from leaving an Electron process running after a failed launch. The rule says to close processes on failure paths, which covers this. | None. |

## Demo pack supply chain (`scripts/demo-pack/build-pack.mjs`)

| ID | Sev | Location | Evidence | Fix / owner |
|---|---|---|---|---|
| D-1 | MEDIUM | `build-pack.mjs`, the `cpSync(... 'evidence' ...)` call and the `files` list | The `evidence/` directory is copied recursively into the pack without a type allowlist. `SHA256SUMS` is built from `necroamp-demo.m3u`, `README.md`, `LICENSES.md`, `provenance.json` and the tracks only. `evidence/` is not hashed. The README tells users to verify with `sha256sum -c SHA256SUMS` and to see `evidence/`. Unhashed content in the zip could be swapped without breaking verification, and nothing prevents a non-media or executable file from getting in. | Hash every file in `evidence/`. Add an allowlist (`.png`, `.jpg`, `.txt`, `.json`, `.html` only if inert) and fail on any other extension, with a size cap. Owner: release-engineer. |
| D-2 | LOW | `build-pack.mjs` | No executables check on tracks. The tracks' extensions come from `provenance.json` (`distributedFileName`). Hash-checking of originals against `originalSha256` is good. The pack still lacks a check that every file in `pack/` has one of `.mp3 .flac .wav .ogg` (tracks) or an approved text type. | Add a post-build walk that fails on any extension outside the allowlist, any file mode with the execute bit, and any symlink. Owner: release-engineer. |
| D-3 | LOW | `build-pack.mjs` | `provenance.json` fields (`distributedFileName`, `originalFile`) go into `join()` without a traversal or separator check. The file is committed and trusted, but the script would write outside `pack/` if a bad name were committed. | Reject names containing `/`, `\`, `..`, or an absolute path. Owner: release-engineer. |
| D-4 | LOW | `build-pack.mjs` | The zip is made by `tar -a -cf` (bsdtar on Windows). GNU tar on Linux does not support `-a` for zip, so the script is not portable. The `.sha256` for the zip sits next to it, from the same origin, with no signature. This matches the project's level for installers, which are unsigned (RR-5). | Document that the script is Windows-only, or use a zip library. State that the checksum is integrity only, not authenticity. Owner: release-engineer. |
| D-5 | LOW | `build-pack.mjs`, LICENSES table | Strings from `provenance.json` (title, artist, URLs) go into Markdown tables unescaped. A `|` or newline in a title would break the table, not run code. | Escape `|` and newlines. Owner: release-engineer. |
| D-6 | INFO | `.gitignore` | `dist-demo/` is ignored, so downloaded audio is never committed. Only the small text files are committed under `docs/demo-music`. `execFileSync` is called without a shell, so there is no shell injection through ffprobe or tar arguments. The pack is a separate download and is not in any installer. | None. |
| D-7 | INFO | licence provenance | The pack's CC0 labels come from the uploaders on OpenGameArt, which does not verify authorship. The README says so and `known-limitations.md` says the licences have had no independent review. | Keep the disclosure. Not a security issue. |

## Not reviewed

- Git history, for the real ID and for secrets. Only the tracked worktree was searched.
- `.github/workflows/kiro-review.yml` beyond its `permissions` block and its use of `secrets.KIRO_API_KEY`.
- The whole 36-file diff. I could not run `git diff`, so I read the files named in the scope and did not confirm that nothing else changed.
- `skins/` and `art-src/`. I rely on the validation report (DOCUMENTED) that they have no diff.
- The `pnpm audit` result, the CI run results and the e2e results, which I could not re-run.

No source modified.
