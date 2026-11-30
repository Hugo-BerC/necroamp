# Skin Engine screenshot inspection

Branch `feature/skin-engine` (PR #8), HEAD `e437b86` ("regenerate skin engine screenshots from the running app"). All nine PNGs in `docs/screenshots/skin-engine/` were opened and viewed one by one by qa-engineer, including the three 900-wide variants that were not opened before. All captures are newer (08:58) than the fixes to `skin.json`, `visualizer-view.module.css` and `playlist-view.module.css` (08:45 to 08:47), so they show the fixed code.

Method: visual inspection only. Contrast judgements are by eye, not measured pixel values. The numeric ratios for Analog 1984 come from `docs/assets/analog-1984.md` and were not re-measured. Scene: three synthetic tracks, first playing.

## Per-image findings

| File | Clipping / overflow | Overlap | Playlist rows and readability | Contrast | D-002 / D-006 / D-008 |
|---|---|---|---|---|---|
| `docs/screenshots/skin-engine/foundation-1100x700.png` | None. | None. | Three single-line rows, plenty of free space below. Row artwork shown. | Good. Muted artist text readable. Disabled row actions are faint by design. | n/a |
| `docs/screenshots/skin-engine/foundation-900x600.png` | None. | None. | Three rows, readable. | Good. | n/a |
| `docs/screenshots/skin-engine/foundation-800x600.png` | None. Compact layout fits. | None. "Show waveform" sits inside the spectrum panel, clear of bars. | Three rows readable. | Good. | n/a |
| `docs/screenshots/skin-engine/morgul-revenant-1100x700.png` | None. | None. Toggle sits below the spectrum screen, inside the frame. | Three rows, current row green with "Now playing" inline and 0:39. Artist and album text is small but legible. | Good for title and time. Row action icons on non-current rows (rows 2 and 3, especially the remove icon) are faint. Legible, below what I would call comfortable. | n/a |
| `docs/screenshots/skin-engine/morgul-revenant-900x640.png` | None. Bypass toggle, preset select and 10 faders fit. | None. | Three rows visible, no scrollbar. | Same as above. Current row icons readable on the green row. | n/a |
| `docs/screenshots/skin-engine/morgul-revenant-880x640.png` | None. The right EQ fader (16k) stays inside the frame. Layout is tight but intact. | None. | Three rows visible, no scrollbar. | Same as above. | n/a |
| `docs/screenshots/skin-engine/analog-1984-1100x700.png` | None. | None. "Show waveform" sits in the lower dark bezel of the VU panel, off the dial scales and needle pivot. | Two-line rows (title, then artist and album). "Now playing" shares line two. Three rows visible, free space below. | Current row: amber text on dark amber, readable. Up/down/remove icons clearly visible in amber. Row 3 move-down is disabled and dim, as expected. | D-006 resolved. D-008 resolved. D-002 not applicable at this size. |
| `docs/screenshots/skin-engine/analog-1984-900x600.png` | None. | None. Toggle is below the dial, clear of both scales. | Three two-line rows, all fully visible, no scrollbar. | Same as above. | D-002 resolved (first 900-wide check). D-006 resolved. D-008 resolved. |
| `docs/screenshots/skin-engine/analog-1984-880x600.png` | None. All three rows fit with a small gap below. | None. Toggle is at the bottom edge of the VU panel. Its box sits close to the lower bezel of the VU face but does not touch the scales or the needle pivot. | Three two-line rows, "Now playing" on line two. Readable. | Current-row icons visible. Non-current icons dimmer but legible. | D-002 resolved. D-006 resolved. D-008 resolved (judged by eye, not by pixel distance). |

## Comparison: Morgul Revenant versus Analog 1984

They read as two different players, not recolours.

- **Structure:** Morgul is a two-column gothic layout (arched artwork left, plaque and spectrum right, hexagonal transport, playlist and equalizer side by side with a vertical EQ). Analog is a stacked hi-fi rack: artwork, dot-matrix display, VU meter and volume knob in the top row, rounded transport, a full-width EQ strip, then the playlist at the bottom.
- **Controls:** Morgul uses hexagonal and diamond buttons, diamond fader knobs and a green segmented volume bar. Analog uses rounded rectangular buttons, a rotary volume knob and a preamp knob, and chrome fader caps.
- **Display:** Morgul uses a serif small-caps plaque and a green LCD pair. Analog uses an amber dot-matrix title and 7-segment amber digits, plus an analog VU meter on cream paper.
- **Texture and palette:** Morgul is stone, tracery and spectral green. Analog is leather grain, brushed metal, wood end caps, screws and amber.
- **Playlist:** Morgul rows are single-line. Analog rows are two-line.

## Remaining observations (not part of D-002, D-006 or D-008)

1. Morgul Revenant non-current row action icons are faint (about the disabled look even when enabled). Suggested owner: art-director / frontend-engineer, `src/renderer/features/playlist/playlist-view.module.css` hover/idle mix or the Morgul token for `rowActionIdle`. Low severity, not a regression.
2. Analog 1984 at 880x600: the seek slider track is short (about 85 px) next to the 7-segment time. Usable, not a defect.
3. No automated check can confirm that "Show waveform" does not touch the VU face. A layout-audit assertion on bounding boxes (toggle versus dial panel scale area) would turn this visual finding into a test. Suggested owner: qa-engineer, next iteration.

No clipping, overflow or overlap was found in any of the nine images.
