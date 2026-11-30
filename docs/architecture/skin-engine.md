# Skin Engine: as-built architecture

Branch `feature/skin-engine`, state at commit `fa4c863` plus this documentation. Decisions: ADR 0007 (manifest, layout), 0008 (discovery, persistence, assets), 0009 (frameless chrome), 0010 (SVG). Spec: `.kiro/specs/skin-engine/` (requirements, design, tasks). Implementation contract: `docs/architecture/skin-engine-contract.md`. Field reference: `docs/design/skin-manifest.md`. Security: `docs/security/skin-engine-review.md` and `docs/security/skin-engine-recheck.md`. QA: `docs/testing/skin-engine-qa-report.md`.

This note records what was built. Where the build differs from the spec or ADRs, the difference is listed under "Deviations".

## What it does

A skin is a declarative JSON manifest plus static assets. Trusted application components read the validated manifest and render one player. A skin can change surfaces, textures, control shapes and states, layout regions, window decoration, equalizer and playlist presentation, spectrum and waveform style, typography and decorative layers. A skin cannot run code. Switching skins at runtime changes only presentation: the Audio Engine, stores and playlist are created once and are not touched.

Skins available: Foundation (embedded fallback), Morgul Revenant and Analog 1984 (bundled in `skins/`).

## Components

```mermaid
flowchart LR
  subgraph Main
    Roots[skin-roots] --> Scanner[skin-scanner, asset-inspect, svg-safety, skin-semantics]
    Scanner --> Service[skin-service, skin-tokens]
    Pref[skin-preference.json] <--> Service
    Service --> IPC[skins:* and window:* handlers]
    Service --> Media[media://skin handler]
    Service --> Menu[native View > Skin]
  end
  subgraph Preload
    Bridge[necroamp.skins, necroamp.window]
  end
  subgraph Renderer
    Engine[AudioEngine and stores, once] --> Skin[SkinProvider, skin-store]
    Skin --> Chrome[WindowChrome and menubar]
    Skin --> Layout[LayoutEngine]
    Layout --> Slots[slot components] --> Prims[graphic button, slider, knob, switch, display]
    Skin --> Picker[SkinPicker]
  end
  Shared[(src/shared/skins and shared/ipc)]
  IPC --- Bridge --- Skin
  Media -. media://skin/uuid .-> Prims
```

| Area | Files |
|---|---|
| Shared contracts | `src/shared/skins/` (manifest, ids, limits, asset-path, contrast, css-vars, resolved, semantic, Foundation manifest), `src/shared/ipc/skins.ts`, `window.ts`, `channels.ts` |
| Main | `src/main/skins/` (roots, scanner, asset inspection, SVG safety, semantic checks, token store, preference, service), `src/main/ipc/skins-handlers.ts`, `window-handlers.ts`, `src/main/protocol/media-handler.ts` (skin host), `src/main/security/csp.ts` |
| Renderer | `src/renderer/app/skin/` (provider, store, CSS variable application, layout engine, Foundation fallback), `src/renderer/app/chrome/` (title bar, menu bar), `src/renderer/components/{button,slider,knob,...}`, `src/renderer/features/skins/` (picker), slot components in the feature folders |
| Skins | `skins/morgul-revenant/`, `skins/analog-1984/` (manifest, original SVG assets (about 46 and 29 files), `LICENSE-ASSETS.md`), register in `docs/assets.md` and `docs/assets/` |

## Lifecycle

1. **Startup (main).** Protocols register, then the preference file is read, the built-in root is scanned, and the service builds the registry. The window is created with the active skin's size constraints.
2. **Scan.** For each directory under the root: read `skin.json` (at most 128 KiB), parse JSON, check `schemaVersion`, validate with the strict schema, run semantic checks (references, limits, layout shape, contrast), then check every declared asset (`lstat`, real-path containment, no symlinks, magic bytes, size, dimensions, SVG allowlist) against the totals. Any failure marks only that skin `invalid` or `incompatible` with at most 8 issue codes. No file path or exception text leaves main.
3. **Resolve.** For the active skin the service mints a `media://skin/<uuid>` token per asset and returns `{ manifest, assetUrls }`. The `media://skin` handler re-validates the file on each request.
4. **Apply (renderer).** `SkinProvider` calls `skins:get-active`, validates the response again, converts tokens to `--na-*` CSS variables and asset URLs to variables, and renders the shell. A boundary falls back to the embedded Foundation skin on any render error or invalid response.
5. **Switch.** The picker, the in-app View menu or the native View > Skin menu call the same service `setActive(skinId)`. It validates the id against the registry, swaps the active record, persists the id, updates menu radio state and the window minimum size, and pushes `skins:changed`. The renderer swaps variables and components without remounting the stores.
6. **Fallback.** A missing, invalid or incompatible selected skin yields Foundation with a `fallbackReason` (`none-selected`, `missing`, `invalid`, `incompatible`, `load-failed`). A fallback never overwrites the stored preference.

## Interfaces

| Channel | Direction | Payload |
|---|---|---|
| `skins:list` | renderer to main | none. Returns summaries (id, name, version, author, description, origin, status, error codes, preview URL) and `activeId` |
| `skins:get-active` | renderer to main | none. Returns `{ activeId, requestedId, fallbackReason?, skin }` |
| `skins:set-active` | renderer to main | `{ skinId }`. Never a path |
| `skins:changed` | main to renderer | same as get-active |
| `window:minimize`, `window:toggle-maximize`, `window:close` | renderer to main | none. Act on the sender's window only |
| `window:get-state`, `window:state-changed` | both | `{ maximized, fullScreen, focused, platform }` |

All channel names are constants in `src/shared/ipc/channels.ts`. Handlers use the shared registration helper (sender validation, Zod request and response schemas). The preload exposes `necroamp.skins` and `necroamp.window` only.

Preference file: `userData/skin-preference.json`, `{ "schemaVersion": 1, "skinId": "..." }`, atomic write (temporary file and rename), writes serialized. A missing, corrupt or unknown-version file reads as "no preference".

## Layout and rendering

- `LayoutEngine` observes the content width, picks the widest layout variant whose `minWidth` fits and writes a CSS grid (tracks and named areas) through the CSSOM from validated values. No manifest string is concatenated into CSS text.
- Each region renders inside a `RegionFrame` (surface, inset, visible or visually hidden heading) and a slot component. Slots read the existing stores and pick a primitive and variant from `manifest.components`.
- Primitives (`GraphicButton`, `Slider`, `Knob`, switch, display) are trusted components with their own keyboard handling and labels, so operation does not depend on the skin (the E2E suite checks Tab reach, Space and Enter, and focus visibility per skin). Focus rings come from tokens.
- The visualizer receives a presentation object derived from `manifest.visualization`. The analyser and audio graph stay in `renderer/audio`.
- `WindowChrome` is a trusted title bar with minimize, maximize, close and a File and View menu bar on Windows and Linux. The native application menu is still installed, including the accelerators.
- The window is frameless on Windows and Linux. macOS keeps native traffic lights (`titleBarStyle: 'hidden'`).

## Security properties

| Property | Mechanism |
|---|---|
| No code in skins | Strict schema with no code or CSS fields. SVG allowlist validator. SVG used only as an image. No `innerHTML` |
| Asset confinement | Path regex, per-segment `lstat`, real-path containment, tokens instead of paths, re-validation at serve |
| Resource limits | Manifest, asset, total, dimension and SVG complexity limits (`docs/design/skin-manifest.md`) |
| No remote requests | CSS URLs are only `media://skin/<uuid>`. CSP `img-src` and `font-src` gain `media://skin` and nothing else |
| Readability | Contrast floors enforced at validation (text 4.5:1, focus 3:1) |
| IPC | Typed channels, sender checks, `{ skinId }` only, fixed window actions with no arguments |
| AE-04 | Skins never load as documents. `media://skin` checks `Sec-Fetch-Dest` when the header is present. Navigation guards unchanged |

Renderer settings are unchanged (`contextIsolation`, `sandbox`, `nodeIntegration: false`, `webSecurity`).

## Test coverage

Unit and component tests sit next to the code (`src/main/skins/*.test.ts`, `src/shared/skins/*.test.ts`, `src/renderer/app/skin/*.test.tsx`, primitives). Property tests: `tests/skins/skin-engine.property.test.ts` (18 properties). Integration: `tests/integration/bundled-skins.integration.test.ts`. E2E: `tests/e2e/skin-engine.spec.ts` (switching, continuity of audio element, source, position, volume, EQ and playlist, persistence, fallback, window controls, menus, keyboard and axe checks) and `tests/e2e/skin-screenshots.spec.ts` (opt-in captures). Last QA run: `docs/testing/skin-engine-qa-report.md`. The contrast fix commit `c06a190` added `src/main/skins/skin-contrast.test.ts`. No test result in this note is newer than those documents.

## Screenshots

Captured by Playwright on the production build. Automated evidence only.

| Skin | Files in `docs/screenshots/skin-engine/` |
|---|---|
| Foundation | `foundation-1100x700.png`, `foundation-900x600.png`, `foundation-800x600.png` |
| Morgul Revenant | `morgul-revenant-1100x700.png`, `morgul-revenant-900x640.png`, `morgul-revenant-880x640.png` |
| Analog 1984 | `analog-1984-1100x700.png`, `analog-1984-900x600.png`, `analog-1984-880x600.png` |

![Foundation](../screenshots/skin-engine/foundation-1100x700.png)
![Morgul Revenant](../screenshots/skin-engine/morgul-revenant-1100x700.png)
![Analog 1984](../screenshots/skin-engine/analog-1984-1100x700.png)

## Deviations from the spec and ADRs

1. **Shared semantic validator not shared.** The contract places `validateSkinSemantics` and the SVG validator in `@shared/skins`. The working copies are in `src/main/skins/skin-semantics.ts`, `svg-safety.ts` and a renderer subset in `src/renderer/app/skin/skin-check.ts`. Only the contrast check lives in `@shared/skins`. Tracked as SK-08.
2. **No layout rectangle or fit check.** `LAYOUT_AREA_NOT_RECT` and `LAYOUT_DOES_NOT_FIT` are declared codes but nothing emits them. Contrast is enforced for 11 token pairs only. Part of SK-01, accepted by the security re-check for the built-in root only. ADR 0007 ("Implementation status"), requirements R4, R4a and R24, the spec design (section 5a) and the contract (section 6 items 5 and 7) now state this. Closing it is required before any third-party root is enabled (tasks G.1 to G.4).
3. **Packaged builds have no skins.** `electron-builder.yml` has no `extraResources` entry for `skins/`, so a packaged app runs on Foundation (SK-09). Packaging is a separate milestone.
4. **EQ settings are still not persisted** (AUD-1, inherited). Switching skins keeps the live EQ state, a restart resets it.
5. **Open decisions touched** (`structure.md`): 6, 7, 8, 14 and 16 were resolved provisionally by the engineering authorization. Each still needs a human decision for final closure. Nothing here records that decision.

## Verification status of this note

Facts were taken from the source files and the QA and security documents listed above. The documentation step ran no tests or builds. Human acceptance of the visual design, accessibility and behavior has not been given.
