# ADR 0013: NecroGit main-process service, guarded transport and narrow IPC

- Status: Proposed (architect recommendation under the task's engineering autonomy). Open decision 13 (github.com only, rate-limit and caching strategy, scopes) is **needs human decision** for the points marked below. Related: ADR 0005 (IPC model), ADR 0012, AE-04 in `docs/security/audio-engine-review.md`.

## Context

All GitHub traffic must come from main. The renderer has `connect-src 'none'`. The existing source policy test bans `fetch` and `net` in `src` (ADR 0005 consequences, `tests/static/source-policy.test.ts`), because no network existed. NecroGit is the first user-initiated network feature allowed by `kiroween.md` rule 5. The default session carries `media://` for the whole session (AE-04), so untrusted web content must not enter it.

## Options

| Option | Notes |
|---|---|
| A. Node global `fetch` in main | Simple and testable with injected fakes. No proxy auto-detection (ASSUMED). Does not touch Electron sessions. |
| B. `net.fetch` on the default session | Honors system proxy, but shares the default session with `media://` and cookies. Conflicts with the AE-04 constraint spirit. |
| C. `fetch` of a dedicated in-memory session (`session.fromPartition`, no persist) | Proxy aware, isolated from default session, cookie jar not persisted. Type-level availability must be checked against the pinned Electron (ASSUMED). |

## Decision

1. **One module owns the network.** `src/main/github/transport/` exposes `GuardedTransport.request(spec, signal)`. It is the only code in `src` allowed to call `fetch`. The static policy test gets one named exemption for that directory (qa-engineer, with orchestrator for `eslint.config.mjs`). Default implementation: option C, with option A as the fallback if C is not type-available (T0). Both sit behind an injected `HttpFetch` function so tests use fakes. No request is made by the renderer, preload or any other main module.
2. **Destination allow-list.** Exactly these (scheme `https:`, no userinfo, no non-default port, no redirects followed to other hosts):
   - `api.github.com`: REST calls on the path prefixes the endpoint table in the design uses.
   - `github.com`, paths `/login/device/code` and `/login/oauth/access_token` only, for the optional device flow. The brief says `api.github.com` only. The device flow endpoints live on `github.com` (ASSUMED, verify in T0), so this narrow second entry is required for sign-in and is **needs human decision**. Without it, only anonymous browsing works.
   - Redirects: `redirect: 'manual'`. A redirect to an allow-listed host with an allow-listed path may be followed once. Any other redirect is an error `BLOCKED_DESTINATION`.
   - File contents come from the Contents API (media type `application/vnd.github.raw+json`), so `raw.githubusercontent.com` and download URLs are never contacted.
3. **Limits (constants in one file, defaults).** Request timeout 15 s (device-flow poll 10 s). JSON response max 2 MiB. File content for viewing max 1 MiB (larger: metadata only, "too large" state). README max 512 KiB. Directory listing max 1000 entries displayed. Pagination: `per_page` 30 (100 for branches and runs max), at most 5 pages per list operation, next-page requested by the renderer, never auto-looped. In-flight requests max 8, queued max 16, extra rejected with `BUSY`. Search query max 256 chars.
4. **Cancellation.** Every renderer request carries a `requestId` (uuid). Main keeps an `AbortController` per id (bounded map). `github:cancel` aborts by id. Timeouts, sign-out, window close and quit abort all. A superseded request (same `scope` key) aborts the older one.
5. **Cache.** In-memory only, bounded: LRU, 200 entries, 8 MiB total, TTL 60 s for lists, 5 min for file blobs keyed by sha, never persisted to disk. Conditional requests with `ETag` / `If-None-Match`. A 304 returns the cached body. Keys include the identity partition (`anon` or account id). Sign-out purges the account partition. Offline results may be served stale and labeled `stale: true` with the fetch time.
6. **Rate limits.** Parse `x-ratelimit-*` and `retry-after` on every response into a `RateLimitState` pushed to the renderer. While `remaining === 0` before reset, or inside a secondary-limit retry window, new network calls fail immediately with `RATE_LIMITED` and `retryAt`, except cache hits. No automatic retries. The user refreshes manually.
7. **Offline.** A network failure maps to `OFFLINE`. Cached data is shown as stale. Local playback never depends on any of this.
8. **Typed error union** returned in the standard `IpcResult`: `NOT_AUTHENTICATED`, `AUTH_EXPIRED`, `NOT_FOUND`, `FORBIDDEN`, `RATE_LIMITED`, `OFFLINE`, `TIMEOUT`, `CANCELLED`, `TOO_LARGE`, `UNSUPPORTED`, `BLOCKED_DESTINATION`, `BUSY`, `INVALID_PAYLOAD`, `INVALID_SENDER`, `UPSTREAM_INVALID` (response failed Zod), `INTERNAL`. Messages are fixed strings. No upstream text, URL with query, token or stack crosses IPC (as ADR 0005).
9. **IPC surface.** Channels follow `domain:action`, registered only through `registerHandler`, strict Zod request and response in `src/shared/github/**`, constants in `src/shared/ipc/channels.ts`. The preload adds one frozen `necroamp.github` group of named functions, plus one validated push event for state. Renderer inputs are structured values (`owner`, `repo`, `ref`, `path`, `page`), never URLs. Main builds every URL from validated parts. `owner` and `repo` match GitHub name rules, `ref` and `path` are length-bounded, path rejects `..`, empty segments, NUL, backslash and leading `/` before any request. The catalog of channels is in the design, section 4.
10. **External links.** `github:open-external` accepts `{ url }`, validates `https:`, no userinfo, length at most 2048, and opens through a new allow-listed wrapper (desktop-engineer). A host outside `github.com` and its subdomains triggers a main-side confirm dialog that shows the host. No such wrapper exists yet; ADR 0005 and R6.5 say it must be an allow-listed `https:` wrapper when added.
11. **No new web content.** No `webview`, no `BrowserWindow`, no document load from GitHub data, no iframe. Third-party skin loading stays disabled. AE-04 is honored by never using the default session for GitHub traffic.

## Consequences

- One reviewable choke point for all network, one static test exemption.
- Stale-while-offline is possible without a disk cache. Cache is lost on restart. Accepted for the MVP.
- Rate-limit stop is conservative and may block a call that would have succeeded after reset. Accepted.
- Adding the channels changes the IPC security surface: contract change note (`docs/architecture/contract-changes.md`) and security review required.

## Alternatives rejected

Renderer-side requests (violates `tech.md`). Option B (default session). Disk cache (privacy and size risk, no MVP need). Automatic retry (conflicts with visible rate-limit state and cancellation).
