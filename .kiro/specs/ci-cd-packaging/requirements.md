# CI/CD and packaging: requirements

Handoff copy. Target path: `.kiro/specs/ci-cd-packaging/requirements.md` (the architect cannot write `.kiro/**`; the orchestrator moves this file).

Scope: GitHub Actions CI, release build workflow and electron-builder packaging for `1.0.0-beta.1` (PR #12). Product functionality is frozen. Authority: `tech.md` (CI/CD), `product.md` (principles 1 to 4), `kiroween.md` (rules 5, 10, 11, 13). Decisions: ADR 0004, 0015, 0016.

## Assumptions

- Only Windows x64 was validated by hand. macOS and Linux packaged behavior is not human-verified.
- Human acceptance of audio, skins and NecroGit is pending. Nothing here grants it.

## Requirements

| ID | Requirement | Acceptance criteria (testable) |
|---|---|---|
| R1 CI matrix | CI runs on every PR. | Jobs run on Windows, macOS and Linux and perform `pnpm install --frozen-lockfile`, typecheck, lint, test, build, e2e. A quality job and a dependency audit job exist. Observed green: CI run 46457758578. |
| R2 Toolchain pinning | CI uses Node 24 from `.nvmrc` and pnpm from `packageManager`. | Corepack shims live in `/corepack-bin` on `GITHUB_PATH`, not in the runner's preinstalled Node directory. Logs show Node 24 and pnpm 10.34.9. |
| R3 Supply chain | Actions are SHA-pinned and permissions are least-privilege. | Every `uses:` references a 40-character SHA. Each workflow declares `permissions` (`contents: read` for build jobs). No secret is exposed to `pull_request`. |
| R4 Packaging | `pnpm package` builds installers with `--publish never`. | Outputs: NSIS and portable (win x64), DMG arm64 and x64, AppImage and DEB (linux x64), named `NecroAmp-<v>-<os>-<arch>.<ext>`. `publish` is `null`. |
| R5 Skins packaged | Built-in skins ship outside the asar. | `resources/skins/{morgul-revenant,analog-1984}/skin.json` exist in the package. |
| R6 Hardening | Fuses and ASAR integrity are enabled. | Packaged test reads fuse bytes: RunAsNode off, NODE_OPTIONS off, inspect args off, ASAR integrity on, only-load-from-ASAR on. |
| R7 Package contents | Installers exclude test and dev material. | `app.asar` has no `wasm-media-encoders`, `axe-core`, tests, fixtures, docs, `.agents`, `.kiro`, source maps. |
| R8 Packaged smoke | A packaged-executable suite runs per platform. | `pnpm test:e2e:packaged` passes on Windows x64 (11 of 11 observed locally; required in CI). macOS and Linux results are recorded in `release-metadata.json`, not required. |
| R9 Release workflow | Builds, validates and bundles; never publishes. | `release.yml` has `contents: read`, no secrets, creates no tag or Release. `validate` checks one file per installer and all SHA-256 sums, and emits `SHA256SUMS.txt`, `release-metadata.json`, release notes, dependency inventories. |
| R10 Version gate | Version, tag and notes agree. | On a tag run, tag equals `v<package.json version>` and the commit is reachable from `main`. `docs/release/RELEASE_NOTES-<version>.md` exists. |
| R11 Signing honesty | Artifacts carry only an evidenced signing label. | Windows exes report `NotSigned`. macOS is labelled ad-hoc, not notarized. Linux unsigned. No "signed" or "notarized" claim without pasted evidence. |
| R12 No update, no telemetry | The app has no auto-update or analytics. | No `electron-updater` dependency and no update-check network call. |
| R13 Offline tests | CI tests need no token or network. | Tests pass with `NECROGIT_LIVE` unset and no live GitHub call. |
| R14 Human gates | Publication and acceptance stay human. | No tag, Release or merge by an agent. No document claims a human acceptance that was not given. |
| R15 Lifecycle scripts | Build-script dependencies follow ADR 0004. | `strictDepBuilds` is true; an unlisted build script fails install. |

## Out of scope

Auto-update, signing and notarization, RPM, Snap, Flatpak, formal SBOM, provenance attestation, third-party skins, product code changes.

## Needs human decision

- Decision 10 (auto-update): omitted in ADR 0016, not confirmed.
- Decision 11 (signing, notarization): unsigned and ad-hoc, not confirmed.
- Decision 12 (Linux targets): AppImage and DEB, not confirmed.
- Builder config in `package.json` versus `electron-builder.yml` (ADR 0015).
- PK-1: packaged build honors `--remote-debugging-port`.
