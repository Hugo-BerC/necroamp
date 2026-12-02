# NecroAmp Engineering Backlog

## Phase 03: non-blocking skill review findings

Source: `docs/engineering/reviews/review-gate-final.json`, a preserved copy of the workflow artifact `.agents/tasks/engineering-skills/review-gate-final.json` (verdict APPROVED, 16 non-blocking entries; F5 and A5 are one combined entry). Detailed reports: `docs/security/skills-review-final.md`, `docs/testing/skills-qa-review-final.md`. None blocks Phase 03.

| ID | Severity | Owner | Area | Finding | Status |
|---|---|---|---|---|---|
| F1 | Medium | desktop-engineer, qa-engineer | electron-security credential storage | Linux `safeStorage` can report encryption available while the backend is `basic_text`. | Decided in ADR 0001 (fail closed). Skill text updated. Implementation and tests are open. |
| A1 | Medium | human | agent skill mapping | Not shown that each agent loads only its mapped skills. Run the manual activation test in `docs/engineering/skill-catalog.md` and record the results in the journal. | Open. Runtime test not performed. |
| F2 | Low | release-engineer | YAML validation | The security review ran no YAML parser. QA ran PyYAML on 7 skills and 9 agents and it passed. | Largely closed. Add a YAML lint to CI once CI exists. |
| F3 | Low | orchestrator | staging copies | Staging copies could drift from `.kiro/skills`. | Resolved. Removed after a SHA-256 equivalence check (`docs/engineering/skills-staging-inventory.md`). |
| F4 | Low | audio-engineer | audio-processing | Preamp placement is unspecified and may add a node beyond the `tech.md` graph. | Open. |
| F5/A5 | Low | necro-architect | github-integration cross-skill link | The credential-notes link only works when both skills are present. | Partly resolved. The reference now names the `electron-security` dependency explicitly, with both workspace and relative paths. Portability when the skill is copied alone remains a limitation. |
| F6 | Info | desktop-engineer, github-engineer, frontend-engineer | wf-coder-authored skills | `electron-security`, `github-integration` and `typescript-standards` were written by wf-coder. The owner agents should read them once. | Open. |
| A2 | Low | necro-architect | qa-engineer and security-reviewer agent prompts | "Do not invent Skills..." could be read as a reason to ignore the new skills. | Open. Needs a prompt wording change, which is out of Phase 03 scope. |
| A3 | Low | necro-architect | github-integration, typescript-standards | The skills name other skills that their agents are not mapped to (name references only). | Open, accepted. |
| A4 | Low | necro-architect | audio-engineer mapping | `audio-engineer` is not mapped to `electron-security`. Acceptable because the skill delegates. | Accepted. |
| A7 | Low | desktop-engineer | electron-security | No guidance on privileged custom-scheme registration flags. | Open. Address when the protocol is implemented. |
| A8 | Low | audio-engineer, qa-engineer | audio-processing equalizer notes | Invariant 7 fails when Nyquist is below 20 Hz. Restrict property-test sample rates (for example 8000 to 192000). | Open. |
| A9 | Low | release-engineer | cross-platform-packaging CI | A macOS x64 cross-build on Apple silicon is not proven to produce a launchable binary. | Open. Verify on a native x64 runner or with an architecture check plus a launch smoke test. |
| A10 | Info | none | typescript-standards | The broadest description, so it may activate on most TypeScript edits. | Watch during the activation test. |
| A11 | Info | none | skin-development | Stricter than `tech.md` and consistent with it. | No action. |
| GAP-1 | Info | qa-engineer, security-reviewer | review coverage | 21 reference files were not all read line by line. `testing-strategy` was reviewed by security only. | Open. Cover in the next review touching these files. |

The QA advisories A2 to A9 in the QA report map to the IDs above. A6 does not appear in the gate file.

## Desktop Foundation M2/M3: accepted temporary risks and downstream validation

Source: `docs/security/m2-m3-security-review.md` (canonical combined review, findings F-1 to F-8). Human decision: implementation acceptance of M2 and M3, not runtime acceptance.

### F-3: filesystem TOCTOU in the `app://` handler (Low, accepted temporarily)

Status: **accepted temporarily for Desktop Foundation. Not resolved.** Mandatory reassessment before the first public release (owner: desktop-engineer with security-reviewer; decision recorded in an ADR or a security note). The protocol code is unchanged by this decision.

- **Location.** `src/main/protocol/app-protocol.ts`, the sequence `realpath`, `stat`, `readFile` on a path (review cites about L98 to L113).
- **Preconditions.** A local process that can write inside the app's own output directory (the unpacked `out/renderer` tree, or the installed resources) must replace a file or directory component with a symlink or junction between the containment check and the read. No renderer-supplied input can create that condition.
- **Affected boundary.** Confinement of served files to the renderer root. A successful swap could return a file outside the root to the renderer through `app://renderer`.
- **Current mitigations.**
  - The URL path is validated lexically before any filesystem access (no traversal, encoded separators, backslashes, dotfiles, reserved device names, extension allow-list).
  - The root is resolved once. Each file's `realpath` must be inside the root. The file must be a regular file of at most 5 MiB.
  - Every rejection returns 404 without detail.
  - The renderer is sandboxed and has no filesystem or network access of its own. Only GET and HEAD are served.
  - An attacker with write access to the install directory can already replace the application's code, so the residual gain is small.
- **Residual risk.** A narrow race window remains between the checks and the read. The effect is limited to disclosure of a file readable by the user running the app, and only to that app's own renderer.
- **Proposed mitigation (not implemented).** Open the file once, `fstat` the handle, and read through the same handle. Compare the handle's identity (device and inode where available) and the resolved path of the opened file against the root.
- **Limitations of that mitigation.**
  - Windows semantics differ: there is no inode comparison in the POSIX sense, and resolving the final path of an open handle needs a platform-specific step. Behavior on NTFS junctions and reparse points must be tested on a real Windows host (the two real-symlink tests are skipped on this host).
  - Node has no atomic "open below this directory" primitive. Directory components can still be swapped before the open, so the approach narrows the race and does not remove it.
  - It adds cost: handle lifetime management, streaming or bounded reads through the handle, and more test fixtures. `protocol.registerSource` (experimental in Electron 45.5.0) moves containment into Electron and could be evaluated instead; adopting it needs an ADR (see `docs/architecture/electron-api-verification.md`, section 2.4).
- **Reassessment gate.** Before the first public release, decide among accept permanently, implement the handle-based read, or adopt a different serving mechanism. Until then F-3 stays open in this table.

### Downstream validation duties from the accepted findings

| ID | Finding | Required validation | Task |
|---|---|---|---|
| F-4 | Dev CSP allows `unsafe-inline` for scripts and styles on design grounds only. | Run `pnpm dev`, remove each allowance the pinned Vite and React plugin does not need, record the result. | T7.6 |
| F-7 | Fuses, ASAR integrity, `realpath` against the ASAR layout, and `devTools` in production builds are not part of M2/M3. | Cover in the packaging review. | M7, M8, release-engineer |
| F-8 | Not verified at runtime: `'self'` matching `app://renderer`; module scripts without `corsEnabled`; sandboxed preload with bundled Zod; meta CSP in built HTML. | Verify against the built app and E2E. If module scripts fail, apply the `corsEnabled` fallback (ADR 0003 item 3) and amend the ADR. | T7.0, T7.2, T7.5 |
| F-6 | Environment variables honored only when unpackaged. | No action. | none |

F-1 and F-2 are corrected in code with regression tests (accepted by the human). F-5 is accepted and recorded in ADR 0005.

### Block C status of the downstream duties (fresh run, Windows x64)
- F-3 stays open: mandatory reassessment before the first public release. No code change.
- F-8: runtime-verified by the 35 E2E tests and the preview run (module scripts and 'self' on pp://renderer, sandboxed preload with bundled Zod, meta CSP in built HTML). The corsEnabled fallback was not needed.
- F-4: still open until the human pnpm dev run (T7.6).
- F-7 and all packaging-specific checks (fuses, ASAR integrity, ealpath on the ASAR layout, production devTools, installers, signing, auto-update, Linux targets, macOS x64 cross-build): DEFERRED.
- No CI exists (.github/workflows is absent). Add the CI workflow (including YAML lint, F2) before release.
- Open items from the final delivery: T5.5 seam review, T7.5 build validation document, T8.1 to T8.4 reviews, manual skill activation test (A1).

## Desktop Foundation quality findings: unresolved items (post-merge reconciliation)
Source: `docs/architecture/review-desktop-foundation-final-dispositions.md`. Open items from the final quality review (V-IDs) and the architecture gate (A-IDs, `docs/architecture/desktop-foundation-architecture-gate.md`).
| ID | Owner | Item | Trigger |
|---|---|---|---|
| V-4 | release-engineer, security-reviewer | Fuses, ASAR integrity, `electron-builder.yml`, F-3 reassessment. | Before first packaging or public release. F-3 reassessed: accepted permanently for packaged builds (ADR 0017, Proposed). Fuse and ASAR evidence for all platforms: FEAT-002. |
| V-5 | release-engineer | Add CI (matrix, SHA-pinned actions, least-privilege `permissions:`, `--frozen-lockfile`, YAML lint). Verify macOS and Linux install, build, unit and E2E. | Next phase. |
| V-6 | desktop-engineer | Navigation guards: allow only the entry URL, not any same-origin URL. | When routing or the Skin Engine adds origins. |
| V-8 | desktop-engineer, release-engineer | Add `package` script with `--publish never`. | When `electron-builder.yml` exists. |
| V-10 | desktop-engineer, frontend-engineer | Move the `window.necroamp` ambient declaration so renderer does not include preload. | Next renderer or preload change. |
| V-12 | qa-engineer | Run the two skipped real-symlink tests on Linux, macOS or Developer Mode Windows. | With CI. |
| V-13 | qa-engineer, art-director | Visual snapshot baselines per platform. | After art-director approval of a baseline. |
| V-15 | qa-engineer | Audio decode tests (MP3, WAV, FLAC, OGG) and property tests (equalizer, skin manifest, playlist, metadata, time formatting). | Mandatory when each feature lands. |
| V-16 | orchestrator, security-reviewer | Create `docs/assets.md` and list the screenshot. | Before any bundled asset is added. |
| V-2 | human | Confirm the tooling ownership assignment (`shared-ownership-policy.md` section 5). | Next human review. |
| T8.6 | human | No human confirmation of the Desktop Foundation final approval exists. Decide whether to give one. The human authorizing the GitHub App in the device flow run is not this approval. | Before relying on Desktop Foundation as accepted. Unconfirmed. |
| A-1, A-3, A-4 | necro-architect | Documentation drift items from the architecture gate (ADR 0005 F-5 addendum; steering open decisions 1, 8, 9 still marked open). | Next steering or ADR edit. |
| A1 | human | Manual agent-skill activation test (carried from Phase 03). | Open. |
## Audio Engine (PR #7): accepted limitations and follow-ups
Accepted by the maintainer for the current MVP when authorizing the merge of PR #7. Sources: docs/security/audio-engine-review.md, docs/engineering/audio-engine-pr-body.md, .kiro/specs/audio-engine/as-built.md.
| ID | Severity | Owner | Item | Status |
|---|---|---|---|---|
| AE-11 | Info | necro-architect | A mapped network drive letter (Windows) or a network mount (posix) looks local to the path check, so playlist:load can still touch the network for such an entry. Needs a drive-type check. Record in the threat model. | Accepted for MVP. Open. |
| AE-12 | Info | desktop-engineer | Reserved Windows device names with an audio extension (for example CON.mp3) are not rejected on restoration. They stay local and become unavailable items. | Accepted for MVP. Open. |
| AE-13 | Info | qa-engineer | The ealpath and open assertions in playlist-restore-security.test.ts cannot fail because the spied fs object is not used by romPath. Remove them or spy on a dependency the code uses. | Accepted for MVP. Open. |
| FLAKE-1 | Medium | qa-engineer | One E2E run of the final code had 1 failed test out of 89. The failing test was not recorded, the next runs passed 89 of 89, and the cause is unidentified. It is not attributed to the earlier "Render frame was disposed" error because no evidence links them. | Unresolved. Reproduce with repeated runs and trace capture and record the test name. |
| AE-01 | Low | desktop-engineer | Metadata parsing has no per-file timeout, size cap or concurrency bound. | Accepted. Open. |
| AE-03 | Low | desktop-engineer | The media handler uses stat then opens the stream (size mismatch if the file changes). Use one file handle. | Accepted. Open. |
| AE-04 | Info | necro-architect | media:// applies to the whole default session. The Skin Engine must not load untrusted web content in it. | Carry into the Skin Engine design. |
| AE-06 | Info | desktop-engineer | A few cosmetic characters (U+2028, U+2029, U+061C, the Unicode tag block) still pass tag cleaning. | Accepted. Open. |
| AE-08 | Info | desktop-engineer | supportFetchAPI on the media scheme is not needed by the player. | Optional. |
| AE-09, AE-10 | Info | desktop-engineer | Menu IPC and folder scan Info findings (see the review). | Accepted. Open. |
| AUD-1 | Medium | desktop-engineer, frontend-engineer | Equalizer settings are not persisted (spec task C.3, no settings IPC). | Deferred. Open. |
| AUD-2 | Low | qa-engineer | Only Windows x64 was tested. macOS, Linux and Ogg Opus are untested. No CI. | Open (see V-5). |
| AUD-3 | Low | qa-engineer | Eight symlink tests are skipped without privilege; junction and mocked-realpath equivalents run. | Open (see V-12). |
| AUD-4 | Low | orchestrator | docs/assets.md does not exist. The fixture license note is in 	ests/fixtures/audio/README.md. | Open (see V-16). |
| H-AUD-1 | human | human | H.1 ADR 0006 review is not confirmed. H.2 per-format listening and H.3 visual check of spectrum and waveform are not confirmed. Playlist behaviors other than automatic first-track loading (double-click plays, add keeps the current track, restart restores the selection, File menu parity, Open Folder) are not confirmed by a human. | Open. Not marked as passed. |

## Skin Engine (branch `feature/skin-engine`): open findings and deferred items

Sources: `docs/security/skin-engine-review.md`, `docs/security/skin-engine-recheck.md` (verdict PASS WITH ACCEPTED RISKS), `docs/testing/skin-engine-qa-report.md`. Only the built-in skin root is enabled. The findings below that are marked "before third-party" must be closed before any other skin root, archive or import is enabled.

### Security findings

| ID | Severity | Owner | Finding | Status |
|---|---|---|---|---|
| SK-01 | Medium | necro-architect, desktop-engineer, frontend-engineer | Contrast floors are enforced (fixed in `c06a190`). Layout rectangle and fit checks are not implemented (`LAYOUT_AREA_NOT_RECT`, `LAYOUT_DOES_NOT_FIT` are never emitted). ADR 0007 item 4, R4, R24 and the spec design still describe them as enforced. | Layout and fit part open. Accepted for the built-in root. Before third-party. Close with SK-08. Also check that window controls stay reachable under a hostile `titleBar.buttonStyle`. |
| SK-02 | Medium | desktop-engineer | SVG validator does not bound the expanded `use` instance count or the filter parameters (`radius`, `order`, `kernelMatrix`, `scale`, `baseFrequency`, filter region). | Open. Before third-party. |
| SK-03 | Medium | desktop-engineer | `setActive` persists the skin before the renderer shows it. A skin that crashes or hangs the renderer is reloaded once, then the app quits, and the next start loads it again. Needs a boot-attempt marker. | Open. Before third-party. |
| SK-04 | Low | desktop-engineer | Scanner reads every declared asset even after a limit code or when the total passes 8 MiB. | Open. Before third-party. |
| SK-05 | Low | desktop-engineer | `media://skin` accepts requests without `Sec-Fetch-Dest`. Responses send `Cross-Origin-Resource-Policy: cross-origin`. | Open, may be accepted. |
| SK-06 | Low | desktop-engineer | `woff2` header length fields are not checked against the file size. No bundled skin has a font. | Open. Before bundled or third-party fonts and before third-party. |
| SK-07 | Low | desktop-engineer | No decoded pixel cap per skin for raster assets. No bundled skin has raster assets. | Open. Before third-party. |
| SK-08 | Info | necro-architect | Two hand-written semantic validators (main and renderer) and the SVG validator are not in `@shared/skins`, with stale "not exported yet" comments. | Open. Close with SK-01. |
| SK-09 | Info | release-engineer | No `extraResources` entry for `skins/`. A packaged build has no skins and runs on Foundation. | Open. Review when packaging adds it. |
| SK-10 | Info | desktop-engineer | `setActive` is not serialized and writes the file even when the id is unchanged. | Open. |

### QA defects (automated findings, none accepted by a human)

| ID | Severity | Owner | Finding | Status |
|---|---|---|---|---|
| D-002 | Low | frontend-engineer | Analog 1984 at 880x600 shows two of three playlist rows and a scrollbar. | Fixed (visual evidence only, no automated assertion). |
| D-006 | Low | art-director, frontend-engineer | Analog 1984 move-up icon on the amber current row is nearly invisible. | Fixed (visual evidence, documented ratio about 6.0:1, not re-measured). |
| D-008 | Low | frontend-engineer | Analog 1984 waveform toggle overlaps the VU meter face. | Fixed (visual evidence only, no bounding-box test). |
| D-003 | Low | desktop-engineer | `app://` may not be served until after the skin scan completes. | Fixed. Reproduced 3 of 3, protocol installed before `service.initialize()`, covered by `app-protocol-ready.spec.ts`. |
| D-005 | Low | frontend-engineer | Intermittent initial current row in a playlist E2E test. | Closed as a test race, not a product defect (`playlist.spec.ts` 15 of 15, import selection integration test). |

### Deferred items

- **Third-party skin installation** (user skin folder, archive import, `.wsz` import). Not implemented and not enabled. Needs SK-01 (layout and fit), SK-02, SK-03, SK-04, SK-06, SK-07 closed, a security re-review and a human decision on distribution and signing (open decisions 6 and 7).
- **Packaging of bundled skins** (SK-09). Part of the packaging milestone.
- **EQ and skin-independent settings persistence** (AUD-1). Still deferred.
- **Platform verification.** Frameless chrome and skins were exercised on Windows x64 only. macOS and Linux behavior (traffic lights, menu bar, accelerators, fonts) is untested (ADR 0009).
- **Documentation amendments.** ADR 0007 item 4, R4, R24 and `.kiro/specs/skin-engine/design.md` should state that layout and fit checks are not implemented until SK-01 closes.
- **Human decisions still open** (`structure.md`): 6 skin format, 7 skin packaging, 8 styling, 14 artwork production, 16 window chrome. They were resolved provisionally under the autonomous engineering authorization. No human has confirmed them.

### Human acceptance gates (not confirmed)

| ID | Gate | Status |
|---|---|---|
| H-SKIN-1 | Human visual review of Foundation, Morgul Revenant and Analog 1984 in the running app, including the screenshots in `docs/screenshots/skin-engine/` | Partially confirmed. Human observation: Morgul Revenant renders correctly in the running app. Foundation, Analog 1984 and the screenshots are not human-confirmed. Open. |
| H-SKIN-2 | Human check of switching skins during playback (audio continuity, no glitch) | Partially confirmed. Human observation: music playback continued uninterrupted when switching skins. Position, volume, EQ and playlist continuity and absence of glitches were not separately reported. Open. |
| H-SKIN-3 | Human review of ADRs 0007 to 0010 and the provisional decisions above | Not confirmed. |
| H-SKIN-4 | Human check of keyboard operation and focus visibility in each skin | Not confirmed. |

The existing gates (H-AUD-1 and the earlier Desktop Foundation gates) keep their recorded status. No gate was closed by this documentation step.
### Remediation follow-ups (PR #8 final pass)
No QA defect (D-002, D-003, D-005, D-006, D-008) is unresolved. The core gate is APPROVED and the security check is PASS (`docs/security/skin-engine-remediation-check.md`). Open items:
- **Layout rectangle and fit validation** is still not implemented. ADR 0007, R4, R24 and design.md now state this. Accepted for the built-in root only. Close with SK-01 and SK-08 before any third-party root.
- **SR-02** (Low): extend the third-party-disabled test to scan all non-test files under `src/main` for environment reads and assert every `createSkinService(` call site passes `resolveSkinRoots(`. **SR-05** (Info): keep the order skinService, then handlers and window, if `index.ts` changes again. Owner: qa-engineer, desktop-engineer.
- Add automated assertions for what rests on visual inspection: three playlist rows visible for Analog 1984 at 880x600 (D-002) and a bounding-box check that the waveform toggle stays off the VU scales (D-008). Owner: qa-engineer.
- Morgul Revenant non-current row action icons are faint. Low. Owner: art-director, frontend-engineer.
- Analog 1984 seek track is short at 880x600. Info.
- Re-measure the documented Analog contrast ratios (about 7.4:1 text, about 6.0:1 icons) with a tool. Owner: art-director.
- Human acceptance gates H-SKIN-1 and H-SKIN-2 are partially confirmed (see table); H-SKIN-3 and H-SKIN-4 remain not confirmed.

## NecroGit follow-ups
Source: `docs/security/necrogit-security-review.md` (APPROVED, no Critical, High or Medium finding), `docs/testing/necrogit-qa-report.md`, `docs/architecture/necrogit.md`.
| ID | Severity | Owner | Area | Finding | Status |
|---|---|---|---|---|---|
| NG-01 | Low | github-engineer | `transport/destinations.ts` | The allow-list admits any GET under `/repos/` and the whole `/user` subtree. Narrow it to the exact shapes built in `endpoints.ts`. | Open. Defense in depth, main builds every URL today. |
| NG-02 | Low | desktop-engineer | `github-service.ts` `resolveExternal`, `external-link.ts` | Any `github.com` URL from a README opens without a confirm. Confirm when the path is outside the open repository and show the full URL. | Open. |
| NG-03 | Low | desktop-engineer | `index.ts`, `github/config.ts` | Packaged builds honor `NECROAMP_GITHUB_CLIENT_ID`. Read it only when `!app.isPackaged`. | Fixed in code: `clientIdEnv(env, isPackaged)` in `github/config.ts`, unit tested; packaged builds ignore the variable. `BUILT_IN_CLIENT_ID` is now the public NecroAmp GitHub App ID, and a packaged build (harness) used it in the live run with the variable ignored by design. ADR 0017 (Proposed, human acceptance pending). |
| NG-04 | Low | github-engineer, desktop-engineer | token size limits | Device-flow schema accepts 2048 characters, token store 512. Use one shared maximum. | Open. Latent, current GitHub tokens are shorter. |
| NG-05 | Low | frontend-engineer | `highlight.ts`, `markdown.ts` | Shiki and `marked` run on the renderer thread. A crafted file can stall the UI briefly. | Open, accept or lower the Markdown bound. |
| NG-06 to NG-08 | Info | orchestrator, desktop-engineer, frontend-engineer | residual risk, dialog queueing, bidi controls | See the security review. | Open, optional. |
| NGB-1 | Medium | necro-architect, frontend-engineer | skin schema | The skin schema cannot carry NecroGit tokens, and the workspace ignores skin surfaces, frames and icons (`docs/design/necrogit-skins.md`). The workspace uses base tokens only. | Open. Needs a schema extension and a renderer change. |
| NGB-2 | Medium | human | ADRs 0011 to 0014 | All four are still Proposed and await human confirmation (open decisions 2, 13, 16). The live run used the device flow of ADR 0012 but is not human acceptance of the ADR. | Open. Unconfirmed. |
| NGB-3 | Medium | human | real authentication | The NecroAmp GitHub App is registered (client ID injected at build time, ADR 0018; value not recorded in the repository). A real device flow, authenticated browsing, Actions retrieval, encrypted storage, restart persistence and sign-out were observed on Windows in a dev build and a packaged test-harness build, with the human authorizing the app (`docs/testing/github-app-device-flow-validation.md`). Not observed live: private repository boundary, revocation on GitHub, token expiry and refresh, sign-in on the normal packaged build, macOS and Linux. Review: `docs/security/github-app-auth-review.md` (APPROVED, GA-01 to GA-03 Low). | Partly validated. The five gaps stay open and the human has not accepted this item. |
| NGB-4 | Low | qa-engineer | e2e | `lifecycle.spec.ts` crash-policy probe failed once under full-suite load ("Render frame was disposed"). The probe now treats that error as not ready and polls again. | Fixed in this milestone. |
| NGB-5 | Low | qa-engineer | unit tests | `highlight.test.ts` and `shell-a11y.test.tsx` failed once under full-suite load and are timing-sensitive. | Open, not changed. |
| NGB-6 | Info | human | notifications | Optional audio notifications for Actions events were not implemented. | Open. |
| NGB-7 | Info | release-engineer | dependency licenses | Licenses and advisories of new transitive packages (`@shikijs/*`, `oniguruma-to-es`, `hast-util-to-html`, `@octokit/*`) were not checked. Re-run `pnpm audit` before release. | Open. |
| NGB-8 | Low | qa-engineer | e2e | qualizer-audio.spec.ts (analyser level) failed once in one full run and passed alone and in the next full run. Load-sensitive, not changed. | Open. |

## CI/CD and packaging (PR #12, `feature/ci-cd-packaging`)
Sources: `docs/release/*`, `docs/testing/packaged-smoke-report.md`, ADR 0015, ADR 0016, `.kiro/specs/ci-cd-packaging/`. Nothing here records human acceptance. No merge, tag or Release was done.

### Closed in this milestone
| ID | Item | Evidence |
|---|---|---|
| V-5 | CI added (matrix, SHA-pinned actions, `permissions`, frozen install) | CI run 46457758578 green on head 268e079. YAML lint (F2) still open. |
| V-8 | `package` script with `--publish never` | `package.json`. |
| SK-09 | Skins packaged as `extraResources` | Packaged smoke tests 2 and 6 (Windows x64). |
| V-12, AUD-3 | Symlink tests on CI runners | macOS run 46440402895: 0 skipped symlink tests. Linux and Windows counts not recorded. |
| PK-3 | `test:e2e:packaged` script | Resolved. |
| F-7 / V-4 (partly) | Fuses and ASAR integrity configured and read from the binary | Windows x64 only (11 of 11). F12 opens no DevTools. |

### Open
| ID | Severity | Owner | Item | Status |
|---|---|---|---|---|
| PK-1 | Low | desktop-engineer, security-reviewer, human | Packaged build honors `--remote-debugging-port`; the packaged harness depends on it. | Fixed in code: `evaluateSwitchPolicy` rejects debug and sandbox-disabling switches in packaged builds (exit 78) unless the asar `package.json` carries `necroampTestHarness` (harness build only). Tested on the shipped binary. Measured pre-exit behavior in ADR 0017 (Proposed, human acceptance pending). |
| PK-2 | Info | desktop-engineer | Packaged build honors `--user-data-dir` (standard Chromium). | Accepted by design (ADR 0017, Proposed): moves only the invoking user's own data and is needed for test isolation. Human acceptance pending. |
| PK-4 | Low | qa-engineer | macOS packaged static tests (fuses offset -1, asar/skins layout) assume the win/linux layout. mac-arm64 and mac-x64 packaged smoke jobs fail (non-required). | Resolved (FEAT-002): layout resolver `tests/e2e-packaged/layout.ts`; Release build run 46511597029 green on mac-arm64 and mac-x64 with the smoke gate required. Making the checks required status checks in branch protection is a repository setting only a human can change. |
| PK-5 | Medium | qa-engineer, human | Installers unverified: NSIS install/uninstall, portable, macOS DMG launch, AppImage sandbox, DEB install. Only Windows x64 `win-unpacked` was run. | Mostly resolved (FEAT-002): `scripts/verify-installers.mjs` runs NSIS silent install and uninstall, portable, DMG, AppImage and DEB checks in Release build run 46511597029 (all green). Not automated: SmartScreen and Gatekeeper prompts, shortcuts, DEB install through a package manager. |
| F-3 | Low | desktop-engineer, security-reviewer | `app://` TOCTOU reassessment, mandatory before first public release. | Reassessed: accepted permanently for packaged builds (renderer served from inside `app.asar`). `media://` keeps a same-user residual. ADR 0017 (Proposed, human acceptance pending). |
| NG-03 | Low | desktop-engineer | Packaged builds honor `NECROAMP_GITHUB_CLIENT_ID`. Product frozen. | Fixed in code, see the NG-03 row above. |
| NGB-7 | Info | release-engineer | `pnpm audit` and license check before tagging. | Open. |
| F2 | Low | release-engineer | YAML lint in CI. | Open. |
| A9 | Low | release-engineer | macOS x64 built on a native `macos-15-intel` runner (run 46457758609); launch unverified. | Open. |
| V-16 | Low | orchestrator | `docs/assets.md` for icons and skins; existence not verified. | Open. |
| CI-1 | Info | release-engineer | macOS runner "not acquired" twice on run 46443210074; later runs fine. | Watch. |
| CI-2 | Info | release-engineer | `kiro-review.yml` not run on GitHub (needs `KIRO_API_KEY`). | Open. |
| CFG-1 | Low | orchestrator, human | Builder config is in `package.json` `build`; steering names `electron-builder.yml`. | Needs human decision. |
| D10-12 | human | human | Open decisions 10 (auto-update omitted), 11 (Windows unsigned, macOS ad-hoc), 12 (AppImage + DEB) proposed in ADR 0015 and 0016. | Needs human decision. |
| REL-1 | human | human | Merge PR #12, tag `v1.0.0-beta.1`, create the Release. | Not authorized. |
| H-PKG-1 | human | human | Human acceptance of packaged builds, audio, skins and NecroGit (H-AUD-1, H-SKIN-1 to 4, NGB-2, NGB-3, T8.6). | Unconfirmed. Not marked passed. |

### RC closure (PR #12, validated head 7630ae0; evidence in `docs/release/final-report.md`)
| ID | Status | Evidence |
|---|---|---|
| RR-1 fuses and contents on macOS and Linux | Closed | Release build run 46601174965: packaged smoke success on all four platforms (`smoke_required=true`). |
| RR-2 ASAR tamper test | Closed (Windows, macOS); Linux not applicable | Header and file content tamper tests with controls; local Windows 22 passed, macOS in run 46601174965. Electron does not enforce ASAR integrity on Linux. |
| RR-3 Kiro CLI install | Closed for version and script hash; payload hash open (SEC-RC-08) | `kiro-review.yml` pins 3.7.1 and the script SHA-256. The workflow has never run (no secret, human). |
| RR-4 | Closed in code, human acceptance pending | PK-1, PK-2, NG-03, ADR 0017 (Proposed). |
| RR-5 unsigned builds | Accepted for the beta, human decision 11 open | `signing-assessment.md`. |
| PK-1, NG-03 | Fixed. SEC-RC-01 (single-dash and slash forms) fixed in `d4b2479` | Unit, property and shipped-binary tests. |
| PK-2, F-3 | Accepted by design, ADR 0017 Proposed, human acceptance pending | ADR 0017. |
| minimatch, cross-spawn advisories | Fixed by pnpm overrides (dev tooling only) | `pnpm audit` and `audit --prod` clean at 7630ae0; CI Dependency audit success. |
| PK-4, PK-5 | Closed as stated above | Run 46601174965. NSIS, DMG, AppImage and DEB were verified in CI only, not by hand. |
| SEC-RC-02 | Open (Low) | Proxy switches and an allowlist not added; would change behavior behind proxies. |
| SEC-RC-03 | Open (Low) | Top-level code runs after `app.exit(78)`; 10 ms port polling not done. |
| SEC-RC-05 | Open (Low) | macOS Electron and Chromium notice file location not asserted. |
| SEC-RC-08 | Open (Low) | Kiro CLI package hash not recorded. |
| SEC-RC-09 | Open (Info, human) | Artifact attestations need a human decision on `id-token` and `attestations: write`. |
| SBOM | Done | `sbom.cdx.json` CycloneDX 1.6, 72 components. No hashes, no Chromium or Node components. |
| REL-1, H-PKG-1, ADR acceptance, GitHub App, branch protection, signing | Human, unchanged | Not authorized or unconfirmed. |
| TEST-1 | Open (Low) | One renderer test (keyboard navigation in the app shell) failed once in `test:coverage` locally and passed on rerun; cause not captured. |

### GitHub App authentication follow-ups (review GA-01 to GA-03)

| ID | Severity | Owner | Item | Status |
|---|---|---|---|---|
| GA-01 | Low | desktop-engineer | A 401 for a token captured before an await can expire a newer session (sign-out then sign-in during an in-flight request). Track an auth generation. | Open. Forced re-login only. |
| GA-02 | Low | maintainer | Confirm token expiration is enabled on the GitHub App. Sign-out does not revoke at GitHub. | Open. Documented in README and known limitations. |
| GA-03 | Low | qa-engineer, maintainer | Run or accept the five live gaps listed under NGB-3. | Open. Not claimed as verified. |
