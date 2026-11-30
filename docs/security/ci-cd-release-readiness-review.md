# Security and release readiness review: CI/CD and packaging (PR #12)

Branch `feature/ci-cd-packaging`, version 1.0.0-beta.1. Reviewer: security-reviewer (independent, read-only). Authority: `tech.md` (Electron architecture and security, Fuses, CI/CD), `product.md` principles 1 to 6, `structure.md` open decisions 3, 10 and 11. This revision supersedes an earlier draft that requested changes. Its RR-3 (missing `SECURITY.md`) and the RR-2 wording problem are closed in the current tree, and its RR-4 is mitigated, so the ratings below changed.

Evidence labels: VERIFIED (read in source, config, logs or built output), DOCUMENTED (stated only in a repository document), ASSUMED (not checkable here).

## Method and limits

- I read `package.json` (`build` block, scripts), `electron.vite.config.ts`, `.github/workflows/{release,kiro-review}.yml`, `src/main/**` security code, `tests/e2e-packaged/packaged-smoke.spec.ts`, `SECURITY.md`, `README.md`, `docs/release/*`, `docs/adr/0015-packaging-configuration.md` and the local build logs.
- I did not re-run any suite. The coder's record (`docs/release/final-gate-validation.md`: typecheck, lint, format, 2582 unit tests, build, 131 e2e, `pnpm audit --audit-level high` exit 0, `--prod` clean) is DOCUMENTED. The two moderate `minimatch` advisories are dev tooling below the CI threshold and are not a finding.
- I have no shell. The real `dist/win-unpacked/resources/app.asar` header is one long line and I could read only its first ~30,000 characters. That slice shows `node_modules/zod` with per-file SHA-256 integrity blocks and nothing unexpected. The remainder is covered by the `files` allow-list, the `out/` tree (`main`, `preload`, `renderer`, no `.map`), the top level of `dist/win-unpacked/resources` (`app.asar`, `elevate.exe`, `skins/` only) and the packaged smoke test, which reads the whole asar and asserts `wasm-media-encoders`, `axe-core`, `tests/fixtures` and `.agents/` are absent. Full ASAR enumeration is PARTIALLY VERIFIED.
- Electron platform support statements are ASSUMED (electronjs.org was not fetched in this run).

## Summary

No High and no Medium finding. The Electron runtime hardening, the fuse set, the ASAR contents, the CI pinning and the credential store match `tech.md`. Three Low findings and one Info remain, all disclosed in `SECURITY.md` or the release notes except where noted.

## Findings (by severity)

| ID | Severity | Location | Evidence | Fix | Owner |
|---|---|---|---|---|---|
| RR-1 | Low | `release.yml` `matrix.smoke_required: false` for mac and Linux, `tests/e2e-packaged/packaged-smoke.spec.ts` static tests, `docs/release/known-limitations.md` | The fuse and package-content tests read Windows and Linux layouts. On both macOS jobs they failed (fuse offset -1), and the job is non-blocking, so both DMGs enter the bundle without automated proof of fuses or contents (DOCUMENTED, CI run 46457758609). Mitigation: electron-builder logged "executing @electron/fuses" and "updating asar integrity executable resource" for Windows (VERIFIED, `package-run.log`), the same config drives all platforms, `SECURITY.md` and the release notes disclose the gap, and `release.yml` never publishes. Not exploitable beyond a same-user attacker. | Before tagging, adapt the static tests to the macOS bundle (fuse sentinel in the Electron Framework binary, assets under `Contents/Resources`) and make that static step required. Hand-launch one DMG, the DEB and the AppImage. | qa-engineer, release-engineer |
| RR-2 | Low | `package.json` `build.electronFuses`, tests | The fuse bit and the embedded digest step are VERIFIED for Windows. No test corrupts `app.asar` and expects a refusal to start, so the behavior is unproven. README, `SECURITY.md` and the release notes now state integrity is Windows and macOS only and for `app.asar` only, so no overclaim remains. Skins in `resources/skins` are outside integrity (VERIFIED), and are data validated by the loader. | Add a Windows packaged test that flips one byte of a copied `app.asar` and asserts the app does not open a window. | qa-engineer |
| RR-3 | Low | `.github/workflows/kiro-review.yml` "Install Kiro CLI" | `curl -fsSL https://cli.kiro.dev/install \| bash` runs an unpinned, unchecksummed script (VERIFIED). The secret is reached only by the next step. Controls now present: `workflow_dispatch` only, `if: github.ref == 'refs/heads/main'`, `environment: kiro-review`, `contents: read`, `persist-credentials: false`. That the environment holds required reviewers and the secret is not a repository secret is ASSUMED (a file comment asserts it). The workflow is optional and not part of release gating. | Pin a CLI release and verify its checksum, or keep the workflow disabled for release. Confirm the environment settings in the repository UI. | release-engineer, human |
| RR-4 | Low | packaged build; backlog PK-1, PK-2, NG-03, F-3 | `--remote-debugging-port` and `--user-data-dir` work in the packaged build and the packaged harness depends on the first (DOCUMENTED). A same-user process can drive the renderer bridge though `devTools: false`. `NECROAMP_GITHUB_CLIENT_ID` overrides the client ID in packaged builds. This is a client ID, not a secret. `SECURITY.md` records the same-user risk. | Human decision in an ADR: accept as same-user risk or reject `--remote-debugging-*` when `app.isPackaged`. I do not close this gate (`kiroween.md` rule 11). | desktop-engineer, human |
| RR-5 | Info | `build.mac` (`hardenedRuntime: false`, `identity: "-"`), `build.win` | Unsigned or ad-hoc signed builds are accepted for the beta in `docs/release/signing-assessment.md` and disclosed in `SECURITY.md`. Open decision 11 stays open. | None for the beta. Enable hardened runtime and notarization when a Developer ID exists. | release-engineer, human |

## Checked and accepted (no finding)

| Area | Result | Evidence |
|---|---|---|
| Fuses | `runAsNode`, NODE_OPTIONS and inspect-argument fuses off. Cookie encryption, embedded ASAR integrity and only-load-from-asar on. V8 snapshot and file-protocol privileges off. The test reads the bytes from `NecroAmp.exe` and expects exactly this set. | `package.json`, smoke test 1 (VERIFIED, Windows). |
| ASAR contents | `asar: true`. `files` is an allow-list (`out/**`, `package.json`, `zod` only), excludes `*.map` and `.d.ts`. No `resources/app/`. `docs`, `tests`, `.agents`, `.kiro`, `.worktrees` absent. Other runtime packages are bundled into `out/` (`externalizeDeps`). | `package.json`, `electron.vite.config.ts`, resources listing, smoke test 2. |
| Skins outside the asar | `extraResources` copies `skins/` to `resources/skins`, matching `resolveSkinRoots`. Each skin keeps its `LICENSE-ASSETS.md`. | `package.json`, ADR 0015. |
| Sandbox and window flags | `contextIsolation`, `sandbox`, `webSecurity` true. `nodeIntegration`, `webviewTag`, `allowRunningInsecureContent`, worker and subframe Node off. No `--no-sandbox` in `src/` or `build.linux`. | `window-options.ts`. |
| DevTools | `devTools: false` when packaged. Reload and toggle-DevTools menu roles only in a development run. F12 and Ctrl+Shift+I leave no `devtools://` target. | `window-options.ts`, `app-menu.ts`, smoke test. |
| Dev-only switches | `ELECTRON_RENDERER_URL` ignored when packaged. `NECROAMP_E2E_USER_DATA` returns `ignored: PACKAGED`. | `load-target.ts`, `user-data-override.ts`, `index.ts`. |
| Protocols | `app` and `media` registered through `registerSchemesAsPrivileged`, no `bypassCSP`. `app://` sends CSP, `nosniff`, `no-store`. SVG from `media://skin` carries `default-src 'none'; sandbox`. | `app-protocol.ts`, `media-handler.ts`. |
| CSP | Production: `default-src 'none'`, `script-src 'self'`, `style-src 'self'`, `connect-src 'none'`, `object-src`, `frame-src`, `worker-src` none, no `unsafe-eval`. The development policy is a separate code path and is installed only in development. | `csp.ts`. |
| IPC | `registerHandler` is the only `ipcMain.handle` caller. Per call: sender check (top frame, registered window, trusted origin), Zod request parse, handler, Zod response parse, no payload echo. The preload exposes seven frozen namespaces and no `ipcRenderer`. | `register-handler.ts`, `sender-validation.ts`, smoke test 4. |
| Navigation | `will-navigate`, `will-redirect`, `will-frame-navigate` guarded, `setWindowOpenHandler` denies. The only `shell.openExternal` call site is allow-listed and `https:` only. | `navigation-guards.ts`, `system-browser.ts`. |
| Credential storage | Token only as `safeStorage` ciphertext (async API), no plaintext file, no `setUsePlainTextEncryption`. Weak or missing backends mean session-only memory. GitHub traffic uses a separate in-memory session. Open decision 3 is implemented as ADR 0001. | `github-token-store.ts`, `index.ts`. Not run by me. |
| Third-party skins | Only the built-in root is enabled, with no archive import and no `.wsz`. Manifest, assets, SVG allow-list and symlink confinement are enforced in main. SK-02, SK-03, SK-04, SK-06, SK-07 and the layout fit checks remain mandatory before any third-party root (`skin-engine-delivery-report.md`). Principle 5 holds. A skin dropped into a user-writable `resources/skins` still passes the same validators. | `skin-roots.ts`, `svg-safety.ts`. |
| CI and release workflow | `contents: read` only, full-SHA pins, `persist-credentials: false`, no `pull_request_target`, no `schedule`, no secrets in `release.yml`. It builds, checksums and bundles, and never tags or publishes. Tag builds must match `package.json` and descend from `main`. Artifact checks require exactly one file per expected name. | `release.yml`. Pin validity against upstream is ASSUMED. |
| Packaging scripts and auto-update | `package` is `electron-vite build && electron-builder --publish never`, `publish: null`, no `electron-updater` (open decision 10 stays "omitted"). `strictDepBuilds` is documented in the earlier draft. I did not re-read `pnpm-workspace.yaml` or `.npmrc` in this pass (ASSUMED unchanged). | `package.json`. |

## Unreviewed areas

- Complete `app.asar` enumeration beyond the header slice, and any installer, uninstaller or portable-exe behavior.
- macOS and Linux build output and runtime, including AppImage on restricted user-namespace hosts.
- `.npmrc`, `pnpm-workspace.yaml` (not re-read), action SHAs against upstream, GitHub environment settings.
- Renderer React tree, GitHub client logic and Markdown sanitization (covered by `necrogit-security-review.md`). Unrelated Low and Info findings were not reopened.

## Decision

No High or Medium finding is open. Approved for this PR. RR-1 and RR-2 are recommended before a release tag. RR-4 needs a human decision.

No source modified.
