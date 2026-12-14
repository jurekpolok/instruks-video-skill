# sticker style

Source of truth: the approved video style-previews-3/out/sticker-explainer-v2.mp4 (single file
style-previews-3/styles/sticker-explainer-v2/index.html) and the 64 s kitchen version in style-previews-2.

- `original.js`  lines 8-416 of that index.html, copied verbatim (die-cut sticker routine, place()/P() pop-in, word(), card(),
                 people sprites A/B/C/D/S with IK arms, props, BGS/buildBg/drawBg backdrops with the 0.45 s peel wipe).
                 Only the page glue is replaced by a header (ctx setter, exports). Do not re-draw anything here.
- `scenes.js`    adaptation: decides WHAT goes where for each scene type, using only original.js primitives and the original shot layouts
                 (hero prop + max 2 people + one word sticker, lineup = leader + max 3, phone card 460x740, big checklist rows,
                 chapter card from previews-2). Types the original never had (checklist, summary, steps-overview, picture-insert,
                 device-screen tablet/laptop) are built from the same card()/word()/outline/shadow vocabulary. Idle breathing (+-2 %) keeps held shots alive.
- `theme.js`     binds it to the engine: `THEME_HOOKS.takeover` makes the engine skip the library scene draw, compose() draws the
                 backdrop on `out` and the scene on its own canvas (registered in THEME_LAYERS so check.mjs still sees shapes/text).
                 The caption pill and scene chip stay the engine's HTML overlays (they already match the original CSS).
- `engine/main.js` has three inert lines for this (ENGINE_PREPARED, takeover guard, chapter in compose info); other styles are unaffected.
- No skill decor (kitchen / changing room) for sticker; backdrops cycle green, cream, green, navy, cream, deep green, ... per wipe group.
