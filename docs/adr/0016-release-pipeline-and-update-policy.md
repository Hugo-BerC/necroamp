# ADR 0016: Release pipeline and update policy (no auto-update, non-publishing workflow)

- Status: Proposed. No human confirmation. Open decisions 10 (auto-update) and 11 (signing) need human decision.
- Related: ADR 0004, 0015; `docs/release/release-process.md`; `docs/engineering/package-script-policy.md`; kiroween rules 10, 11, 13

## Context

`electron-updater` against GitHub Releases would add a network call outside a user-initiated GitHub feature, against product principle 4 and kiroween rule 5. Publishing a release requires explicit human authorization.

## Decisions

1. **Auto-update is omitted.** No `electron-updater`, no update check, no `publish` provider. Users download new versions manually from the Release page. Recorded for decision 10; revisiting it needs a human decision and a new ADR (opt-in only).
2. **Release workflow is non-publishing.** `.github/workflows/release.yml` has `contents: read`, no secrets, no tag, no Release, no PR. Triggers: pushed `v*` tag, `workflow_dispatch`, and a path-filtered `pull_request` rehearsal. Never `pull_request_target` or `schedule`. Third-party Actions are pinned by full SHA.
3. **Jobs.** `prepare` (version and tag checks), `build` matrix (Windows x64, macOS arm64, macOS x64, Linux x64; native runners), `validate` (one file per expected installer, SHA-256 checks, metadata, notes, dependency inventories).
4. **Publish is human.** Tag creation, `gh release create` and the Devpost link are maintainer steps (`release-process.md`). Merging needs a human message naming the PR (rule 10).
5. **Integrity.** SHA-256 checksums only. No provenance attestation. SBOM is a dependency inventory (`pnpm list --prod`, `pnpm licenses list --prod`), not CycloneDX or SPDX.
6. **Packaged smoke test.** Required on Windows x64 only. macOS and Linux run it, non-required, because they were never validated.

## Options considered

| Topic | Options | Choice |
|---|---|---|
| Updates | omit / opt-in electron-updater / auto | Omit: no network, no principle conflict, reversible. |
| Release trigger | tag only / tag + dispatch / + PR rehearsal | PR rehearsal added because GitHub dispatches only workflows on the default branch (dispatch returned 404 before merge). It stays read-only. |
| Publication | workflow publishes / human publishes | Human: rule 13. |
| SBOM | inventory / CycloneDX | Inventory for beta; formal SBOM deferred. |

## Consequences

- Users on old versions get no notification.
- A PR rehearsal costs runner minutes on matching paths.
- macOS runner capacity can fail a job before any step runs (observed once, not a code defect); rerun.
- Signing remains absent until the user decides on certificates (decision 11).
