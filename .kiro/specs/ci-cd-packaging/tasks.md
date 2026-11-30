# CI/CD and packaging: tasks

Handoff copy. Target path: `.kiro/specs/ci-cd-packaging/tasks.md`.

Status: Done (evidence in logs or reports), Pending, or Needs human. No task is accepted by a human.

| ID | Task | Owner | Req | Status |
|---|---|---|---|---|
| T1 | CI workflow: matrix, frozen install, typecheck, lint, test, build, e2e, audit | release-engineer | R1-R3, R13 | Done. Run 46457758578 green (head 268e079). |
| T2 | Fix Node pinning (corepack shims), macOS tmpdir realpath, symlink gate, Linux mic test, lint globals, macOS e2e, necrogit afterEach | release-engineer, qa-engineer | R1, R2 | Done. Run 46440402895 green. |
| T3 | `electron-builder` dependency and `package` script with `--publish never` | desktop-engineer | R4 | Done (26.18.0). |
| T4 | Builder config: targets, fuses, skins `extraResources`, `publish: null` | desktop-engineer | R4-R6 | Done, inline in `package.json`. |
| T5 | Icons committed | art-director, orchestrator | R4 | Done (d1e921e, f4ecfc9). Visual quality not judged. |
| T6 | Packaged smoke suite and `test:e2e:packaged` | qa-engineer | R6-R8 | Done. 11 passed on Windows x64. |
| T7 | Release workflow and PR rehearsal trigger | release-engineer | R9, R10 | Done. Run 46457758609 green, 6 jobs, published=false. |
| T8 | Release process, signing assessment, release notes | release-engineer | R11 | Done (`docs/release/`). |
| T9 | Verify rehearsal checksums | release-engineer | R9 | Done for 6 installers (local SHA-256 equals `SHA256SUMS.txt`). |
| T10 | Kiro headless review script and workflow | release-engineer | none | Done locally. GitHub run not executed (no `KIRO_API_KEY`). |
| T11 | Spec, ADR 0015, ADR 0016, backlog, journal | necro-architect, orchestrator | all | ADRs written. Spec, backlog and journal text in `docs/requirements/ci-cd-packaging-spec/` pending move by the orchestrator. |
| T12 | Fix macOS packaged static tests (PK-4) | qa-engineer | R8 | Pending. |
| T13 | Verify installers on macOS and Linux (launch, AppImage sandbox, DEB) | qa-engineer, human | R8, R11 | Pending. |
| T14 | Windows installer tests (NSIS, shortcuts, uninstall, portable) | qa-engineer, human | R8 | Pending. |
| T15 | YAML lint in CI (F2) | release-engineer | R3 | Pending. |
| T16 | `pnpm audit` and license check before tagging (NGB-7) | release-engineer | R3 | Pending. |
| T17 | F-3 reassessment and PK-1 decision | desktop-engineer, security-reviewer | R6 | Pending. Needs human decision. |
| T18 | NG-03 client id in packaged builds | desktop-engineer | R14 | Pending. Product frozen. |
| T19 | Decisions 10, 11, 12 and config location | human | R11, R12 | Pending. Needs human decision. |
| T20 | `docs/assets.md` for icons and skins (V-16) | orchestrator | R5 | Pending (existence unverified). |
| T21 | Merge PR #12, tag `v1.0.0-beta.1`, create Release | human | R14 | Pending. Not authorized. |
| T22 | Human acceptance of audio, skins, NecroGit, packaged builds | human | R14 | Unconfirmed. |
