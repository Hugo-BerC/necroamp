Pre-release QA audit (Workstream C)

Baseline: 723e474 (main). Worktree HEAD at audit time: a118b13 on `feature/pre-release-hardening` (docs-only commits over the baseline). Host: Windows, Node v24.22.3, pnpm 10.34.9. Plan: `docs/engineering/pre-release-hardening-plan.md` section 7. Scope: audit only. No code was changed. No human gate is closed by this report.

## Findings by severity

| ID | Severity | Finding | Evidence | Owner suggestion |
|---|---|---|---|---|
| QA-1 | High | CI dependency audit fails. `pnpm audit` reports 17 advisories (16 high, 1 moderate), all on `tar` < 8.0.0 via `electron-builder > app-builder-lib > tar` (for example GHSA-25mm-r35j-6hgm, GHSA-72fp-85cc-g945, GHSA-p96f-8xj2-g85p). `ci.yml:124` runs `pnpm audit --audit-level high`, so it fails. Pre-existing. | `pnpm audit` run in this audit | release-engineer: bump electron-builder, or add a reviewed `pnpm.overrides` for `tar`, or decide an explicit exception in an ADR. Build-time tool only (see QA-2). |
| QA-2 | Info (positive) | `pnpm audit --prod` reports no known vulnerabilities. The `tar` path is a packaging tool and is not shipped in the app. | `pnpm audit --prod` run in this audit | none |
| QA-3 | Medium | Docs claim stale audit state. `docs/release/release-readiness-report.md:53` says "2 moderate advisories in development dependencies only". Current audit shows 16 high. | grep plus QA-1 | release-engineer: update after QA-1 is resolved. |
| QA-4 | Medium | Possible flaky e2e test: `tests/e2e/equalizer-audio.spec.ts` (preamp +12 dB level check around line 69, seen failing once on macOS). The test compares analyser levels using `settledLevel` (five samples, spread tolerance `max(8, 2%)`, 20 s poll). Level assertions on a real audio device depend on runner timing and audio output. It passed on this Windows run (151 of 151). Cause on macOS is not identified. Pre-existing. | `test:e2e` run here; macOS failure reported by caller, not reproduced | qa-engineer: capture a trace on macOS and record the failing assertion. Do not mask with retries. |
| QA-5 | Medium | Unresolved flakes from the backlog: FLAKE-1 (one e2e failure in 89, test name never recorded) and NGB-5 (`highlight.test.ts`, `shell-a11y.test.tsx` timing-sensitive under full-suite load). Neither failed in this run. A repeat run with trace capture was not done. | `docs/engineering/backlog.md:96,181` | qa-engineer |
| QA-6 | Medium | macOS runners were recently unavailable for capacity reasons. macOS arm64 and x64 CI and release jobs may queue or fail for infrastructure reasons, which blocks the release gate. Pre-existing, outside the code. | reported by caller | release-engineer: decide whether to wait or document macOS as not validated. |
| QA-7 | Low | License check (NGB-7) not done. Licenses and advisories of `@shikijs/*`, `oniguruma-to-es`, `hast-util-to-html`, `@octokit/*` are unchecked. `scripts/generate-third-party-notices.mjs` and `generate-sbom.mjs` exist but were not run here. | backlog `NGB-7` | release-engineer |
| QA-8 | Low | Known doc inconsistency about the built-in Client ID (ADR 0017 item 5 and `known-limitations.md` "Open follow-ups" say empty, `config.ts` holds a registered ID). Belongs to Workstream A and is not fixed here. | plan section 1.2 | necro-architect (addendum, not a rewrite) |
| QA-9 | Info | The code accepts `.oga` in addition to the documented MP3, WAV, FLAC and OGG. There is no playlist import or export (m3u, pls, xspf). README, `known-limitations.md` and release notes do not claim playlist import, so no false claim was found. `.oga` is not named in the docs. | plan section 1.1; grep of README, SECURITY, docs/release | technical writer, optional |

No false format, gapless or platform-validation claim was found in README, `known-limitations.md` or the release notes: all say decoding is verified by hand on Windows only, with no gapless promise.

## Pass list (run at a118b13, this host)

| Check | Result |
|---|---|
| `pnpm run typecheck` | pass, exit 0 |
| `pnpm run lint` | pass, exit 0 |
| `pnpm run format:check` | pass, all files match Prettier |
| `pnpm run test` | pass: 196 files passed, 1 skipped; 2672 tests passed, 9 skipped |
| `pnpm run build` | pass, exit 0 (largest renderer chunk `index` 1,282.78 kB, `cpp` 797.15 kB) |
| `pnpm run test:e2e` | pass: 151 passed in 6.4 min, one run, no retries |
| `pnpm audit --prod` | pass, no known vulnerabilities |
| Secret-pattern grep on versioned files (`ghp_`, `gho_`, `github_pat_`, private key headers) | no real secret. Matches are regex literals in `tests/manual/github-device-flow.mjs` and docs describing the scan. |
| Workflow permissions | `ci.yml`, `release.yml`, `kiro-review.yml` each set top-level `permissions: contents: read`. The only `secrets.*` use is `KIRO_API_KEY` in `kiro-review.yml:53`. No `vars.*`. |
| Third-party Actions pinned by SHA | every `uses:` line in `.github` contains a 40-character SHA |
| Security e2e (sandboxed preload, bridge shape, CSP, `app://` traversal, navigation, `window.open`, permissions) | pass inside the e2e run (tests 139 to 151 of `smoke-security.spec.ts`) |

## Fail list

| Check | Result |
|---|---|
| `pnpm audit` (all dependencies) | fail: 17 advisories, see QA-1 |

## Not run

| Item | Reason |
|---|---|
| `pnpm install --frozen-lockfile` on a clean tree | existing `node_modules` was reused, to save time |
| `package:harness` and `test:e2e:packaged` | packaging is out of this audit's budget and is a protected area. Run in CI or by release-engineer. |
| Flake hunt (N repeated runs with traces) | one run only. FLAKE-1, NGB-5 and QA-4 stay open. |
| Fuses and package-contents scripts (`verify-release-bundle.mjs`, `verify-installers.mjs`), reproducibility check | need a packaged build |
| License check (NGB-7) | see QA-7 |
| Static IPC sender and navigation re-check by diff | only the e2e security tests were used. No source diff review was done. |
| Build-output secret scan | not run |
| Workstream A regression pass (sign-in available, unavailable, malformed) | Workstream A is not implemented on this branch yet |
| Demo-pack smoke (Workstream B) | Workstream B is not implemented on this branch yet |
| macOS and Linux runs | this host is Windows only |

## Residual risks

- Release gate is blocked by QA-1 until the `tar` advisory is fixed or formally excepted.
- macOS validation depends on runner availability (QA-6) and an unexplained single failure (QA-4).
- Installers are unsigned and no person has launched them by hand, as already stated in `known-limitations.md`.

## Open human actions

- Decide how to handle the `tar` advisory (upgrade, override, or documented exception).
- Run the manual demo checklist: skins, equalizer, visualizer, GitHub optional. Items are "human to run". Not run by this audit.
- Hand-test an installer on each platform. Not done.
- Independent review by security-reviewer of this audit. Not done.
