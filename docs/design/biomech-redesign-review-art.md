# Independent artistic review: NecroAmp biomechanical redesign

I reviewed three full-window screenshots: `biomech-redesign-880x640.png`, `-1180x760.png` and `-1600x1000.png`. I did not open the state screenshots or the two `docs/design/biomech-redesign-*.md` files. For hit areas I relied on the validation note, which reports 40–48 px for most transport buttons and 64 px for Play/Pause.

## Acceptance criteria

| Criterion | Result | Evidence |
|---|---|---|
| Skull and face-like shapes gone | **PASS** | No skull or face in any of the three sizes. The left-rail vertical capsule (green core with horizontal bands) reads as an abstract light, not a face. |
| Transport buttons instantly recognisable | **PASS** | Previous, Pause, Stop, Next, Eject, Shuffle and Repeat all use standard glyphs, spaced clearly (`-1180x760`). The glyphs are small inside their tiles. At 1600x1000 the row looks undersized inside its panel. |
| Play/Pause clearly dominant | **PASS, weak** | It is bigger and has a green-outlined octagonal bezel. At 1600x1000 it is only about 64 px beside 44 px siblings in a 900 px-wide panel, so it does not read as a focal point. |
| Functional controls stand out over decoration | **PASS** | The decoration is minimal, so the controls stand out. The cause is that there is almost no decoration. |
| No excessive patterns, rivets, tubes, frames or marbling | **PASS, with a note** | There are no rivets and no marbling. Every panel has the same thin inset bevel (track info, spectrum, seek, volume, transport, playlist, EQ), which repeats one frame everywhere. The brushed texture is uniform over the whole chassis. |
| Professional assets, no excess glow or gradients | **FAIL** | The cover-art placeholder is a saturated rainbow gradient square (`-1180x760`, `-1600x1000`). It clashes with the palette and looks amateur. The Bypass toggle is a flat pale-grey block, off-palette. "Show waveform" and the Preset select look like default browser controls. |
| Sophisticated, coherent, original biomechanical aesthetic, not a web UI with a texture | **FAIL** | This is the main failure. The result is a dark-green rectangular panel UI with a brushed-metal background. Nothing biomechanical is visible apart from the small left capsule. There are no ribs, conduits, organic chassis forms, armour plates or cavities, and panel silhouettes are plain rectangles. It is original, since nothing copies Giger or Alien designs. It does not deliver the brief's "alien technology" feel, and the user would likely reject it as a recolour with a texture. |
| Legible hierarchy: EQ, playlist, spectrum, track info, seek/volume, frame | **FAIL** | See the list below. |

### Hierarchy findings by component

- **Playlist, 880x640 and 1180x760:** The artist and album line truncates ("The H… · Ossu…", "The Holl… · Ossuary …"). The "Now playing" label sits on the same line as the subtitle and crowds it.
- **Playlist, 1600x1000:** More than half the panel is empty.
- **Track info:** Title is bold white and clearly dominant. Artist and album are one dim line of identical style, so they are not differentiated. Duration is not part of the display.
- **Spectrum:** It is the largest element, but it is a flat dark box. The grid is almost invisible and there is no instrument depth. At 1600x1000 it fills about 40% of the window with little detail.
- **Seek and volume:** The rails are thin and the thumbs are tiny. The time readout in the LED style is good.
- **EQ:** The rails, the +12/0/-12 scale and the preamp separation are clear. The "0" value labels are very small. At 1600x1000 the lower part of the panel is dead space.
- **Window frame:** The window buttons are small and dim at 1600x1000, which is below the "clearly visible" requirement. At 1180x760 there is an empty left rail with only the capsule.
- **Scaling:** Transport buttons, rails and thumbs stay the same size from 880 to 1600 px, so the layout feels sparse at large sizes.

## VERDICT: CHANGES_REQUESTED

### Blocking findings, in priority order

1. **Biomechanical chassis is missing.**
   - Add a real structural layer: spine or rib-plate silhouettes, an integrated conduit along the left rail, and armour-plate or cavity shapes with non-rectangular outlines (chamfered or asymmetric corners).
   - Slots: the chassis background and frame slots, and the left-rail core.
   - Keep the structures restrained, avoid face-like forms, and keep them out of transport and text areas.
2. **Cover-art placeholder.** Replace the rainbow gradient with a dark, palette-matched placeholder (a monochrome emerald glyph on graphite). Apply it to the cover slot.
3. **Native-looking controls.** Restyle these in the skin's material and palette:
   - The Bypass toggle: use a recessed switch with an emerald LED, not a pale-grey block.
   - The Preset select and the "Show waveform" button.
4. **Playlist legibility.**
   - Give the title and the artist·album line their own full-width lines.
   - Move the "Now playing" marker out of the subtitle line, for example to a left-edge glyph or into the time column.
   - Fix the truncation at 880x640 and 1180x760.
5. **Track-info display.** Put artist, album and duration in distinct styles (for example artist in a brighter tone, album dimmer and smaller, duration in the LED font).
6. **Play/Pause dominance and transport scale.** Increase Play/Pause and the glyph sizes (about 80 px, with a larger glyph) and a bolder lit ring. Let the transport cluster scale at 1600x1000 so it is not small in a wide empty panel.
7. **Frame variety.** Vary the panel frames by role instead of one bevel everywhere. For example, use a deep cavity for the spectrum, flush plates for the transport, and a thin line for the lists.
8. **Spectrum panel depth.** Add a visible but subtle scale or grid, a lit bezel, and a few ambient indicators so it reads as an instrument rather than a dark rectangle.
9. **Dead space at large sizes.** Fix the empty playlist area and the empty space below the EQ at 1600x1000, and the empty left rail at 1180x760. Resolve these by redistributing layout weight, not by adding ornament.
10. **Small-detail legibility.** Raise the contrast and size of the window buttons and the EQ value labels, and thicken the seek and volume rails and thumbs.
