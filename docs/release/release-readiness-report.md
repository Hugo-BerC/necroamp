# Release readiness report: 1.0.0-beta.1

Status: **not released, not authorized for release.** PR #12 is open and unmerged. No tag, GitHub Release or package publication exists, and none is authorized by this report. Rules 10, 11 and 13 in `.kiro/steering/kiroween.md` apply: merging needs a human message naming the pull request, and a human gate is closed only by a human. This report closes no gate.

Evidence: `ci-execution-evidence.md`, `packaging-validation-report.md`, `known-limitations.md`, `signing-assessment.md`, `release-process.md`.

## Summary

| Area | State |
|---|---|
| Version | `package.json` and release notes `1.0.0-beta.1` (pre-release). Tag form `v1.0.0-beta.1`, not created |
| CI pipeline | Passing on Windows, macOS and Linux for head 268e079 (run 46457758578). Latest head 912c686: run 46464221815 not finished when checked. Pending |
| Release build workflow | Passing as a pull request rehearsal (run 46457758609): six installers built, checksums verified. Never ran on `main` or on a tag. Pending |
| Windows x64 packaged app | Smoke test 11 of 11 passed locally and the CI `win-x64` smoke job succeeded. Hand install and uninstall tests pending |
| Linux x64 packaged app | Builds. CI smoke job succeeded (non-required, runtime part skipped off Windows). Not run by hand. Pending |
| macOS packaged app | Builds. CI smoke job failed on both architectures (test layout assumption, not fixed). Not run by hand. Pending |
| Signing | Windows unsigned (observed). macOS ad-hoc, not notarized (declared, not inspected). Linux unsigned. Decision 11 open |
| Dependencies | `pnpm audit --audit-level high` passed. 2 moderate advisories in the full tree (development). Production: none known. `THIRD_PARTY_NOTICES.md` generated for 71 production packages |
| Documentation | README, install, known limitations, assets register, notices, release notes and process written |
| Human acceptance | Pending for audio, skins and NecroGit. Not granted anywhere in this repository |

## Checklist

| Item | Status | Evidence |
|---|---|---|
| Product code frozen for this work | yes | CI/CD and documentation changes only |
| CI green on three operating systems (head 268e079) | done | run 46457758578 |
| CI green on current head 912c686 | pending | run 46464221815 |
| Release workflow produces all six installers | done (rehearsal) | run 46457758609 |
| Checksums verified against downloaded artifacts | done | table in `ci-execution-evidence.md` |
| Release workflow run from `main` or a tag | pending | needs merge and tag, human only |
| Signing and notarization | not done | no certificate or account. Documented limitation |
| Packaged smoke test on macOS | failed | test layout assumption. Follow-up open |
| Packaged smoke test on Linux and macOS required in CI | not required | by design until validated |
| Hand test of installers on all platforms | pending | nobody ran them |
| Human acceptance of audio, skins, NecroGit | pending | not granted |
| ADRs 0007 to 0014 confirmed by a human | pending | still Proposed or provisional |
| Open security decisions PK-1, PK-2, NG-03, F-3 | pending | need a human decision before a public release |
| `THIRD_PARTY_NOTICES.md` and asset register | done | this step |
| Screenshots from the packaged build | done (Windows only) | `docs/screenshots/packaged-*.png` |
| Auto-update | not implemented | open decision 10, no network call added |
| Builder config in `electron-builder.yml` as in `structure.md` | not done | config is inline in `package.json` `build`. Owner decision pending |

## Blockers for a public release

1. A human merges PR #12 (explicit authorization naming the PR).
2. A human decides the open security items (PK-1, PK-2, NG-03) and records the F-3 reassessment.
3. A human runs or accepts at least a manual check of the installers. Without it, only Windows x64 has automated evidence.
4. A human authorizes the tag and the GitHub Release. The steps are in `release-process.md`.

## Non-blocking, known

macOS smoke-test layout failure, unsigned installers, no gapless playback promise, no audio notifications, no auto-update, Linux keyring requirement for GitHub token storage, AppImage sandbox on restricted distributions, 2 moderate advisories in development dependencies only. All are listed in `known-limitations.md`.

## Verdict

Ready for human review of PR #12. Not ready to tag or publish. Nothing in this report asserts human acceptance.
