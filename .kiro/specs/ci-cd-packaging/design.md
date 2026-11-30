# CI/CD and packaging: design

Handoff copy. Target path: `.kiro/specs/ci-cd-packaging/design.md`.

Requirements: `requirements.md`. Decisions: ADR 0015 (packaging), ADR 0016 (release and updates), ADR 0004 (scripts). Guides: `docs/release/release-process.md`, `docs/release/signing-assessment.md`.

## Components

| Component | Path | Role |
|---|---|---|
| CI workflow | `.github/workflows/ci.yml` | Quality, dependency audit, per-OS build, platform tests and e2e. |
| Release workflow | `.github/workflows/release.yml` | `prepare`, `build` matrix, `validate`. Non-publishing. |
| Review workflow | `.github/workflows/kiro-review.yml` | `workflow_dispatch` only, read-only, advisory (`docs/kiroween/kiro-cli.md`). |
| Builder config | `package.json` `build` block | Targets, fuses, `extraResources`, `publish: null`. No `electron-builder.yml` exists. |
| Package script | `package.json` `package` | `electron-vite build && electron-builder --publish never`. |
| Packaged tests | `tests/e2e-packaged/`, `playwright.packaged.config.ts` | Launch the real executable, attach over CDP. |
| Icons | `resources/` | Committed icons. |

## Flow

```mermaid
flowchart LR
  T[pull request / tag / dispatch] --> prep[prepare: version, tag, notes]
  prep --> win[build win x64]
  prep --> marm[build mac arm64]
  prep --> mx64[build mac x64]
  prep --> lin[build linux x64]
  win & marm & mx64 & lin --> val[validate: one file each, SHA-256, metadata]
  val --> bundle[(artifact release-bundle)]
  bundle -. human only .-> pub[tag + gh release create]
```

## Design points

- **Toolchain.** Corepack shims go to `/corepack-bin` on `GITHUB_PATH` so pnpm runs on the Node from `.nvmrc`. `pnpm install --frozen-lockfile`; the Electron binary is fetched explicitly in CI.
- **Per-arch macOS jobs** build `--mac dmg:<arch>`. A bare `--<arch>` was overridden by the config arch list and produced duplicate DMGs.
- **Naming.** Linux `artifactName` is fixed to `linux-x64` so validation matches the expected set.
- **Validation.** The coverage check accepts text- and binary-mode `sha256sum` lines.
- **Rehearsal.** A path-filtered `pull_request` trigger runs the release build on the merge ref with the `package.json` version, because GitHub dispatches only workflows on the default branch. Tag and ancestry checks run only on tag pushes.
- **Smoke gating.** Windows packaged smoke is required; macOS and Linux results go to `release-metadata.json` (`packagedSmokeTest`).
- **Packaged-test isolation.** `NECROAMP_E2E_USER_DATA` is ignored when packaged. The harness uses `--remote-debugging-port=0` and `--user-data-dir=<temp>` (PK-1, PK-2).
- **Platform e2e.** macOS has no in-app menu bar (ADR 0009); e2e uses the native View > Skin item on darwin and skips three in-app-menu tests. The Linux microphone test accepts `NotFoundError` when no audio input exists.
- **Dependencies.** Test-only packages (`wasm-media-encoders`, axe) are devDependencies and absent from the asar. Runtime inventories come from `pnpm list --prod` and `pnpm licenses list --prod`.

## Risks

| Risk | Handling |
|---|---|
| macOS runner not acquired | Rerun. Observed once, not a code defect. |
| macOS packaged static tests assume win/linux layout | Open (PK-4). Non-required. |
| macOS x64 launch unproven | Native `macos-15-intel` runner builds it; launch pending. |
| F-3 TOCTOU, PK-1 CDP switch | Security decision before public release. |
| AppImage sandbox on restricted namespaces | Documented; DEB recommended. |
