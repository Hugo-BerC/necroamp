# Decision summary D4: ADR 0011, 0012, 0013, 0014, 0017 and 0018

> **Status of D4: pending.** The statuses of ADR 0011, 0012, 0013, 0014, 0017 and 0018 are unchanged by this document. Only a human closes the D4 gate. Nothing here records an acceptance.

Author of the analysis: necro-architect. Worktree: `.worktrees/pre-release-hardening`. No ADR file was modified.

Method: each ADR was read and its claims were checked against `src/main/github/**`, `src/main/window/github-net-session.ts`, `src/main/lifecycle/*`, `src/main/credentials/*`, `src/main/index.ts`, `electron.vite.config.ts`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `eslint.config.mjs`, `tests/static/*`, `.github/workflows/{release,ci,kiro-review}.yml` and the renderer shell.

No tests or builds were run. "Verified" means the code or configuration was read. Behavior claims such as the PK-1 measurement and the live sign-in were not re-run.

## Summary

| ADR | Verdict | Main reason |
|---|---|---|
| 0011 Octokit vs fetch | **Accept** | The implementation matches it. Recording the T0 evidence in a short addendum is recommended. |
| 0012 Device flow and token lifecycle | **Accept with amendment** | Implementation matches. Item 1 and the status line are stale. Several GitHub behaviors remain unverified assumptions. |
| 0013 Main-process service, transport, IPC | **Accept with amendment** | The design is implemented. The API path allow-list is wider than the ADR's intent, and the text lags the implementation. |
| 0014 Workspace layout | **Accept with amendment** | Implemented as designed. One follow-up from its own Consequences section is not done: the visualizer keeps animating while the player grid is hidden. |
| 0017 Release hardening | **Accept with amendment** | The controls exist and work as described. The ADR text is stale in several places (switch list, versions, overrides, item 5). |
| 0018 Client ID at build time | **Accept with amendment, together with 0017** | Implemented and consistent with the release workflow. It has a formatting defect and a few wording inconsistencies. |

Suggested acceptance order: 0011, 0012, 0013 and 0014 in any order, then 0017 and 0018 together. Accepting 0018 supersedes 0017 item 5 and 0012 item 1 on the client-ID source, so those two should carry a pointer.

---

## ADR 0011: GitHub REST client, narrow Octokit vs plain fetch

### Explanation
NecroGit needs about ten read-only GitHub calls. The ADR chooses a small slice of Octokit, `@octokit/request`, whose `fetch` function is replaced by the app's own guarded transport. The library never touches the network itself. It has no retry or throttle plugins, and Zod, not Octokit types, decides what the data looks like. If the package can't be bundled or can't use the custom fetch, the fallback is hand-written `fetch` behind the same interface. That fallback would depart from the stack table in `tech.md`, so it needs a steering change.

### Check against the code
- `package.json` has `@octokit/request` pinned at `10.0.19` as a runtime dependency. The ADR chose no version, as `tech.md` requires.
- `electron.vite.config.ts` bundles it into the CommonJS main output (`externalizeDeps: { exclude: ['music-metadata', '@octokit/request'] }`). The comment says the package is ESM-only. That confirms the ADR's ASSUMED claim and passes gate T0(b).
- `createGuardedTransport(...).fetchWith(limits)` returns a function shaped for Octokit's `request.fetch`, and it carries the abort signal. That supports T0(c).
- T0(a), the license record, and T0(d), the bundle-size measurement, were not verified. No record of either was found in the ADR.
- `pnpm-workspace.yaml` still uses `strictDepBuilds`. Only `esbuild@0.28.2` is allowed to run a build script.

### Implications
- All GitHub HTTP is forced through one module.
- The renderer stays free of any network client.
- The `GithubApiClient` interface can be swapped to plain `fetch` later by changing one file.

### Risks
- Low. The ADR's "ASSUMED" markers have been confirmed by implementation, but the ADR still says they are not.
- If the `@octokit/request` bundle size is unmeasured, it remains an unrecorded cost.

### Recommended decision: accept
- Optional addendum, non-blocking: the T0 outcomes (license, bundle size, `request.fetch` hook confirmed).
- Optional addendum, non-blocking: update the "Context" paragraph that says Octokit is assumed ESM-only.

---

## ADR 0012: Optional GitHub sign-in, device flow and token lifecycle

### Explanation
Sign-in is optional and only raises rate limits and reaches private repositories. It uses a GitHub App with device flow: the app shows a code, the user types it on `github.com/login/device`, and the app polls for a token. No client secret exists in the app. The token lives only in the main process. It is stored encrypted via `safeStorage` when the OS has a real secret store (ADR 0001), otherwise only in memory. When the token expires or a call returns 401, the app drops it and falls back to anonymous browsing. Sign-out clears memory, the stored file and the authenticated cache. There is no refresh token and no server-side revocation.

### Check against the code
- `device-flow.ts` validates `verification_uri` as the literal `https://github.com/login/device`. It bounds `expires_in` and `interval`. It handles `authorization_pending`, `slow_down` (adds 5 s), `expired_token` and `access_denied`.
- `errors.ts` and `github-service.ts` map a 401 on an authenticated call to `AUTH_EXPIRED` and call `auth.markExpired()`. The code contains no refresh path.
- `github-token-store.ts` writes ciphertext only, and the persistence check fails closed on Linux for `basic_text` and `unknown` backends. It rejects blobs over 16 KiB, validates with a strict Zod schema, and drops unreadable data.
- `index.ts` writes the file with mode `0o600`. That mode is ignored on Windows, where the user-data directory ACL applies. The ADR does not say this.
- `clientIdEnv` hides `NECROAMP_GITHUB_CLIENT_ID` in packaged builds (NG-03).
- The transport removes the `authorization` header for any host other than `api.github.com`. This extra control is not mentioned in the ADR.
- The "avatar-free profile" claim and the cache-partition purge on sign-out were not verified in detail.

### Implications
- Private repository access depends on the maintainer's App registration and on users installing the App on the target repository.
- Sessions on expiring tokens end in re-authentication.
- Linux without a keyring is session-only.

### Risks
1. **Stale text.** The status line says "no earlier ADR records the choice" and that a "committed constant file left empty" holds the ID (item 1). Both are outdated. ADR 0018 replaces the constant-file mechanism with a build-time define, and the App is now registered.
2. **Unverified GitHub assumptions remain.** No recorded verification was found for these: refresh needs the client secret; revocation needs the client secret; the default token expiry is about 8 hours; the App's token-expiration setting. The hardening plan lists "Whether the GitHub App has token expiration enabled" as an unverified maintainer check. Real sign-in was observed only partly. The ADR leans on these assumptions for UX text, not for security.
3. **Cache isolation (item 8) and sign-out purge** are design claims that were not traced end to end.

### Recommended decision: accept with amendment
- Replace the status line.
- Mark item 1 as superseded by ADR 0018 once that is accepted.
- Keep the ASSUMED list, with the real-account checklist as an open human action.
- Optionally note the Windows `0o600` limitation.

---

## ADR 0013: NecroGit main-process service, guarded transport and narrow IPC

### Explanation
All GitHub traffic must leave from the main process through one module. That module allows only a short list of destinations, applies timeouts, cancellation and size caps, keeps a small in-memory cache, and tracks rate limits. It never retries by itself. The renderer sends structured values such as `owner`, `repo`, `ref` and `path`, never URLs. Main builds every URL after validation. Errors are a fixed set of codes with no upstream text. GitHub traffic runs in a dedicated in-memory Electron session so it shares no cookies or storage with the default session that serves `app://` and `media://`.

### Check against the code
- Option C is implemented. `index.ts` calls `session.fromPartition(GITHUB_NET_PARTITION)`, where the partition is `'necrogit-net'` with no `persist:` prefix. It installs permission handlers on it and passes `createSessionFetch(netSession)` to the service. `createSessionFetch` sends `credentials: 'omit'`. The ADR says "option C with A as fallback", and C is what shipped.
- `destinations.ts` is pure and total. It requires https, no userinfo, default port, and: `api.github.com` GET only on listed path prefixes; `github.com` POST only on the two device-flow paths, with no query or hash.
- `guarded-transport.ts` implements manual redirects (at most one, and only to an allow-listed destination), timeout and caller abort, and a capped body read covering both a declared `content-length` and streaming. Network failures map to `OFFLINE`, and the fixed `TransportError` codes carry no URL text.
- The cache is bounded (`GITHUB_LIMITS.cacheMaxEntries` and `cacheMaxBytes`), LRU, with a TTL per entry and conditional requests support. The exact numbers in `limits.ts` were not read.
- The static policy exemption exists in `tests/static/main-preload-policy.test.ts`. It strips `fetch(` only for `src/main/github/transport/` and for any file whose path matches `.*net-session`, plus any file containing `github-net-session`. The `importsNet` ban on `net`, `http`, `https`, `undici` is not relaxed. ESLint still forbids network modules in main.

### Implications
- There is one reviewable choke point for network access and one narrow exemption.
- Offline stale data is possible without a disk cache.
- The IPC surface grows. The ADR requires a contract change note and a security review for that.

### Risks
1. **The API path allow-list is broader than the ADR's wording.** In `destinations.ts`, the prefix `/user` also matches `/user/…` (any subpath), and `/repos/` matches anything beneath it. The ADR says "the path prefixes the endpoint table uses". With a read-only App token these paths are GET-only and limited by the App's permissions, so the exposure is small. But a bug in main URL building could reach unintended endpoints, such as `/user/emails` or `/repos/o/r/actions/secrets` if permitted. Consider tightening to the exact endpoint patterns, or documenting this as accepted.
2. **The static exemption regex is loose.** `.*net-session` matches any path containing that text, not one named file. This is a test-quality issue, not a runtime one.
3. **Open decision 13 (github.com device-flow endpoints) remains "needs human decision"**, because the narrow second host entry is only needed for sign-in.
4. **ADR text lags the code.** It describes option C as "default, with A as fallback". It does not say that option C shipped, that `session.fetch` was confirmed, or that auth headers are stripped for non-API hosts.
5. **External link wrapper (item 10).** Main enforcing "https only, host confirm outside github.com" was not verified. `index.ts` does create an external-link opener with a host-confirm dialog, which is consistent with the ADR.

### Recommended decision: accept with amendment
- Record option C as implemented.
- Either tighten the path allow-list to the specific endpoints or write down the breadth as accepted.
- Narrow the static-test exemption to named files.
- Keep the github.com device-flow host as an explicit human confirmation.

---

## ADR 0014: NecroGit as a shell-level workspace

### Explanation
Instead of changing the skin format or opening a second window, NecroGit appears as a view that replaces the player grid. The `github` region in each skin stays as a small launcher card. The player stays mounted, so audio, state and timers are untouched. A mini-player strip (previous, play or pause, next, title, progress) stays visible. NecroGit state lives in a store above the skin provider, so it survives skin changes and closing the workspace.

### Check against the code
- `app-shell.tsx` creates a workspace store and a NecroGit store above the skin provider (comment: "a skin change keeps both"). `Ctrl/Cmd+Shift+G` and a menu item toggle the workspace. Focus returns to the launcher when it closes.
- In necrogit mode the shell renders `<NecrogitWorkspace />` plus `<MiniPlayer />`. `app-shell.module.css` applies `display: none` to the player `main`, with a comment citing ADR 0014. This is stronger than the ADR's `hidden/inert`, since it also removes the grid from the tab order and accessibility tree.
- `src/renderer/stores/necrogit-store.ts` states it holds no token or client ID.
- No skin manifest change was needed.
- The 900 / 600 px breakpoints were not verified.

### Implications
- Skins are unaffected, and art-director work is optional polish.
- The audio graph is untouched by opening or closing NecroGit.

### Risks
1. **The visualizer is not paused when the grid is hidden.** The ADR's Consequences require frontend-engineer to verify that existing hidden handling applies to an inert grid. The loop in `renderer/audio/visual-loop.ts` pauses on `document.hidden` and when playback is not `playing`. It does not look at workspace mode or element visibility. So with NecroGit open and music playing, the `requestAnimationFrame` loop still runs and reads the analyser every frame for a canvas nobody sees. This is a CPU and battery cost, not a correctness or security defect. It conflicts with the spirit of the `tech.md` rule "pause when hidden".
2. **Hidden `main` still holds memory and timers.** The ADR already accepts this.
3. **Open decision 16 (single window)** remains compatible, since ADR 0005 chose single window for this phase.

### Recommended decision: accept with amendment
- Add a follow-up task (owner: frontend-engineer): pause the visual loop when the workspace mode is `necrogit`, and add a test.
- Change the ADR wording from `hidden/inert` to the implemented `display: none`.
- Acceptance does not need to wait for the follow-up if the CPU cost is accepted for the beta.

---

## ADR 0017: Release hardening (PK-1, PK-2, NG-03, F-3, harness build)

### Explanation
- **Switch guard (PK-1).** A packaged app exits with code 78 if started with a debugging or sandbox-weakening switch such as `--remote-debugging-port`.
- **Harness build.** Runtime tests need a debugging port, so a second build, identical except for one `package.json` field inside `app.asar`, allows those switches. The field is read from the integrity-checked archive, not from argv or environment, so an attacker cannot forge it.
- **`--user-data-dir` (PK-2).** It stays allowed, since it only moves the invoking user's own data.
- **Client-ID environment variable (NG-03).** It is ignored in packaged builds.
- **`app://` file race (F-3).** It is accepted for packaged builds, where files sit in an archive.
- **Dependencies.** A pnpm override for a `minimatch` advisory.
- **Kiro CLI install.** It is now downloaded, hash-checked, then run, with no `curl | bash`.

### Check against the code and CI
- `switch-policy.ts` is pure and total. It handles `--name`, `--name=value`, and a bare `--` terminator. `index.ts` evaluates it right after `app.setName`, logs only switch names, and calls `app.exit(78)`.
- `build-flags.ts` reads `necroampTestHarness` from `package.json` in the app path, and returns false on any error.
- `package.json` defines `package:harness` with `-c.extraMetadata.necroampTestHarness=true`, an output directory `dist-harness`, and the same fuses as the shipped build.
- Fuses: `runAsNode: false`, `enableNodeOptionsEnvironmentVariable: false`, `enableNodeCliInspectArguments: false`, `enableEmbeddedAsarIntegrityValidation: true`, `onlyLoadAppFromAsar: true`.
- `release.yml` collects only `dist/*.exe|dmg|AppImage|deb` into the bundle. `dist-harness` is never uploaded, matching the ADR.
- `kiro-review.yml` downloads to a file, verifies a committed SHA-256 and runs it with a pinned version. This matches item 8.
- `pnpm-workspace.yaml` carries the `minimatch@>=7.0.0 <11.0.1` override to `11.0.9`, and the lockfile resolves `minimatch@11.0.9`.

### Where the ADR text no longer matches the code
1. **The switch list is outdated.** The ADR lists 15 switches. `switch-policy.ts` has 28, including `--ignore-certificate-errors`, `--host-rules`, `--host-resolver-rules`, `--disable-setuid-sandbox`, `--no-zygote`, `--renderer-cmd-prefix` and others. It also normalizes the `-name` and `/name` forms (comment cites SEC-RC-01). The ADR describes only the `--` forms.
2. **electron-builder version.** The ADR says 26.18.1. `package.json` and the lockfile have 26.18.0. The `pnpm-workspace.yaml` comment also says 26.18.0 is the latest release.
3. **More than one override.** The workspace file also overrides `cross-spawn` (to 7.1.2) and `tar` (to 8.0.5). Both have comments and a separate doc for `tar`. The ADR describes only `minimatch`.
4. **Item 5 is stale.** It says `BUILT_IN_CLIENT_ID` stays empty. It carries an addendum, but the real source is now the build-time constant (ADR 0018).
5. **"Before every other startup side effect" is slightly overstated.** `app.exit(78)` follows the guard, but the file continues to evaluate `resolveUserDataOverride` and `resolveLoadTarget` at module level. In a packaged build the override is inert (it only logs `userdata.override_ignored`), and the later setup is gated by `!switchRejected`. No harmful effect was found, but the guarantee is "no window, no app state", not "nothing runs".

### Implications
- Packaged builds can't be driven through the debugging port.
- Runtime tests depend on the harness build, which must never ship.
- A change to the Kiro install script breaks the optional workflow until a maintainer re-reviews it.

### Risks
- **Residual exposure window.** The ADR admits Chromium may bind the port before main JavaScript runs, so the guard reduces exposure but doesn't prove the port is never open. The measurement is Windows x64 only. macOS and Linux are untested for this.
- **Harness leakage.** A mistake in release collection could ship the harness build. The packaged test asserts the flag is absent from the shipped `app.asar`. `release.yml` collects only `dist/`.
- **Switches not covered.** For example `--proxy-server` and `--disable-features`. Their risk is lower, since TLS errors are blocked by `--ignore-certificate-errors`.
- **ASAR integrity** is validated on Windows and macOS only. The ADR says so, and F-3's acceptance relies on it. Linux gets no integrity check.

### Recommended decision: accept with amendment
- Update items 1 and 7, correct the version, and add a pointer from item 5 to ADR 0018.
- Optionally document the Linux integrity gap and the Windows/macOS-only measurement.
- The substance (switch guard, harness model, accepted residuals) is sound.

---

## ADR 0018 (Proposed): Official GitHub App client ID as build-time configuration

### Explanation
The client ID was a literal in `config.ts`. The ADR moves it out of source. The release workflow passes it as an Actions Secret named `NECROAMP_GITHUB_CLIENT_ID`. `electron-vite` injects it as a build-time constant into the main bundle only. Local and fork builds succeed without it and show sign-in as "not configured". An official release build (tag push) fails if the value is missing or malformed. The ADR is explicit that this is not secrecy: the ID is public and visible in the shipped binary and in the device-code request. Its aim is a clean source tree and an App that can be replaced without editing source. History is not rewritten.

### Check against the code and CI
- `client-id-build.ts` defines `CLIENT_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/` and `resolveBuildClientId`. It fails on an empty value only when `releaseBuild` is true, fails on a malformed value always, and never echoes the value in a message.
- `electron.vite.config.ts` calls it with `NECROAMP_RELEASE_BUILD === 'true'`. It throws on error, warns otherwise, and uses `define: { __NECROAMP_GITHUB_CLIENT_ID__: ... }` in the **main** build only. The renderer and preload builds get no constant.
- `config.ts` reads the constant, reuses the same pattern, and keeps `clientIdEnv` ignoring the environment when packaged. `build-constants.d.ts` exists for the typing.
- `release.yml` sets `NECROAMP_RELEASE_BUILD` and passes the secret on `push` events only, in the two build steps (package and harness) only. `pull_request` and `workflow_dispatch` runs pass an empty value. There is no `pull_request_target` trigger, and the reproducibility job gets no secret. Tag builds use no package cache. Top-level `permissions` is `contents: read`.
- `docs/engineering/github-client-id.example` exists with a fictitious value (`Iv23liExampleOnly0000`).
- A search for real-looking IDs in the worktree found only fictitious test and example values, plus the plan's example. Git history was not checked. That is the delegated A0 scan.

### Implications
- A maintainer must create the repository Secret before tagging. Without it the release run fails before packaging.
- Fork and local builds work without it.
- Two builds from one commit differ only if the ID differs, which is by design.

### Risks and defects
1. **Formatting defect.** In "Decision" item 6, the sentence "…never the value." runs straight into "7. **Never `pull_request_target`.**" on one line. Item 7 is not rendered as a list entry.
2. **Wording inconsistency.** Item 3 says "one pure shared function". The code is in `src/main/github/client-id-build.ts` and imported by `electron.vite.config.ts`, so it is not under `src/shared/`. Either fix the wording or accept the location. The location is fine under steering, since the build tool imports main code, but "shared" is wrong.
3. **Stale plan text.** `docs/engineering/pre-release-hardening-plan.md` still recommends a Variable, not a Secret (the "Actions:" paragraph). Only its task table mentions D1 = Secret. The ADR is correct that the owner chose a Secret, so the plan should be corrected.
4. **Secret vs Variable trade-off.** A Secret masks the value in logs, which gives no real protection for a public value and makes debugging harder. The ADR records that the owner chose it. That is an owner decision, not an error.
5. **The guard checks format, not identity.** A well-formed but wrong ID (typo, or an ID from another App) would pass and produce a build whose sign-in fails at GitHub. The only catch is the manual real-account sign-in test, which is still pending.
6. **Rehearsal artifacts are not release-equivalent.** `workflow_dispatch` and `pull_request` runs build without the ID. The release process should say that only tag-push artifacts carry it. The ADR states the trigger rules but not this consequence.
7. **ADR 0017 addendum.** Item 5 of ADR 0017 becomes false on acceptance of 0018, as the ADR notes. The pointer needs adding on both sides.

### Recommended decision: accept with amendment, in the same decision as 0017
- Fix the item 6/7 formatting.
- Correct "shared" to the real path.
- Fix the plan's Variable paragraph.
- Add the "rehearsals carry no ID" consequence.
- Open human actions stay open: create the Secret, run a real-account sign-in test, and review the history exposure report.

---

## Hand-off items

All of these wait for a human decision on D4 before anyone edits an ADR status.

- **necro-architect (ADR text):**
  - Addenda for 0011, 0012, 0013, 0014, 0017 and 0018 as listed above.
  - ADR 0018 formatting and path wording.
- **github-engineer:**
  - Decide on narrowing the API path allow-list in `destinations.ts` (ADR 0013 risk 1).
  - Record the T0 license and bundle-size evidence (ADR 0011).
- **qa-engineer (with orchestrator for `eslint.config.mjs`):** narrow the static-test exemption regex to named files.
- **frontend-engineer:** pause the visualizer loop when the workspace mode is `necrogit`, plus a test (ADR 0014).
- **release-engineer:** document that only tag-push builds embed the ID.
- **Human maintainer:**
  - D4 acceptance.
  - Confirm option A (GitHub App with device flow) and the `github.com` device-flow endpoint entry.
  - Create the `NECROAMP_GITHUB_CLIENT_ID` Secret.
  - Check the App's token-expiration setting.
  - Run the real-account sign-in test.
  - Decide whether to accept the ASAR-integrity gap on Linux.
