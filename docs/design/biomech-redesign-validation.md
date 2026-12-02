# Biomechanical redesign: validation

Branch `feat/biomech-redesign`, commit under test `c141b19`. Windows, PowerShell, pnpm. Each command ran once.

| Command | Result |
|---|---|
| `pnpm typecheck` | pass |
| `pnpm lint` | pass |
| `pnpm format:check` | pass |
| `pnpm test` | pass: 196 files passed, 1 skipped; 2672 tests passed, 9 skipped |
| `pnpm build` | pass |
| `pnpm test:e2e` | pass: 140 passed, 10 skipped (opt-in screenshot specs), 0 failed |

The e2e suite covers all five skins loading, skin switching during playback at 880x640, 1180x760 and 1600x1000 (audio, position and EQ kept; decor lets clicks through), the per-skin accessibility scan and keyboard and focus tests.

## Transport hit areas

Rendered button boxes in CSS px, identical at 880x640, 1180x760 and 1600x1000 (`biomech-redesign-transport-measurements.json`).

| Control | Size | Requirement |
|---|---|---|
| Previous, Stop, Next | 44 x 44 | 40-48: met |
| Play/Pause | 64 x 64 | larger than the others: met |
| Open, Shuffle, Repeat | 40 x 40 | 40-48: met |

## Screenshots

Listed in `docs/screenshots/README.md`. States captured: playing, paused, hover, pressed, focus-visible (confirmed with `:focus-visible`), shuffle and repeat checked, disabled. The disabled capture shows the state reachable in the app: before any track is loaded, Previous, Play, Stop and Next are unavailable.

## Failures

None. No fixes were needed.
