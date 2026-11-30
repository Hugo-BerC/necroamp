# NecroGit security review

Reviewer: independent security specialist. Branch `feature/necrogit`, base `b70dc9d89d60a824a6a777b5698965e7e21142b9`.
Authority: `tech.md` (Electron architecture and security), `product.md` principles 1 to 6, ADR 0001, 0011 to 0014, AE-04 in `audio-engine-review.md`.

## Method and limits

- I have no shell. I could not run `git diff`, read commit messages, run suites or run `pnpm audit`. I reviewed the working tree of the branch by reading the NecroGit files and searching `src/**` and `tests/**`.
- Evidence labels: VERIFIED (I read the code), DOCUMENTED (a project document says so, I did not re-run it), ASSUMED.
- Test results and the `pnpm audit` result are DOCUMENTED only (`docs/testing/necrogit-qa-report.md`: "no known vulnerabilities"). The final e2e result lives in a commit message that I could not read.
- Secret scan: working tree only. Git history was not scanned (see "Not reviewed").

## Verdict

APPROVED. No Critical, High or Medium finding. Five Low and three Info findings, none blocking.

## Checklist result

| Requirement | Result | Evidence |
|---|---|---|
| contextIsolation, sandbox, webSecurity, nodeIntegration preserved | Pass, VERIFIED | `src/main/window/window-options.ts` `buildWebPreferences`: all literals, no parameter. `webviewTag: false`. |
| Production CSP preserved | Pass, VERIFIED | `src/main/security/csp.ts`: `default-src 'none'`, `connect-src 'none'`, `script-src 'self'`, `frame-src 'none'`, `worker-src 'none'`. Dev relaxations are a separate code path. `index.ts` installs the dev CSP hook only for the development target. |
| Sender validation on every privileged handler | Pass, VERIFIED | `github-handlers.ts` registers all 15 channels only through `registerHandler`, which calls `isTrustedSender` first (`register-handler.ts`). `install-ipc.ts` passes the shared `senderCheck`. Check requires top frame, `sender.mainFrame` identity, trusted origin and registered web contents (`sender-validation.ts`). |
| Zod validation on every IPC payload | Pass, VERIFIED | `src/shared/github/requests.ts`: strict objects, tuples, `z.uuid()` request ids, owner, repo, ref and path schemas, response schemas re-parsed in main. Preload validates again. |
| No raw `ipcRenderer` | Pass, VERIFIED | `src/preload/index.ts` closes over `ipcRenderer`, allow-lists channels, drops the event object. Renderer search for `ipcRenderer`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `window.open`, `innerHTML` found none. E2E asserts the frozen `github` group. |
| No token in renderer, logs, fixtures, screenshots, repo | Pass, VERIFIED (working tree) | `authStateSchema` carries login and persistence only. Token is a private field of `AuthService`. No `console`/`log` calls with token data in `src/main/github/**`. Regex scan for `gh[pousr]_`, `github_pat_`, `client_secret`, private keys: no match. Screenshots are opt-in and produced against a loopback mock (`necrogit.spec.ts`). |
| safeStorage fail closed | Pass, VERIFIED | `credentials/github-token-store.ts`: `session-only` unless async encryption is available and, on Linux, backend is not `basic_text` or `unknown`. Any detection error gives `session-only`. No plaintext file, no `setUsePlainTextEncryption`. `AuthService.#signIn` keeps the token in memory on store failure. Ciphertext file mode `0o600`, size cap 16 KiB, strict schema on read, undecryptable blob is deleted. |
| api.github.com allow-list, size, timeout | Pass, VERIFIED | `transport/destinations.ts`: https, no userinfo, no port, `api.github.com` GET only on listed prefixes, `github.com` POST only on two device-flow paths. `guarded-transport.ts`: 15 s timeout, caller abort, capped body read (content-length and streamed), at most one redirect that must pass the allow-list again, `authorization` dropped for any other host, `redirect: 'manual'`. Net session adds `credentials: 'omit'`. |
| Path traversal | Pass, VERIFIED | `normalizeRepoPath` rejects absolute, empty, `.`, `..`, percent-encoded dots and slashes, backslash, control characters, length and depth. `endpoints.ts` percent-encodes each segment. `ref` travels only as an encoded query value. Renderer relative-link resolver `classifyLink` clamps at the repo root and re-validates. |
| Markdown sanitization, no auto-loaded resources | Pass, VERIFIED | `markdown.ts` uses `marked` as a lexer only. Raw HTML becomes literal text. Images are never loaded (alt text only). Output is a React tree from a fixed element set, no `dangerouslySetInnerHTML`. Shiki output is token data rendered as text nodes. Input, node and depth bounds exist. |
| External navigation policy | Pass, VERIFIED | Single `shell.openExternal` site (`system-browser.ts`) behind `createExternalLinkOpener`: https only, no userinfo or port, length cap, confirm dialog for hosts outside `github.com`. Renderer sends structured targets; main builds GitHub URLs. Navigation guards unchanged and `setWindowOpenHandler` denies. |
| No untrusted content in the default session (AE-04) | Pass, VERIFIED | GitHub traffic uses `session.fromPartition('necrogit-net')`, non-persistent (`isEphemeralPartition`), deny-all permission handlers installed, `session.fetch` only, no web content loaded. Cache is in memory, partitioned by identity. |
| Third-party skin loading disabled | Pass, VERIFIED | `skins/skin-roots.ts`: only the built-in root is enabled. No skin import channel added. |
| Read-only GitHub access | Pass, VERIFIED | Transport rejects every method except GET on `api.github.com`. The only POSTs go to the two device-flow endpoints. No workflow dispatch, rerun, cancel or write endpoint exists. GitHub App permissions are configured outside the repo (see N-03). |
| Dependencies | Pass with caveat | Exact pins `@octokit/request` 10.0.19, `marked` 18.3.0, `shiki` 4.6.0. Lockfile entries carry integrity hashes. `pnpm-workspace.yaml` still allows build scripts only for `esbuild@0.28.2` with `strictDepBuilds: true`, so the new packages run no install script (VERIFIED). Audit result is DOCUMENTED, not re-run. Licenses of the new transitive packages were not checked (ASSUMED permissive). |
| No client secret, no telemetry | Pass, VERIFIED | `config.ts` reads only a public client ID. No other network destination exists in `src`. |

## Findings

| ID | Severity | Location | Evidence | Fix | Owner |
|---|---|---|---|---|---|
| NG-01 | Low | `src/main/github/transport/destinations.ts` `API_PATH_PREFIXES` | The allow-list admits any GET under `/repos/` and the whole `/user` subtree (for example `/user/emails`, `/user/keys`, `/repos/o/r/actions/secrets`). Only the paths built in `endpoints.ts` are needed. The renderer cannot reach other paths today because main builds every URL, so this is defense in depth. | Match the exact shapes in `endpoints.ts` (for example `/repos/{o}/{r}/(contents\|readme\|branches\|actions/runs\|actions/workflows)`, `/user`, `/user/repos`, `/search/repositories`). Drop `/user/installations` and `/repositories/` if unused. | github-engineer |
| NG-02 | Low | `src/main/github/github-service.ts` `resolveExternal`, `src/main/window/external-link.ts` | A `{ kind: 'url' }` request for any `github.com` or `*.github.com` URL opens without a confirm. A README link labeled as a repo can lead to `https://github.com/login/...` pages. The renderer shows the host in parentheses and the title attribute, which limits deception, but the label is attacker text. | For `kind: 'url'`, also confirm when the path is outside `/{owner}/{repo}` of the open repository, or always confirm README-originated links and show the full URL in the dialog (today only the host is shown). | desktop-engineer |
| NG-03 | Low | `src/main/index.ts` (`resolveClientId({ [CLIENT_ID_ENV]: process.env[...] })`), `src/main/github/config.ts` | Packaged builds also honor `NECROAMP_GITHUB_CLIENT_ID`. Whoever controls the user's environment can substitute another GitHub App, so the device-flow approval page names a different app. The ID is public and no secret is involved, so impact is limited to impersonation by a local actor who already controls the environment. | Read the environment variable only when `!app.isPackaged`. | desktop-engineer |
| NG-04 | Low | `src/main/github/auth/device-flow.ts` (`access_token` max 2048) versus `src/main/credentials/github-token-store.ts` (`token` max 512) | A token between 513 and 2048 characters is accepted, written, reported as `persistence: 'secure'`, then rejected on the next start: the blob is deleted and the user must sign in again with no explanation. GitHub App user tokens are far shorter today, so this is a latent defect. | Use one shared maximum for both schemas. | github-engineer, desktop-engineer |
| NG-05 | Low | `src/main/github/github-service.ts` `fetchFile`, renderer `highlight.ts`, `markdown.ts` | Untrusted text is tokenized in the renderer thread: Shiki JS regex engine (500 ms limit per call) and `marked` on up to 512 KiB. A crafted file can stall the UI for a short time. Audio is not coupled to React rendering (tech.md), so this is a responsiveness issue. Bounds on size, nodes and depth exist. | Optional: tokenize in a Worker only if CSP `worker-src` is deliberately relaxed (not recommended), or lower the Markdown bound. Accept otherwise. | frontend-engineer |
| NG-06 | Info | `credentials/github-token-store.ts` | On Windows and macOS `safeStorage` ciphertext can be decrypted by other processes of the same OS user (Windows DPAPI). Linux relies on the selected keyring backend. This matches ADR 0001 and is the best available option. | Record as an accepted residual risk in `SECURITY.md` and the threat model. | orchestrator |
| NG-07 | Info | `src/main/index.ts` `confirmHost` | A compromised renderer can call `github:open-external` repeatedly and queue modal dialogs for non-GitHub hosts. Each dialog needs a user click, and the host is shown. | Optional: coalesce while a dialog is open. | desktop-engineer |
| NG-08 | Info | Markdown and source text | Bidirectional control characters in source or README can reorder displayed text (Trojan Source style). Content is only displayed and copied, never executed. | Optional: show bidi controls as visible markers in the viewer. | frontend-engineer |

## Notes carried forward

- N-01 (DOCUMENTED): `pnpm audit` reported no known vulnerabilities per `docs/testing/necrogit-qa-report.md`. Re-run before release and check NVD for `@octokit/request`, `marked` and `shiki`.
- N-02: AE-04 stays an Info constraint. It is now implemented for GitHub traffic. The default session still carries `media://` for the whole session.
- N-03 (ASSUMED): least-privilege permissions of the GitHub App (read-only: Contents, Metadata, Actions) are set at registration time by the maintainer. Nothing in the repository enforces them. The setup instructions should state them, and a human must register the App. Real-authentication validation against GitHub has not been done and is not claimed here; the review covered code and mocked flows only.

## Not reviewed

- Git history for secrets (no shell). Only the working tree was scanned.
- `.github/workflows/**` (my search found no workflow content to check) and electron-builder and Electron Fuse settings. Not touched by this diff as far as I could tell, but I could not confirm that without `git diff`.
- Commit messages and the final e2e and unit results.
- Real GitHub responses. Mapper behavior against live payloads is tested only with fixtures.
- Licenses and advisories of new transitive dependencies (`@octokit/endpoint`, `@octokit/request-error`, `@octokit/types`, `content-type`, `json-with-bigint`, `universal-user-agent`, `@shikijs/*`, `oniguruma-to-es`, `hast-util-to-html`).
- Packaged-build behavior of `session.fetch` with proxies.

No source modified.
