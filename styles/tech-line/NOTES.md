# tech-line (patent drawing sheet)
- theme.js patches the 2D contexts of the bg/fg layers (fill/fillRect/stroke): every shape gets a light tint, a 2.3 px ink outline (constant on screen), shaded greys/dark glass get faint 45 deg hatching, shadows/glows (alpha < .3) are dropped, thick strokes (limbs) get an ink contour.
- Colour map: shirt blue, hi-vis, red/green signs kept; navy trousers -> grey; crates -> light blue; pastels -> pale tints (style()). Translucent washes / highlights now keep their alpha (the red error highlight on the machine was opaque before). Thick light strokes (check ticks) stay white; only thin light strokes fade.
- Hatching lighter: alpha .09 on fg, none on the bg layer (hoods, clock, wall shelves), 11 px gap, no hatch on round (clock-like) shapes. Floor strip hatch stays (.07).
- Numbered callouts: THEME_HOOKS.labels = true; label events, device labels and picture callouts arrive as records (THEME_FRAME.labels) and are drawn in compose as circled number (event order) + thin ink leader with a dot on the target + caps text with a paper halo and underline; pop-in from the event k.
- Sheet: cream paper + faint grid + speckle (cached), frame with edge ticks, "FIG. n" (scene number) + "SHEET n / N", rule under it draws in over 0.6 s at each scene start.
- People: THEME_HOOKS.drawPerson (people.js, ink figures) + THEME_HOOKS.person (no nets/caps/brows/cheeks, grey hair for the supervisor). Hands checked in a 2.3x camera close-up (profile walk, raised arm, front rest): plain mitten at the wrist, elbow bead, no defect found, no change.
- Params: constants INK, PAPER, OW (outline px) at the top of theme.js; hatch alpha/gap in hatchPath(); callout sizes in callouts().
- ~0.15 s/frame.
- Known gaps: no oblique/isometric props, legs are sausage limbs with a knee seam, label text is not in check.mjs text boxes, the pale circle backdrop of UI scenes keeps its thin ink outline.
