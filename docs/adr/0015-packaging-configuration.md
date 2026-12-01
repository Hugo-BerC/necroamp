# ADR 0015: Packaging configuration (builder config, skins, fuses, Linux targets)

- Status: Proposed. No human confirmation. Open decision 12 (Linux targets) needs human decision.
- Related: ADR 0002, 0003, 0004, 0009; `docs/release/signing-assessment.md`; `docs/testing/packaged-smoke-report.md`; `.kiro/specs/ci-cd-packaging/`

## Context

`tech.md` requires Electron Builder and an `electron-builder.yml`. The beta needs installers for Windows, macOS and Linux with no hosted infrastructure. Skins are resolved from `process.resourcesPath/skins` when packaged (SK-09). Fuses, ASAR integrity and `realpath` on the ASAR layout were deferred to packaging (F-7, V-4).

## Decisions

1. **Builder config location.** The config is the `build` block of `package.json`. `electron-builder.yml` does not exist (verified in the working tree). electron-builder ignores `build` when both exist, so one source only. Moving it to YAML is a single change owned by the orchestrator or desktop-engineer. **Needs human decision** whether `structure.md` and `tech.md` (which name the YAML file) are amended or the block is moved.
2. **`publish: null` and `--publish never`.** The `package` script is `electron-vite build && electron-builder --publish never`. Builder cannot publish from CI or locally. Publication stays a human step (kiroween rule 13).
3. **Skins as `extraResources`.** `skins/` is copied to `resources/skins`, outside `app.asar`. It matches `resolveSkinRoots` and keeps each skin's `LICENSE-ASSETS.md` with its assets. Third-party skin roots stay disabled.
4. **Fuses and ASAR.** `runAsNode` off, cookie encryption on, `NODE_OPTIONS` off, inspect args off, embedded ASAR integrity on, only-load-from-ASAR on, browser V8 snapshot off, file-protocol extra privileges off, `resetAdHocDarwinSignature` on. `asar: true`. `files` is an allow-list (`out/**`, `package.json`, `node_modules/zod/**`), so test tools, fixtures, docs, `.agents` and `.kiro` are excluded by omission. The packaged asar had 333 entries and no `wasm-media-encoders`, `axe-core`, tests or docs (packaged smoke report).
5. **Linux targets: AppImage and DEB, x64 only.** RPM, Snap and Flatpak are not built.
6. **macOS: ad-hoc signed, not notarized.** `identity: "-"`, `hardenedRuntime: false`, `notarize: false`, arm64 and x64 DMGs. Windows and Linux are unsigned. Labels follow `signing-assessment.md`; a label upgrade needs pasted evidence.
7. **No bundled installer-time network access.** Dependencies with build scripts stay governed by ADR 0004 (`npmRebuild: false`).

## Options considered

| Topic | Options | Choice and reason |
|---|---|---|
| Config location | `package.json` `build` / `electron-builder.yml` | Inline now (exists, tested). YAML matches steering. Reversible. |
| Skins | inside asar / `extraResources` | `extraResources`: matches the loader, license files stay readable, no asar-path `realpath` for skins. |
| Linux | AppImage + DEB / add RPM, Snap, Flatpak | AppImage + DEB: two CI-testable formats, no store accounts. Others add runners and review cost. |
| macOS | ad-hoc / unsigned / Developer ID | Ad-hoc: arm64 refuses unsigned code. Developer ID needs a paid account (decision 11). |

## Consequences

- AppImage may fail to start on systems that restrict unprivileged user namespaces; the DEB sets up the sandbox helper. `--no-sandbox` is never recommended. Linux behavior is not human-verified.
- Linux without a Secret Service keyring cannot persist a GitHub token (ADR 0001). Release notes must say so.
- macOS needs the user to approve the first launch through the OS prompt. Windows shows SmartScreen "Unknown publisher".
- Not verified: mac packaged static tests fail on the win/linux layout assumption (see backlog PK-4). Installer install/uninstall tests are not automated.
- F-3 (TOCTOU in `app://`) still needs reassessment before public release.
