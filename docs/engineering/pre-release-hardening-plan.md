# Pre-release hardening: discovery and plan

Author: necro-architect. Branch `feature/pre-release-hardening`. Baseline: `723e474` (local `main`, `origin/main` and `origin/feature/pre-release-hardening` all at this commit; PR #17 merged).

## Adaptation to current main

This plan was written against `18bbf41` before PR #17 merged. `main` at `723e474` is the source of truth; where this file and `main` disagree, `main` wins. Planning is not reopened.

| Item | Status on `723e474` |
|---|---|
| Plan location | Completed. The file now lives at `docs/engineering/pre-release-hardening-plan.md` (moved from `docs/architecture/`, committed). |
| Modified `skins/morgul-revenant/skin.json` and the five-skin / raster skin work | Completed and merged in PR #17. Skins, art assets and `art-src/**` are out of scope and must not be touched. |
| `docs/design/references/` | Now tracked on `main` (was untracked). Still untouchable. |
| `.worktrees/` | Local only. `.worktrees/post-merge-reconciliation` must not be touched or deleted. |
| Worktree and `.agents/tasks/pre-release-hardening/` | Completed. Worktree created from the existing branch, dependencies installed with `pnpm install --frozen-lockfile`. `.agents/` stays git-ignored (`.gitignore:160`). |
| Client ID location (section 1.2) | Re-verified: `BUILT_IN_CLIENT_ID` is still the literal in `src/main/github/config.ts:12`. Workstream A is outstanding. Line numbers in 1.2 may have shifted; the implementer must re-grep. |
| Release workflow (1.3) | Re-verified: `.github/workflows/release.yml` has no `vars.*` reference. Workstream A task A4 is outstanding. |
| Playlist import (1.1) | Re-verified: no m3u/pls/xspf importer in `src` (the only `.m3u` hit is a rejected-extension test). D2 recommendation (A) stands. |
| Workstreams A, B, C | Outstanding. Section 8 step 1 is completed except the ffmpeg/network probe and the A0 history scan, which remain open. |
| Section 0 "Delegated" rows | Branch, HEAD and commit of this plan are done. Probes and history scan remain delegated. |
| Human gates D1-D6, ADR 0011-0014 and 0017 acceptance | Open. Not closed by this plan. |

Constraint reminder from the workflow brief: preserve all five skins, the raster skin engine, audio and playback, NecroGit, security controls, CI/CD and packaging, except the minimal changes Workstream A requires.
## 0. Limits of this discovery

| Check | Status |
|---|---|
| Branch, `git status`, recent log | Delegated. Orchestrator reported the branch and HEAD. Working-tree state not inspected by me. |
| ffmpeg and network availability | Delegated to a later step with a shell. Unknown. |
| Git history scan for the client ID | Delegated. I could not read `.git/**` (denied) or run `git log -S`. |
| Commit of this plan | Delegated to the next agent with a shell. |
| Creating `.agents/tasks/pre-release-hardening/` | Not done. Outside my scope. Needs a shell agent. `.agents/tasks/` exists with 14 other task folders. |
| Steering, agents, skills, workflows, journal | Steering rules were given in context. I did not read `.kiro/agents`, `.kiro/skills`, the three `.kiro/workflows/*.json` or `docs/kiroween/kiro-journal.md` line by line. The later steps that use them must read them. |

Everything below comes from reading files and grep results on the working tree at the time of writing (pre-PR #17); see "Adaptation to current main". Line numbers are from that tree (grep excluded `node_modules`, `.worktrees`, `docs/design/references`, `pnpm-lock.yaml`).

## 1. Facts

### 1.1 Audio formats and playlist formats (code, not docs)

Source: `src/main/protocol/media-handler.ts` lines 12-21 (`AUDIO_TYPES`, `AUDIO_EXTENSIONS`), used by `folder-scan.ts:86`, `track-info.ts:43` and the open-files dialog filter in `ipc/library-handlers.ts:58`.

- Accepted extensions (case-insensitive): `.mp3`, `.wav`, `.flac`, `.ogg`, `.oga`. Everything else is rejected (tests assert `.m4a`, `.m3u`, `.txt`, `.exe`, empty and prototype-key names are rejected).
- Content types served: `audio/mpeg`, `audio/wav`, `audio/flac`, `audio/ogg`.
- Decoding is done by Chromium. `docs/release/known-limitations.md` line 30: decoding verified by hand only on Windows (for example Ogg Opus); CI smoke decodes one fixture per platform. No gapless promise.
- **Playlist import and export of m3u, m3u8, pls or xspf does not exist.** `src/shared/ipc/channels.ts` has only `playlist:load` and `playlist:save`, which take no path. Persistence is one internal file, `userData/playlist.json` (`src/main/index.ts:339`, `library/playlist-persistence.ts`), schema version `PLAYLIST_SCHEMA_VERSION`, filled from tokens that main maps to paths. On load, `ipc/playlist-handlers.ts` re-authorizes only local absolute paths (no UNC, device or relative paths). Relative paths are not supported anywhere in playlist handling.
- Ways to load tracks: `library:open-files` (dialog, multi-select) and `library:open-folder` (bounded folder scan, symlinks skipped, `folder-scan.ts`). Whether the renderer supports drag and drop was not checked.

Consequence for Workstream B: a `.m3u8` in the demo pack would not be loadable by NecroAmp. Making it loadable is a new feature and out of scope. See decision D2.

### 1.2 GitHub App Client ID references (paths and lines only; value never written here)

The ID starts with `Iv23...`. It is a public identifier, not a client secret, access token, refresh token or private key. No secret of those kinds was found by the greps below (`client.?id|Iv1.|Iv23` and `Iv23l`, whole tree except the exclusions above). I did not run a dedicated secret scan.

Versioned files that contain the literal value:

| Kind | Path | Lines |
|---|---|---|
| Source | `src/main/github/config.ts` | 12 (`BUILT_IN_CLIENT_ID`) |
| Test | `src/main/github/config.test.ts` | 19, 20, 21 |
| Docs | `docs/engineering/github-auth-setup.md` | 12 |
| Docs | `docs/engineering/backlog.md` | 179 (NGB-3) |
| Docs | `docs/release/known-limitations.md` | 31 |
| Docs | `docs/release/final-report.md` | 68 |
| Docs | `docs/testing/github-app-device-flow-validation.md` | 5 |
| Spec | `.kiro/specs/necrogit/requirements.md` | 11 (A3) |

Config-name references without the value (these stay valid but need wording updates): `README.md:44`, `SECURITY.md:20`, `docs/adr/0012-...md:23`, `docs/adr/0017-release-hardening-decisions.md:8,16`, `.kiro/specs/necrogit/tasks.md:32`, `docs/engineering/backlog.md:173,207`, `docs/engineering/github-auth-setup.md:12`, `src/main/github/config.ts:5,23-35`.

Not versioned and therefore not scanned or touched: `.worktrees/`, `docs/design/references/`, ignored build output (`dist*`, `out`, `coverage`, `*.log`). Ignored build output may contain the value inside bundles on this host. Later steps must not copy it.

Not found: workflows. No `.github/workflows/*.yml` contains the value, and the release workflow states "No secrets are used by any job".

Internal inconsistency to fix in the same change: `docs/adr/0017-release-hardening-decisions.md` item 5 and `docs/release/known-limitations.md` "Open follow-ups" still say `BUILT_IN_CLIENT_ID` is empty / not registered, while `config.ts` and the other docs say it holds the registered ID. ADR 0017 is Proposed (human acceptance pending), so the correction must be an addendum, not a silent rewrite.

### 1.3 How GitHub config reaches the build and package today

There is no build-time injection. The ID is a hardcoded TypeScript constant in `src/main/github/config.ts`, bundled by electron-vite into the main output and then into `app.asar`.

- `resolveClientId(env, builtIn)` tries `NECROAMP_GITHUB_CLIENT_ID` first, then the built-in constant. The pattern is `^[A-Za-z0-9._-]{8,64}$`; malformed values are ignored and the result is `null` (sign-in `NOT_CONFIGURED`, public browsing unaffected).
- `clientIdEnv(env, isPackaged)` hides the environment variable in packaged builds (NG-03, ADR 0017). Runtime override therefore works only unpackaged.
- `electron.vite.config.ts` has no `define` or env handling. `package.json` `build` (electron-builder config lives in `package.json`, not `electron-builder.yml`) has no GitHub setting. Scripts: `package` = `electron-vite build && electron-builder --publish never`; `package:harness` adds `extraMetadata.necroampTestHarness=true`.
- `.github/workflows/release.yml` builds with `pnpm package` and `pnpm package:harness` and uses no `vars.*` or `secrets.*`.
- A reproducibility check (`scripts/check-reproducibility.mjs`) builds twice and compares `app.asar`; the injection must stay deterministic for a given value.

### 1.4 `.agents/` and ignore state

`.gitignore` line 160 ignores `/.agents/` ("Kiro workflow scratch artifacts"). Gate files under `.agents/tasks/pre-release-hardening/` will therefore never be committed. Evidence that must survive goes to `docs/engineering/reviews/` or `docs/testing/`, as the ignore comment says. `.agents/` exists with `kiro-review/` and `tasks/`. `.log` files and `dist*`, `coverage` are ignored too.

## 2. Pending-task inventory (from the records read)

Carried from `docs/release/known-limitations.md` and `docs/engineering/backlog.md`. Statuses are as recorded there, not re-verified.

**Release and distribution**
- No tag and no GitHub Release exist (publishing needs explicit human authorization, rule 13).
- Windows installers unsigned, macOS ad-hoc signed and not notarized, Linux unsigned (open decision 11).
- Installers never installed or run by hand on AppImage, DEB, DMGs and Windows installers (PK-5 residual). Human step.
- Release build jobs not required in branch protection (human).
- `release.yml` never ran on `main` (`workflow_dispatch`).
- NGB-7: `pnpm audit` and license check before tagging, open.

**Security and GitHub**
- NG-01 allow-list too wide (Low), NG-02 any `github.com` link opens without confirm (Low), NG-04 token size limit mismatch 2048 vs 512 (Low), NG-05 Shiki and `marked` on the renderer thread (Low). All open.
- GA-02: sign-out does not revoke at GitHub. Documented.
- Not observed live: private repo access, revocation, real token expiry, non-harness packaged sign-in, macOS and Linux sign-in.
- Whether the GitHub App has token expiration enabled: maintainer check, unverified.
- ADR 0017 (PK-1, PK-2, NG-03, F-3) is Proposed. ADRs 0011 to 0014 are Proposed (NGB-2). Human acceptance pending; I must not mark them accepted.

**Quality**
- FLAKE-1: one unrecorded E2E failure in 89, cause unknown (Medium).
- NGB-5: `highlight.test.ts` and `shell-a11y.test.tsx` timing-sensitive.
- AUD-1: equalizer settings not persisted (Deferred; product, not for this phase).
- AE-01, AE-03, AE-06, AE-12 and others: Accepted, open.
- A1: manual agent-skill activation test not performed (human).
- F2: YAML lint in CI open. `T8.6`: Desktop Foundation final approval not given.
- Documentation drift: A-1, A-3, A-4 (steering open decisions 1, 8, 9 still marked open in `structure.md`).

**Media and demo**
- No demo audio exists in the repository (`tests/fixtures` holds only small license-clean fixtures; not reviewed).
- No `docs/assets.md` row can cover demo music: it is not bundled in the app. The pack needs its own license register.
- Audio notification assets (open decision 15): not supplied. Out of scope.

## 3. Top risks

1. **Wrong classification of the ID.** Treating the Client ID as a secret leads to false claims ("rotation needed") or to hiding it in Actions Secrets, where masking would corrupt logs and add nothing. It is public by design, and it remains visible in any distributed binary. Docs must say so.
2. **Official build ships without the ID.** After externalization, a local or fork build and a CI release without the variable silently produce a build where sign-in is `NOT_CONFIGURED`. A release that was validated with sign-in would regress without a failing check. Mitigation: a release-only guard that fails when the variable is missing or malformed, and an explicit "unconfigured" test.
3. **Test and doc breakage.** `config.test.ts:19-21` asserts the literal. Removing the constant without rewriting these fails the suite.
4. **History exposure is permanent.** The value is in prior commits and probably in `docs` of merged PRs. It cannot be removed without rewriting history, which is forbidden. Risk is low (public identifier). Rotation of a Client ID is not meaningful as a security control; the App's real credentials (client secret, private key) are absent by design (ADR 0012). Verification of "no secret ever committed" is still needed (history scan, delegated).
5. **Reproducibility and harness.** Injection through `define` changes `app.asar` content per value. Same value must give identical output; harness and shipped builds must receive the same configuration path, and harness-only logic must not become a bypass (ADR 0017).
6. **Fork or PR builds and Actions variables.** Whether repository variables are available to workflows triggered from forks is ASSUMED to be restricted. Verify against GitHub documentation before relying on it. Never use `pull_request_target` (already forbidden by `release.yml`).
7. **Demo music licensing.** A track tagged "free" is not enough. Composition and recording rights, redistribution, sync in video and format conversion must be verified per track; unverifiable tracks are dropped. Fewer than 6 verifiable tracks is an acceptable outcome. Network access may be missing on this host (unverified), which blocks sourcing.
8. **Playlist scope trap.** The brief asks for a playlist "compatible with NecroAmp", but NecroAmp imports none (1.1). Adding an importer is a feature. Shipping an `.m3u8` that the app ignores misleads the demo.
9. **Format claims.** Decoding is hand-verified on Windows only. FLAC, OGG and WAV demonstrations on macOS and Linux are CI-fixture-level evidence only. Do not state broader support.
10. **Concurrent untouchable changes.** The modified `skin.json` and untracked directories can leak into a careless `git add -A`. Stage by explicit path only.

## 4. Decisions needing a human

| ID | Question | Recommendation |
|---|---|---|
| D1 | Does the history exposure of the Client ID need any action? | None beyond documentation. No rotation, no rewrite. Human confirms. |
| D2 | Playlist for the demo pack. | Recommended (A): no importer; ship the pack as a folder, document "File > Open folder". Alternative (B): include an `.m3u8` clearly labelled for other players, not loadable by NecroAmp. Alternative (C): add an m3u8 importer (new feature, needs a spec, ADR and security review). Not recommended in this phase. |
| D3 | Behavior of an official build with no ID configured. | Release workflow fails; local builds warn and continue as `NOT_CONFIGURED`. |
| D4 | Acceptance of ADR 0017 and ADRs 0011 to 0014. | Human only. The plan does not close these gates. |
| D5 | Installing ffmpeg or other tools for format conversion. | Brief says no extra dependencies without authorization. Ask before installing. |
| D6 | Where the demo pack is published. | Separate Release asset, only after explicit human authorization (rule 13). This phase builds the zip and checksum only. |

## 5. Workstream A: externalize the official Client ID

### Design

Options for how the value reaches the app:

| Option | Correctness | Simplicity | Reversibility | Consistency with steering |
|---|---|---|---|---|
| A1. Build-time `define` in `electron.vite.config.ts` (main) from env `NECROAMP_GITHUB_CLIENT_ID`, validated at build, replaced by an ambient constant | Value fixed in the main bundle; renderer never sees it | Low change count | High | Fits: no runtime env in packaged builds (NG-03), no renderer exposure |
| A2. Generated TS file written by a prebuild script | Same as A1 | More moving parts, a generated file in `src/` | Medium | Needs a script entry under `package-script-policy.md` |
| A3. Runtime config file next to the binary or in `userData` | Anyone can edit it | Simple | High | Violates the intent of NG-03 (a local process can repoint sign-in) |
| A4. Keep the constant, only scrub docs | Does not meet the requirement | Trivial | High | Fails the brief |

Recommendation: **A1**. Validation uses the existing pattern `^[A-Za-z0-9._-]{8,64}$`, kept in one pure shared function so build and runtime agree. Build behavior: missing value gives an empty constant and one warning without printing any value; malformed value fails the build with an error that names the variable and the rule, never the value; `CI` release context requires a valid value (D3). The runtime keeps `resolveClientId` and `clientIdEnv`; the constant is the only source in packaged builds.

Template: a committed file with fictitious values (for example `NECROAMP_GITHUB_CLIENT_ID=Iv23liExampleOnly0000`), documented in `docs/engineering/github-auth-setup.md`. Do not name it `.env` or `.env.*`: those paths are blocked for several agents and are commonly git-ignored; name and ignore rule to be checked by the implementer. Local developers set the variable in the shell or an ignored local file.

Actions: store the ID as a repository or environment **Variable** (`vars.`), not a Secret. Reasons: it is public; Secrets mask the value in logs and add false assurance. `release.yml` keeps `permissions` least-privilege, and passes the variable only to the build and harness steps. Pin and structure unchanged otherwise. Changes to `.github/workflows` and `electron.vite.config.ts` are owned by release-engineer and desktop-engineer; `package.json` script changes follow `package-script-policy.md` (needs my ADR if a script or build-tool entry is added).

Documentation must state: a Client ID in a distributed desktop client can be extracted from the binary (strings, asar unpack, or the network request to the device-code endpoint); externalizing it from the repository is a configuration and maintenance choice and does not make it secret at runtime.

### Tasks and owners

| # | Task | Owner | Reviewer |
|---|---|---|---|
| A0 | Read-only history scan: commits that add or remove the ID (`git log -S`, prefix `Iv23`); classify exposure; also scan history for client secret, private key and token patterns | github-engineer | security-reviewer |
| A1 | ADR 0018 (Proposed): build-time injection, Variable not Secret, release guard (I draft after A0) | necro-architect | human |
| A2 | `electron.vite.config.ts` define plus build validation; `config.ts` reads the constant; remove the literal | desktop-engineer | security-reviewer |
| A3 | Rewrite `config.test.ts` with fictitious values; add tests: missing, malformed, valid, packaged ignores env, no value in error messages; fast-check on validation | qa-engineer | github-engineer |
| A4 | Release workflow: pass `secrets.NECROAMP_GITHUB_CLIENT_ID (owner decision D1: Secret, not Variable; see ADR 0018)` to build and harness steps; release-only fail-fast; no secrets added | release-engineer | security-reviewer |
| A5 | Template file and `github-auth-setup.md`; scrub the 8 files in 1.2 (replace with a redacted form such as `Iv23...` and a pointer to the configuration); ADR 0017 addendum; fix the stale "BUILT_IN_CLIENT_ID is empty" statements | github-engineer (docs), necro-architect (ADR addendum) | security-reviewer |
| A6 | Exposure report in `docs/security/` (references, nature, real risk, measures, rotation need) | security-reviewer | necro-architect |
| A7 | Independent security review of A2 to A5 | security-reviewer | none (independent) |

Validation matrix (each is an acceptance criterion): (1) build with valid value; the packaged main bundle contains the value, the renderer bundle does not; (2) build with no value: succeeds with warning locally, fails in release context; (3) build with malformed value: fails, no value in output; (4) `NECROAMP_GITHUB_CLIENT_ID` ignored in packaged builds (existing test kept); (5) device-flow unit tests with mocked server pass; (6) grep of the versioned tree for the `Iv23` prefix followed by the known remainder returns nothing (performed by the reviewer, result recorded redacted); (7) renderer settings (`sandbox`, `contextIsolation`, `nodeIntegration`, CSP) unchanged by diff review; (8) Windows, macOS and Linux CI build jobs green.

A real sign-in re-test needs a human and an account; automated tests never use personal credentials. Record it as pending if not performed.

## 6. Workstream B: Demo Music Pack

### Constraints established by discovery

- App-supported formats: MP3, WAV, FLAC, OGG (`.oga` too). Anything else is not playable. Include all four only if licenses allow derivative conversion; the source file keeps its original format and conversions carry the same license.
- No playlist importer exists (1.1, D2).
- The pack is not bundled into installers and not in `skins/` or `resources/`. It stays out of `docs/assets.md` scope; it gets its own register.
- Network and ffmpeg availability are unknown (delegated). No installation without human approval (D5). Without network the pack cannot be sourced; the step must report that and stop, not invent tracks.

### Plan

1. Environment probe (qa-engineer or release-engineer): `ffmpeg -version`, `ffprobe`, and one outbound HTTPS probe. Record redacted results.
2. Sourcing (release-engineer with a human-supplied or verified source list): candidate sources with machine-readable licenses, for example CC0 dedications on the source site or the Creative Commons deed linked from the original page. For each track record: title, artist, album, year, source URL, license URL, retrieval date, SHA-256 of the original file, who holds composition and who holds recording rights, and the evidence (page snapshot path). Reject: "royalty-free", "free for personal use", "no copyright" labels without a CC0 or explicit written grant, CC-BY-NC, CC-BY-SA if the human does not want share-alike, any track with a third-party sample or cover, any ripped from streaming or video platforms. CC-BY needs attribution; treat as acceptable only if attribution is carried in the register and the video (human decision; recommend CC0 and CC-BY only if needed).
3. Selection: 6 to 10 tracks, instrumental, varied spectrum (sub-bass heavy, bright, sparse ambient, dense industrial) so the equalizer and visualizers show visible differences, and durations short enough for a download (target pack under 150 MB, ASSUMED budget, confirm).
4. Conversion (only for licensed tracks, documented commands): one lossy master to MP3 and OGG Vorbis, lossless to WAV and FLAC, so each format appears at least once and tracks are not re-encoded from lossy to lossless dishonestly (label such files). Metadata: write title, artist, album, track, genre, year only from verified source data; duration is read, not written.
5. Layout: `necroamp-demo-pack/` with `tracks/`, `LICENSES.md` (register), `README.md` (how to load: File > Open folder), `SHA256SUMS.txt`. Relative paths only inside docs. Zip name versioned, built outside the installer pipeline.
6. Playlist: per D2. Default is no playlist file.
7. Verification (qa-engineer): `ffprobe` per file; the app's own folder scan accepts every file (extension and `track-info`); a Playwright smoke or manual run loads the folder and plays one track per format on Windows; other platforms recorded as not verified unless CI covers them. Tags read back match the register.
8. Independent license review (security-reviewer or necro-architect on the register): every row has evidence; any gap removes the track.

Owners: sourcing and packaging release-engineer; metadata and conversion audio-engineer; QA qa-engineer; license review security-reviewer. The zip and checksum are produced; nothing is uploaded or published.

## 7. Workstream C: pre-release QA audit (no new features)

Scope: find and record defects; fix only regressions or items already listed as in-scope backlog with owner approval.

1. Baseline gates on a clean tree: `pnpm install --frozen-lockfile`, `typecheck`, `lint`, format check, `test`, build, `test:e2e`, and the packaged suites (`package:harness`, `test:e2e:packaged`). Record exact outputs, counts and commit.
2. Flake hunt: FLAKE-1 and NGB-5. Repeat the suite N times with trace capture; record test names. Do not mask by retries.
3. Security checks: `pnpm audit` (including `--prod`), license check (NGB-7), fuses and package contents (existing scripts), static re-check of IPC sender validation, CSP, navigation guards by diff, no secret patterns in the tree and in build output (redacted).
4. Workstream A regression pass: sign-in available, unavailable and malformed states in the UI; no value in logs.
5. Docs consistency: README, `SECURITY.md`, `known-limitations.md`, `final-report.md` against the code (format list, playlist behavior, platform validation claims). Remove claims not backed by evidence. Do not mark human gates closed.
6. Demo readiness: run the demo-pack smoke from B on Windows; prepare the manual demo checklist (skins, equalizer, visualizer, GitHub optional) with items marked "human to run".
7. Distribution readiness (no publishing): release workflow dry-run semantics unchanged; record signing state as known limitation; confirm no job gains write permission or secrets.
8. Output: a QA report in `docs/testing/` with pass, fail and not-run lists, residual risks and open human actions.

Owner qa-engineer; independent review by security-reviewer; release-engineer for CI items; desktop-engineer, github-engineer, audio-engineer, frontend-engineer fix only confirmed defects through approved tasks.

## 8. Sequence and gates

1. Shell agent: move this plan to `docs/engineering/`, commit it, create `.agents/tasks/pre-release-hardening/`, run environment probes (ffmpeg, network) and the history scan A0 (read only).
2. Human: answer D1 to D6 (at minimum D2, D3, D5).
3. necro-architect: ADR 0018 (Proposed) and, if needed, a short requirements file under `docs/requirements/pre-release-hardening/`.
4. Workstream A and B in parallel (different files), then C.
5. Independent reviews, then human review. No push, merge, tag or release without the explicit human authorization the rules require.

Every implementation task stages files by explicit path. None may touch `skins/**`, art assets, `.kiro` steering, agent or skill configs, or the three untouchable items.
