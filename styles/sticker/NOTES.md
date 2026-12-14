# sticker style

Canvas port of **"51 Sticker explainer"** from https://github.com/deenukhan/animation-styles (MIT, Copyright (c) 2026 Deenu Khan (@neuraltech.ai); notice in `LICENSE-animation-styles`).
Source: `src/styles/info/info.tsx` (StickerExplainer, WordSticker, slap(), burst()), `src/kit.tsx` (Stage, Paper), `src/story.ts` (path strings P.*), reference video `media/videos/51_sticker_explainer.mp4`.
Fonts: Lilita One (SIL OFL 1.1, `engine/fonts/lilita-one-*.woff2`, licence text in `engine/fonts/LICENSE-lilita-one-OFL.txt`).

## Ported from the original (values kept, scaled by height 1080/1350 where they are lengths)
- Look: blue stage `#2342E2`, faint translucent white rounded shapes / circles (opacity .06), faint white lines (.1), paper-noise overlay (.28, brown speckle, 256 px tile baked into each backdrop).
- Every object is a die-cut sticker: white outline stroke (46 -> 40, round joins) under an ink outline (`#231613`, 10 -> 9) over flat fills of the original palette
  (teal `#5BE0BD/#3CC9A5`, yellow `#FFD23F`, pink `#FF4F7B/#FF9EC2`, orange `#E8743B/#C4532A`, peach `#F7B38A`, brown `#92480F`, sky `#BDE7FF`, cream `#FFF3B0`), white curved highlight streaks, drop shadow dx5 dy9 blur 10 `#0a1660` .55.
  Tubes (handles, steam, limbs) = white 66 / ink 36 / fill 18 pattern of the original kettle handle (`K.t`).
- Word stickers: Lilita One, white stroke .3*size, ink stroke .09*size, slight tilt, bright fill; burst sticker with the original's 12-point path (radii 92/134) and cream Lilita text; steam = pastel wavy tube strokes (the original's `steamPath` sampling).
- Motion: slap entrance (scale 1.9>.9>1.06>1, rotation 12>-5>2>0 deg over 8 frames @30 fps), animation sampled every 2 frames, jitter re-rolled every 4 frames, objects move/exit in 4-frame hops.

## Adapted (the original has one 5 s kettle scene, no people / text / screens)
- `kit.js` draws people (round head, flat skin, ink outline, white die-cut border around the whole figure, blue shirts, yellow hi-vis vest for the leader, IK arms from the engine's pose names), props (dishwasher, desk, table, door, crate, plates, clipboard, first-aid, clock, mats, building, shelf, icons ...) in the same vocabulary. Shapes are Path2D, one combined white stroke carries the shadow so a group casts one shadow.
- `scenes.js` maps the skill's scene types to shots: max 2 people + 1-2 big props + word stickers, checklist / steps / summary as one big die-cut card with a bright Lilita header whose rows slap in one by one, phone / laptop as sticker devices, numbers in labels become burst stickers, warning = burst + icon + title word. Text comes only from the plan.
- `theme.js`: `THEME_HOOKS.takeover`, backdrops per scene group (blue first, then teal, pink, yellow; shadow colour follows), chapter card, sticker styling of the HTML scene chip (Lilita) and caption pill (Montserrat in a white ink-outlined pill).
- Engine changes (inert for other styles): `engine/index.html` gets the Lilita `@font-face`; `engine/main.js` keeps its takeover / ENGINE_PREPARED hooks.
- Not in the original: stop-motion hops are 4-frame (7.5 fps) for walking people; transitions between scene groups use a white-edged colour peel (the original has none).
