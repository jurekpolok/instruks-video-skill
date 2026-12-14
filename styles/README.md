# Styles (themes)

One scene library, many looks. A theme is `styles/<name>/theme.json` (+ optional `theme.js`). The engine draws every scene on TWO transparent
layers: `bg` (room, floor, backdrop) and `fg` (people, props, UI cards, labels). The theme post-processes the layers with a list of ops and the
engine composites `bg` then `fg` onto the 1920x1080 output. Captions, chip, chapter card and scene wipes are drawn after the theme (identical in all styles).

```json
{ "name": "sticker", "label": "Sticker explainer",
  "palette": { "mint": "#cdeedd" },                       // overrides of the shared colour table C (engine/gfx.js), applied before drawing
  "bg":   [ {"op":"filter","css":"saturate(.85)"} ],       // ops on the bg layer, in order
  "fg":   [ {"op":"outline","color":"#fff","px":9}, {"op":"shadow","dx":0,"dy":10,"blur":14,"color":"rgba(0,0,0,.3)"} ],
  "post": [ {"op":"grain","amount":.2} ],                  // ops drawn on the final frame
  "module": "theme.js" }                                   // optional, see below
```

## Ops (engine/theme.js)
| layer | op | params |
|---|---|---|
| bg, fg | `filter` | `css`: any CSS filter string (grayscale, invert, hue-rotate, sepia, contrast, blur...) |
| bg, fg | `alpha` | `a` 0..1 |
| bg | `under` | `color`: solid colour put behind the layer (blueprint blue, tech dark) |
| fg | `outline` | `color`, `px`: dilated silhouette behind the art (die-cut sticker, paper edge) |
| fg | `line` | `color`, `px`, `keep`: ring around shapes only = line drawing; `keep` = alpha of the original art kept inside |
| fg | `shadow` | `dx`,`dy`,`blur`,`color`: drop shadow / glow |
| post | `grid` | `color`,`step`,`alpha` (+ stronger line every 5th) |
| post | `grain` | `amount`,`mode`,`seed` |
| post | `tint` | `color`,`alpha`,`mode` (multiply, overlay, ...) |
| post | `vignette` | `amount` |
| post | `scanlines` | `alpha` |

## theme.js (optional, for look-specific rendering)
`export function compose({ out, bg, fg, t, OPS, POST, run, theme })` replaces the default composition (draw `bg`/`fg` canvases onto `out` yourself;
`run(canvas, ops)` runs an op list and returns a canvas). `export function post({ out, t, POST })` runs after the default composition.
Everything must be a pure function of `t` (no Date.now, seeded random only).

## Status
| style | state | what is missing |
|---|---|---|
| flat-vector | complete (reference, approved look) | |
| sticker | complete: canvas port of the MIT "Sticker explainer" (animation-styles #51), see styles/sticker/NOTES.md | |
| blueprint | stub: blue grid, white ring outline of every shape | real inner line art (edge detection or a line-art mode in the person/prop code), dimension ticks, monospace labels |
| tech-line | stub: dark, cyan glowing outlines, faint grid | thinner uniform strokes, node/circuit decoration, HUD labels |
| paper-cutout | stub: paper edge + offset shadow + grain | layered parallax (two bg layers), torn-edge shapes, slight wobble on motion |
To add real art for one style without touching the others: give the person/prop code a `theme.draw` hook (planned: `ctx.theme.stroke` width/colour used by `person()` and `props.js`) or write `theme.js` `compose`.
