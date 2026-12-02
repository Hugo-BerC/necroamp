## Art review: reference vs. screenshot, all 9 captures

I opened all nine screenshots and the three references. The screenshots are 880x640, 1180x760 and 1600x1000.

Overall, none of the three skins matches its reference. The references have a continuous sculpted frame around every panel, and the screenshots don't. The screenshots show a window-edge frame, flat dark panel interiors and a few tiled textures.

### Biomechanical Nightmare (ref `alienskin.png`): BLOCKING

**What works**
- The window edge has real sculpted bio-mechanical texture: ribbed tubes, vertebrae and silver-green relief (all sizes, left, right and bottom edges).
- Transport buttons are recognisable. Play/Pause is clearly the largest and has a ring (1180, 1600).
- The palette is restrained, with no neon fills.
- Text is legible at all sizes.

**Blocking**
1. **A human figure remains.** The visualiser background art contains a standing human silhouette at the end of the corridor.
   - It shows at 1180 (visualiser, centre, behind the green bars), at 880 (centre) and at 1600 (centre, left of the bars).
   - Fix: re-crop or repaint the corridor art with the figure removed. An empty bridge or a light source would do.
2. **Panel interiors are flat and untextured.** This is the "no textures" complaint.
   - The title box, transport panel, seek/volume strip, playlist body and EQ body are flat near-black.
   - The playlist body at 1600 (lower half, empty rows) is a large flat black slab.
   - The reference carries the sculpted frame around each panel. The skin only has it at the window edge.
   - Fix: add a subtle tiled carbon or biomech relief (low contrast, under 10% luminance variance) to the panel backgrounds. Add a sculpted bevel frame around the transport, playlist and EQ panels. Keep the text zones calm.

**Non-blocking**
- At 880, the playlist truncates artist and album ("The Hollow ...", "Unknown a... · Unknown al...").
- The EQ shows a "0" readout above every band plus the "+12/0/−12" scale. That is redundant.
- The cover placeholder is a saturated gradient square. It is a fixture, but it clashes with the muted palette.
- The visualiser bars are a flat green fill with no material.

### Morgul Revenant (ref `morgul.png`): BLOCKING

**What works**
- It has a green-black palette with an arch-shaped cover frame. Panels have corner brackets (all sizes).

**Blocking**
1. **Illegible text.** The track title is overprinted by a bright green glow motif in the header art.
   - 1180 and 1600 (title box, centre): "Cry▮t Bells" is cut by a bright vertical glow.
   - The artist line is clipped at the bottom of the box at 1180 and 880 ("The Hollow Choir · Ossuary Sessions" half cut).
   - Fix: darken the title-box background to a plain dark plate, remove the glow behind the text, and size the box to fit both lines.
2. **Unrecognisable or clipped controls.**
   - 880 and 1180 (transport strip, left): the prev button is cut off at the left edge. The repeat button is cut off at the right edge. The play button sits in a cramped striped cell.
   - 880 (EQ panel, right): the preset dropdown is cut off at the panel edge.
   - 880 (status bar, right): "Window..." is cut off.
   - 880 (time display): digits are overlapped by the frame ("0:02" is broken up).
   - Fix: give the transport its own width and let the six buttons fit with no clipping. Reflow the EQ header at narrow widths.
3. **The background is a mirrored, tiled kaleidoscope, with no fortress or Minas Morgul read.** This is a repeated pattern, and it matches the "looks bad and hurts the eyes" complaint.
   - It shows across the whole window at all sizes, and strongest in the EQ and playlist backgrounds.
   - The mint-green glow also reads as bright neon against black.
   - Fix: replace it with a single non-tiled fortress or cliff-wall plate, as in the reference. Use a dark stone base, desaturate the green glow, and reserve the bright green for small accents.

**Non-blocking**
- The cover placeholder arch is a rainbow gradient.
- The visualiser has thin grid lines and small bars that are hard to see.
- The window controls are tiny hexagons.

### Necrotic Laboratory (ref `zombieskin.png`): BLOCKING

**What works**
- There are no zombies, corpses, faces or figures. The cartoon dead are gone.
- The pipe bar at the bottom (all sizes) reads as rusty industrial plumbing with a jar.
- Panel frames are rusty metal and look plausible.

**Blocking**
1. **Eye-straining neon fills.** Large solid lime fills dominate the window.
   - They are the cover frame glow (1180 and 880, top-left, a halo around the frame), the EQ bars, the volume bar (all sizes), the visualiser bars, and the title text.
   - The saturated lime on purple is the part that reads as "kids" or gamer.
   - Fix: drop the lime to a dim sickly yellow-green with lower saturation and brightness. Use it only for thin lines, LEDs and the active state, and do not fill whole bars or add a glow halo around the cover.
2. **Text is hard to read in the heavy faux-bold display font.** The title and artist ("CRYPT BELLS", "THE HOLLOW CHOIR · OSSUARY SESSIONS") are lime on dark in a blocky font, and the letterforms clog at small sizes.
   - It shows at 880 and 1180 (title box) and at 1600 (top).
   - Fix: use a condensed or regular-weight font and a neutral off-white or pale tone.
3. **A flat, untextured background.** The playlist body at 1600 (large, mostly empty) is a flat purple-black slab.
   - The EQ panel does the opposite. At 1180 and 1600, a busy rust texture sits directly behind the sliders and weakens the slider tracks.
   - Fix: keep the texture at the frame and in the bottom bar, put calm dark plates behind the lists and EQ, and lay a subtle grain over the playlist.

**Non-blocking**
- The lab props from the reference (gauge, test tubes, tray) are missing. Only pipes and a jar remain.
- The purple tint is heavy.
- The orange preamp bar is the one non-green accent.
- The cover placeholder is a gradient fixture.

OVERALL: BLOCKING
