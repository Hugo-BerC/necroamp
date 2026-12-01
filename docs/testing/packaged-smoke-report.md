# Packaged-executable smoke report (Block E)

Date: 2026-11-30. Branch `feature/ci-cd-packaging`. Author: qa-engineer.

## Test levels (do not conflate)

| Level | What runs | Where | Status in this report |
|---|---|---|---|
| Development-mode tests | `pnpm dev` with a Vite dev server | manual only | not covered here |
| Production-build tests | `pnpm test:e2e`: Playwright Electron mode against `out/` (unpackaged) | `tests/e2e/` | existing suite, not re-run here |
| **Packaged-executable tests** | the electron-builder output `dist/win-unpacked/NecroAmp.exe` | `tests/e2e-packaged/` | **this report** |
| Installer tests | NSIS silent install and uninstall, portable `.exe`, DMG, AppImage, DEB: static suite on the installed layout plus a liveness check | `scripts/verify-installers.mjs` | see the platform matrix below |
| Human acceptance | listening, visual judgment, real dialogs | humans only | **pending; not granted by this report** |

## How to run

```powershell
pnpm.cmd package                                   # produces dist/win-unpacked
pnpm.cmd test:e2e:packaged
$env:NECROAMP_CAPTURE_SCREENSHOTS='1'; pnpm.cmd test:e2e:packaged   # also writes docs/screenshots/packaged-*.png
```

`NECROAMP_PACKAGED_EXE` overrides the executable path. The `test:e2e:packaged` script (`playwright test -c playwright.packaged.config.ts`) is in `package.json`.

Do not run the suite while a separately launched NecroAmp is open.

## Harness design

- Playwright Electron mode cannot drive the packaged binary: the `EnableNodeCliInspectArguments` fuse is off, so `--inspect` is ignored and `_electron.launch` fails. This is the intended hardening. The harness spawns the real executable with `--remote-debugging-port=0` and attaches over CDP (`chromium.connectOverCDP`). There is no main-process handle, so assertions use the renderer, the CDP browser session, the process exit code and the files on disk.
- Isolation: the packaged app ignores `NECROAMP_E2E_USER_DATA` (by design) and, on Windows, an `APPDATA` override. Chromium's `--user-data-dir=<temp>` is honored. The launcher fails closed if `DevToolsActivePort` does not appear in the temp directory, so a run can never read or write the tester's real profile.
- Audio input: the native Open dialog cannot be stubbed without a main-process handle. Tracks enter through the app's own persisted format: `playlist.json` (`schemaVersion: 1`) is seeded in the temp profile and restored at startup. This also exercises playlist persistence restore.
- Fixtures: the existing synthetic generators (`tests/fixtures/audio`, via `tests/e2e/fixtures/skin-helpers.ts` `writeAudioFiles`) write a tagged MP3, a tagged WAV and a 60 s WAV into the OS temp dir at run time. Nothing is added to the package, and a static test asserts that no fixture or test-only encoder is in it.

## Results (Windows x64, real packaged build, 2026-11-30)

Two consecutive full runs: **11 passed, 0 failed, 0 skipped** each (about 1.0 to 1.1 min). Earlier development of the harness failed for harness reasons (wrong repo root, Electron-mode launch, `APPDATA` isolation, a race on `DevToolsActivePort`). Those were fixed in the test code. No product defect caused a failure.

| # | Test | Verifies | Result |
|---|---|---|---|
| 1 | fuses read from the binary | fuse wire bytes in `NecroAmp.exe`: RunAsNode off, cookie encryption on, NODE_OPTIONS off, inspect args off, embedded ASAR integrity on, only-load-from-ASAR on, browser V8 snapshot off, file-protocol extra privileges off | pass |
| 2 | package contents | `resources/app.asar` present and no unpacked `app/`; `resources/skins/{morgul-revenant,analog-1984}/skin.json` present; no `tests`, `fixtures`, `.agents`, `.worktrees`, `docs`, `.kiro`; `app.asar` contains no `wasm-media-encoders`, `axe-core`, `tests/fixtures`, `.agents/` | pass |
| 3 | startup | one page, on `app://renderer/`, title contains NecroAmp, no page or console error | pass |
| 4 | production configuration (renderer-observable) | no `require` or `process`, no `ipcRenderer`, bridge keys exactly `app, github, library, menu, playlist, skins, window`, version `1.0.0-beta.1` over IPC | pass |
| 5 | DevTools policy | F12 and Ctrl+Shift+I open no `devtools://` target | pass |
| 6 | built-in skin discovery and runtime switching | `skins.list()` gives foundation, morgul-revenant and analog-1984 all `ok`; switching through View to each skin reaches `data-skin-status="ready"` | pass |
| 7 | in-app menu bar | File and View present; View lists the three skins | pass |
| 8 | audio, playlist, EQ, visualizers | seeded 3-track playlist restored; Play: element unpaused, `currentTime > 0.3 s`, no media error; Equalizer heading and preamp slider visible; spectrum and then waveform canvases draw more than two colors; Pause; Next | pass |
| 9 | NecroGit workspace | opens offline (repository field visible) and closes | pass |
| 10 | shutdown | CDP `Browser.close` leads to exit code 0 within 5 s | pass |
| 11 | screenshots (opt-in) | captures each skin while playing | pass |

`contextIsolation` and `sandbox` are inferred from the absence of Node globals and of raw IPC. `getLastWebPreferences()` cannot be read without a main-process handle. The production-build suite (`smoke-security.spec.ts`) asserts those flags directly against `out/`.

## Screenshots (real packaged build, synthetic tracks only)

- `docs/screenshots/packaged-foundation.png`
- `docs/screenshots/packaged-morgul-revenant.png`
- `docs/screenshots/packaged-analog-1984.png`

## Not verified (gaps)

- **Audibility.** Automation proves the media element advances and the analyser produces data. No one listened. Human acceptance is still pending.
- **Native application menu of the packaged build.** On macOS the suite reads it and clicks View > Skin through System Events (accessibility API). On Windows and Linux the native menu is hidden behind the in-app menu bar and only the in-app menu is exercised; the native menu is covered by the production-build suite (`native-menu.spec.ts`).
- **Real native file dialogs, drag and drop, folder scan in the packaged build.**
- **NecroGit against GitHub** (sign-in, browsing). Only workspace availability was checked, offline. The status bar shows "Connected" in a fresh profile without a token. This was not investigated; a human should check the label's meaning.
- **Installer shortcuts**: Start menu and desktop shortcuts, file associations and the Gatekeeper/SmartScreen prompts are not checked. The installers themselves are exercised by `scripts/verify-installers.mjs` (see matrix).
- **Platforms**: see the platform matrix. Everything past the section "Results (Windows x64 ...)" below was written when only Windows was validated; the matrix supersedes it.

## Defects and findings

| ID | Severity | Owner | Finding | Reproduction |
|---|---|---|---|---|
| PK-1 | Low (security decision) | desktop-engineer + security-reviewer | The packaged build honors Chromium's `--remote-debugging-port`. A local process running as the same user can start NecroAmp with it and drive the renderer and the preload bridge over CDP, even though `devTools: false` and the inspect fuse is off. This harness depends on that behavior. Options: accept it and document it (same-user local attacker), or reject the switch when `app.isPackaged`, in which case this suite needs another driver. | Left open on purpose. Fixing it means changing main-process behavior (product frozen) and replacing this harness. Needs a human security decision before release. | `dist\win-unpacked\NecroAmp.exe --remote-debugging-port=0`, then the printed `ws://` endpoint accepts `connectOverCDP` (test 3) |
| PK-2 | Info | desktop-engineer | The packaged build honors `--user-data-dir`, which is standard Chromium behavior. The harness relies on it for isolation. Record it alongside the PK-1 decision. | Left on purpose. Standard Chromium behavior, no product change. | test fixture `launch.ts` |
| PK-3 | Info (tooling) | resolved | `test:e2e:packaged` script added to `package.json`; `playwright.packaged.config.ts` added to `tsconfig.tests.json` `include`; `test-results-packaged/` was already in `.gitignore`. | n/a |

No functional product defect was found in the packaged Windows x64 build within the scope above.
## Re-run after icon embedding (2026-11-30)
- Rebuilt with `pnpm.cmd package` (electron-vite build and electron-builder, win x64: NSIS, portable, `win-unpacked`) from the branch head with the generated icons.
- The associated icon of `dist/win-unpacked/NecroAmp.exe` differs from the stock `electron.exe` icon (PNG hash comparison of the extracted 32x32 icon). Visual quality of the icon was not judged.
- `pnpm.cmd test:e2e:packaged`: **11 passed, 0 failed, 0 skipped** (1.6 min).
- `app.asar` inspected with `@electron/asar` 3.4.1 `list`: 333 entries, containing only `out/main`, `out/preload`, `out/renderer`, `package.json` and `node_modules/zod`. A search for `wasm-media`, `tests`, `fixture`, `__fixtures__`, `docs`, `.agents`, `.kiro`, `axe-core`, `.map` and `.d.` found no match. The `files` allow-list already excludes all of these, so no extra negative patterns were added.

## Platform matrix (FEAT-002, GitHub Actions, 2026-11-30)

Workflow: `.github/workflows/release.yml` job `build` (matrix). Packaged tests: `tests/e2e-packaged`. The shipped build gets the static, switch-guard and tamper tests. The harness build (`pnpm package:harness`, same code, fuses and asar settings plus `necroampTestHarness` in `app.asar/package.json`) gets the runtime tests. Installers come from `scripts/verify-installers.mjs`.

| Platform | Runner | Smoke suite (run 46511597029) | Installer verification | Tamper test | Not automated |
|---|---|---|---|---|---|
| win-x64 | windows-2025 | 18 passed, 1 skipped (opt-in screenshots) | NSIS silent install, static suite on the installed dir, liveness, silent uninstall, portable liveness (6 checks) | tamper refused, control alive | SmartScreen, shortcuts |
| mac-arm64 | macos-15 | 18 passed, 1 skipped | DMG mounted, app copied, static suite, liveness (4 checks) | tamper refused, control alive | Gatekeeper (ad-hoc signed, not notarized) |
| mac-x64 | macos-15-intel | 18 passed, 1 skipped | same as mac-arm64 | tamper refused, control alive | Gatekeeper |
| linux-x64 | ubuntu-24.04 | 17 passed, 2 skipped (tamper on Linux, opt-in screenshots) | DEB control fields, payload, icons, desktop entry; AppImage extracted, static suite, liveness under xvfb (8 checks) | skipped: Electron does not enforce ASAR integrity on Linux (official docs); control alive | package manager install of the DEB |

Runs on head `0c36dac` (smoke not yet required): Release build `46508767871` attempt 1 and attempt 2 (`gh run rerun`) both green on all four jobs, CI `46508767807` green. Required flip at `4ccd636`: Release build `46511597029` green with `smoke_required=true` on all four platforms (`smoke-<id>.txt`: smoke_outcome=success, installers_outcome=success), CI `46511596892` green. Earlier diagnostic runs: `46502648262` and `46505354757` (macOS runtime failures: no in-app menu bar on macOS, and the renderer ignores a bare `skins.setActive`), fixed by driving the native menu through System Events.

Findings: the macOS tamper test requires the header hash in `Info.plist` `ElectronAsarIntegrity` to equal the SHA-256 of the real `app.asar` header (tested on both mac jobs); on Windows the same hash is found in the exe resource (tested). Linux behavior comes from https://www.electronjs.org/docs/latest/tutorial/asar-integrity (macOS >= 16, Windows >= 30 only). The tamper test flips one hex digit of a per-file hash inside the asar JSON header, so only the integrity check can reject the copy. No product defect was found.
