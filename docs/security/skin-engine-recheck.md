# Skin Engine security re-check (mandatory findings only)

- Branch: `feature/skin-engine`. Remediation commits: `c06a190` (SK-01 fix), `fa4c863` (review document).
- Scope: the mandatory finding SK-01 of `docs/security/skin-engine-review.md`. Unchanged code and advisory findings were not re-reviewed. `.worktrees/` was not read or touched.
- Limits: no shell. I read the current working tree. I did not run tests or `git diff`, so the test results in the remediation summary are DOCUMENTED, not VERIFIED. I confirmed that the tests exist.

## SK-01 re-check

| Part of the finding | Result | Evidence |
|---|---|---|
| Contrast floors (text 4.5:1, focus 3:1) enforced at validation | CLOSED (VERIFIED in source) | `src/shared/skins/contrast.ts`: `CONTRAST_FLOORS = { text: 4.5, focus: 3 }` and `contrastFailures` check 11 token pairs. An absent token or an invalid hex color counts as a failure, since `hexContrast` returns 0. `src/main/skins/skin-semantics.ts` line 190 emits `CONTRAST` per failing path. `skin-scanner.ts` line 120 pushes every issue code from `validateSkinSemantics`, so a failing skin is not registered as `ok` and cannot be activated. `src/shared/skins/index.ts` exports the function. |
| Regression test on bundled skins | CLOSED (test exists; pass result DOCUMENTED) | `src/main/skins/skin-contrast.test.ts` runs `morgul-revenant` and `analog-1984` through `contrastFailures` and `validateSkinSemantics`, and checks that unreadable text and a hidden focus color yield `CONTRAST` at `tokens.color.text` and `tokens.color.focus`. |
| Layout rectangle and fit checks (R4) | STILL OPEN, ACCEPTED for now | `skin-semantics.ts` header (lines 15 to 18) states these checks are not implemented. The stale "not exported yet" notes remain in `skin-semantics.ts` and `src/renderer/app/skin/skin-check.ts`. |
| ADR/requirements amended to state the gap | NOT VERIFIED | The review's option (b) asked for ADR 0007, R4, R24 and design.md to record the gap. I did not check those files. The gap is recorded only in the review's Remediation section and in the code comment. |

Reason for accepting the open layout part:

- Only the built-in skin root is enabled (ADR 0008, DOCUMENTED). Both bundled skins are authored in the repository and reviewed.
- A layout that does not fit is a usability fault. It does not break a confinement, IPC or CSP boundary. Skins stay data, so no code runs.
- The residual hostile-skin scenario is unreachable controls (for example close or maximize hidden by a layout). It needs a third-party root, which is not implemented.

Conditions of the acceptance:

1. Layout rectangle and fit checks must be implemented before any third-party skin root, archive or import is enabled. This is the original SK-08 follow-up (move both validators into `@shared/skins`).
2. The owner (necro-architect) should amend ADR 0007, R4, R24 and design.md so the documents match the code, and remove the stale "not exported yet" comments after SK-08. This is a documentation item, not a gate on this verdict.
3. The frameless title bar must be checked for always-reachable window controls under a hostile `titleBar.buttonStyle` at the same time (from the review's unreviewed areas).

## Status of all findings

| ID | Severity | Status | Note |
|---|---|---|---|
| SK-01 | Medium (mandatory) | Contrast part closed. Layout/fit part open, accepted for built-in root only. | Conditions above. |
| SK-02 | Medium | Open, advisory | Mandatory before a third-party root (SVG expansion and filter parameter bounds). |
| SK-03 | Medium | Open, advisory | Mandatory before a third-party root (crash-loop recovery marker). |
| SK-04 to SK-07 | Low | Open, advisory | SK-04, SK-06, SK-07 must be closed before third-party roots. |
| SK-08 | Info | Open | Closing it also closes the layout part of SK-01. |
| SK-09, SK-10 | Info | Open | Review when packaging adds `extraResources`. |

## Verdict

**PASS WITH ACCEPTED RISKS.**

The mandatory finding SK-01 is fixed for its security-relevant part, and the remaining layout/fit gap is accepted with the conditions above for the built-in-only skin root. Any enablement of third-party skins is blocked until SK-01 (layout/fit), SK-02, SK-03, SK-04, SK-06 and SK-07 are closed.

Open finding ids: SK-01 (layout/fit part only), SK-02, SK-03, SK-04, SK-05, SK-06, SK-07, SK-08, SK-09, SK-10.

No source modified.
