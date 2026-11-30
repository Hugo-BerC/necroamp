# Skin Engine remediation check (PR #8, task 7)

Scope: verify that third-party skin discovery and loading stay disabled and cannot be enabled by untrusted configuration, judge the new QA test, and confirm the existing controls. Read-only review. I have no shell, so I did not run any test. QA's reported results (34 of 34, 380 of 380) are ASSUMED, not VERIFIED. Authority: `tech.md` (Electron security, Skin engine rules), `product.md` principles 5 and 6, ADR 0008 items 2, 6 and 7.

## Verdict

**PASS with two Low findings and three Info findings.** No Critical, High or Medium finding. Third-party skin loading is disabled by construction. The Low findings are weaknesses in the new test, not in the product.

## 1. Third-party loading is disabled (VERIFIED by reading source)

| Untrusted input | Evidence | Result |
|---|---|---|
| Renderer or IPC payload | `src/shared/ipc/skins.ts`: `skinsSetActiveRequestSchema = z.tuple([z.strictObject({ skinId: skinIdSchema })])`. Preload `setActive` re-parses and rebuilds `{ skinId }` (`create-necroamp-api.ts` lines 256-263). Main re-validates with Zod and checks the sender (`skins-handlers.ts`, `register-handler.ts`). `skin-service.ts` `setActive` looks up `records`, filled only by scanning `roots`, and returns `unknown-skin` otherwise. No channel scans, installs or adds a root. | Closed |
| Persisted preference | `skin-preference.ts`: `z.strictObject({ schemaVersion: literal(1), skinId: skinIdSchema })`. The stored value is only a map key. It is never joined into a path. Unknown ids give `fallbackReason: 'missing'`. | Closed |
| Environment | `skin-roots.ts` takes injected inputs only. `index.ts` passes `isPackaged`, `app.getAppPath()` and `process.resourcesPath`. The environment is read in `index.ts` only for the e2e userData override (inert when packaged) and `resolveLoadTarget`. Neither touches skin roots. | Closed |
| Manifest content | `skinManifestSchema` is a `strictObject` (`manifest.ts` line 358). Every nested object I listed is strict. Unknown keys such as `roots`, `origin` or `include` fail with `SCHEMA`. Scanner only reads `<root>/<id>/skin.json` and assets confined by `readConfinedFile` (per-segment `lstat`, realpath inside root, size caps, magic bytes, SVG allowlist). | Closed |
| Summary origin | `skinSummarySchema.origin` accepts `embedded` or `builtin` only. `summarize` hard-codes `'builtin'`. | Closed |

Residual design fact: in development (`!isPackaged`) the root is `<appPath>/skins`. That is the repository checkout and is not user-configurable. Packaged builds use `<resourcesPath>/skins` and ignore `appPath`. `extraResources` copying is a deferred packaging item (documented in `skin-roots.ts`).

## 2. Does the new test prove the property?

File: `src/main/skins/skin-third-party-disabled.integration.test.ts`. It proves most of the property. The negative cases are well chosen (strict keys, path-like ids, hostile env, only four skin channels, id lookup against a built-in-only scan, filesystem spy). It has gaps that let some negative assertions pass for the wrong reason.

| ID | Severity | Location | Evidence | Fix | Owner |
|---|---|---|---|---|---|
| SR-01 | Low | Test, `manifest content` and `persisted preference` blocks | No positive control. The test never asserts that `manifest('alpha')` passes `skinManifestSchema`, that `alpha` scans as `status: 'ok'`, or that a valid preference `{schemaVersion:1, skinId:'alpha'}` activates `alpha`. If the fixture were invalid for an unrelated reason (for example a semantic or contrast rule), the 14 hostile-key cases, the 4 extra-key preference cases and the `beta` case would all still pass. | Add: `expect(skinManifestSchema.safeParse(manifest('alpha')).success).toBe(true)`. Add a service test with the clean preference file that expects `activeId === 'alpha'` and `list().skins` entry `status: 'ok'`, then repeat each hostile preference body and expect Foundation. | qa-engineer |
| SR-02 | Low | Test, `source guards` | The environment guard checks text of `src/main/skins/*.ts` and `index.ts` only, with `/process\.env|import\.meta\.env/`. A new module elsewhere in `src/main` (or `process['env']`, `const { env } = process`, `import { env } from 'node:process'`) is not caught. Skin roots are fed from `index.ts`, so a hidden read there is also matched by a single-line `roots:` regex. | Scan all non-test files under `src/main` for `env` access (any of the forms above) against an explicit allowlist (`index.ts`, the load-target and user-data-override modules). Assert every `createSkinService(` call site passes `roots: resolveSkinRoots(` and nothing else. | qa-engineer |
| SR-03 | Info | Test, last `manifest content` case | Title says "unknown schemaVersion or foreign origin" but only the foreign-origin key is exercised. | Add a `schemaVersion: 2` manifest expecting `reason: 'incompatible'` and no `save`, or rename the title. | qa-engineer |
| SR-04 | Info | Test, `touched.every(underBuiltin)` | `underBuiltin` also accepts `dirname(builtin)`, and the assertion is true for an empty `touched` list. Some cases scan an empty root, so it proves "nothing outside" but not "something inside was read". | Assert `touched.length > 0` and that no entry is under `userData`. | qa-engineer |
| SR-05 | Info | `src/main/index.ts` (D-003 fix pending) | QA proposes installing `app://` before `service.initialize()`. That is safe for this property if only the protocol move changes. IPC handlers and the window must still be created after `skinService` is set, and `roots` must still come from `resolveSkinRoots`. | desktop-engineer: keep that order. Re-run this test and `skin-service.test.ts` after the change. | desktop-engineer |

## 3. Existing controls (VERIFIED in current source)

| Control | Evidence | State |
|---|---|---|
| `contextIsolation`, `sandbox`, `nodeIntegration: false`, `webSecurity` | `src/main/window/window-options.ts` lines 16-28, a single literal with no inputs. Tests: `window-options.test.ts`, `create-main-window.test.ts`, `lifecycle.property.test.ts`. Also `webviewTag`, `allowRunningInsecureContent`, `experimentalFeatures`, `nodeIntegrationInWorker`, `nodeIntegrationInSubFrames` all disabled. | Intact |
| Sender validation | `sender-validation.ts`: top frame, `frame === sender.mainFrame`, trusted origin, registered web contents, fail closed. Every skin handler goes through `registerHandler` with `isTrustedSender`. `skins-handlers.test.ts` covers an untrusted sender for all three channels and asserts `setActive` is not called. | Intact |
| Typed IPC with Zod | Channels from `@shared/ipc`. Request and response schemas in all three skin handlers. Preload bridge is a frozen object over a closed `InvokeChannel`, with no `ipcRenderer`. | Intact |
| Strict CSP | `csp.ts` production: `default-src 'none'`, `script-src 'self'`, `style-src 'self'`, `connect-src 'none'`, `frame-src 'none'`, `worker-src 'none'`, `img-src 'self' media://art media://skin`, `font-src 'self' media://skin`. No `unsafe-eval` or `unsafe-inline` in production. `csp.test.ts` pins the exact string. Dev-only `unsafe-inline` is unchanged (ADR 0003 item 6). | Intact |
| SVG allowlist | `svg-safety.ts` (element and attribute allowlists, forbidden values, `use` depth and count limits). It runs at scan time and again on served bytes (`skin-service.readAsset` through `inspectAssetBytes`). Responses carry `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`. I read the first 120 lines of the validator; the parser tail is covered by `svg-safety.test.ts` (not re-read). | Intact |
| Path confinement | `asset-files.ts` `readConfinedFile` and `isInside`, scanner root `lstat` and `realpath` checks, `media://skin/<uuid>` URL parsing rejects extra path, query and port. | Intact |
| AE-04 | `media-handler.ts`: `Sec-Fetch-Dest` must be `image`, `font` or `empty` when present, otherwise 404 before `readAsset`. Skins are never loaded as documents. No new navigation or window code in the skin path. | Intact |

## 4. Still open, unchanged

SK-02, SK-03, SK-04, SK-06 and SK-07 from `skin-engine-recheck.md` remain mandatory before any third-party root is added. Nothing in this PR adds one.

## 5. Not reviewed

- Screenshots and visual defects (D-002, D-006, D-008), which are outside my scope.
- Renderer-side CSSOM application of skin tokens (not re-read in this task).
- Test execution results (no shell).
- D-003 fix, not yet landed. The e2e test `app-protocol-ready.spec.ts` is expected to fail until it does.

## Missing test for qa-engineer (precise)

1. Positive controls (SR-01): valid `manifest('alpha')` parses; `alpha` scans `ok`; clean preference activates `alpha`. Then the existing hostile cases become meaningful.
2. Repository-wide environment-read and `createSkinService(` call-site guard over all of `src/main` (SR-02).
3. `schemaVersion: 2` case yields `incompatible` and no `save` (SR-03).

No source modified.
