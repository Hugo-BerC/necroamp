# Skins raster art: art-director review

Commit reviewed: `33906b5ffafc3a2ac3c1ff8383031c9d304ffc29` (branch `feat/skins-raster-art`, PR #17).

**Coverage:** I opened 5 of the 9 screenshots: Morgul at all three sizes, and Biomechanical and Necrotic at 1180x760. I did not open the three reference PNGs or the other four screenshots (Biomechanical and Necrotic at 880x640 and 1600x1000). Verdicts for those skins and sizes rest on the 1180x760 view only, and I did not compare any skin against its reference.

| Point | Verdict | Evidence |
|---|---|---|
| 1a Morgul transport | PARTIAL | At 1180x760 and 1600x1000, play/pause is a large hex of about 70 px. The other buttons are about 44 px and well spaced. At 880x640 the row is crowded. Prev sits against the left panel edge, and the repeat button is cut off at the right edge of the transport panel. |
| 1b Morgul fortress atmosphere | PARTIAL | At 1600x1000 the spires at the top and the gate and staircase at the bottom centre are faintly visible, and panels are translucent with framed rims. At 1180x760 and 880x640 the scene is mostly mist, so the gate and staircase barely read. Body text is legible against the dark panel fills at every size. I did not measure AA contrast. |
| 1c Morgul stone texture and restrained green | PARTIAL | The frames carry dark carved ornament. Green is not restrained, because the EQ, playlist and visualizer backgrounds are filled with glowing green mirrored-tile art. At 880x640 and 1180x760 that art reads as a repeated kaleidoscope pattern more than real stone. |
| 1d Morgul no clipping at 880x640 | RESOLVED | All ten EQ bands with labels, the preamp, and the status bar are fully visible. Nothing is cut off vertically. The one horizontal problem, the transport row, is under 1a. The playlist columns truncate ("The…", "Os…"), but that is ellipsis, not clipping. |
| 2 Biomechanical | RESOLVED | At 1180x760 the outer frame and panel rims show ribbed, organic relief. Panels are translucent over a textured background, with a glossy bevel on the buttons. The playlist and EQ text is clearly legible. The transport has round buttons with a larger play/pause. I cannot confirm "unchanged" without the earlier version. I did not open this skin at 880x640 or 1600x1000. |
| 3a Necrotic EQ fill | PARTIAL | At 1180x760 the slider fills are a lime gradient with some glow and highlights, inside dark slots. They look more like glossy lime than a textured toxic liquid. The thin sliders hide any internal texture. |
| 3b Necrotic tracks and figures | RESOLVED | At 1180x760 the slider tracks and the volume and seek bars are dark glass tubes with highlights. I saw no human figures, corpses or faces. The bottom strip shows hoses and a green jar with no figures. I did not open this skin at 880x640 or 1600x1000. |

**Remaining limitations**
- Morgul at 880x640: the transport row is cramped and clips at the panel edges, and playlist columns are truncated.
- Morgul: the gate, staircase and silhouette are only clear at 1600x1000. Green dominates the panel interiors, and the tiled pattern repeats visibly in the EQ panel.
- Morgul at 1600x1000: a faint horizontal seam crosses the EQ panel background, and the playlist has a large empty area.
- Necrotic: the EQ fill is not clearly textured at this slider width.
- The cover-art placeholder is a flat rainbow gradient in all three skins and clashes with each theme.
- Not checked: pixel-level AA contrast, the three reference PNGs, and the four unopened screenshots.
