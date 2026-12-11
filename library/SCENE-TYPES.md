# Scene types (what Claude writes into scenes.json)

Claude writes only JSON. Truth = `library/schema.json` (validated by `scripts/validate.mjs`). Compact reference below.

## Scene envelope
```json
{"chapter":{"num":3,"kicker":"SMALL KICKER","title":"Chapter title"} | null,
 "scenes":[{"id":"sc1","chip":{"tag":"UPPER TAG","title":"Scene title"},"type":"step-person",
   "sentences":["s1","s2"],"transition":"wipe|cut","pauseAfter":1.5,"params":{...}}]}
```
- `sentences`: ids from script.json, every sentence in exactly one scene, in order. Scene length = its sentences (+ reading hold). 3-14 s (min from pace). Scenes with the same chip merge (no wipe); `transition` overrides.
- `pauseAfter`: seconds of silent hold after the last sentence (overrides the automatic reading pause). Held scenes stay alive (slow zoom, idle motion).
- Every scene needs `params.events` (at least one). chip.tag <= 22 chars, chip.title <= 30.

## Events (all types)
`{"at":"s3","dt":0.4,"do":"tick","target":"item2","dur":1.2}`. `at` = `s3` sentence start | `s3.end` | `s3#2` word 2 (0-based) start | `s3#2.end` | `scene` | `scene.end`. `dt` seconds offset (may be negative). `dur` optional.
Words are the sentence split on spaces. Use word anchors to hit the exact spoken word. Put the visual just before the word is said (dt -0.2).
Targets: element ids you gave (cast, props, callouts, items, steps) or 1-based item numbers. Text labels in events <= 28 chars.

## step-person  (people doing an action at a place, with props)
`params`: `place` kitchen|changing-room|corridor|office|warehouse|outdoor|plain (kitchen: hood, counters with dish racks and sink, plate trolley; changing-room: lockers, bench, hooks; both drawn as foreground set dressing so die-cut/draw-on styles show them; `decor:false` removes it); `cast`[{id,role supervisor|volunteer|worker|office,seed,x 0..1,face left|right|front,scale,apron,gloves,hidden,look{skin,hair,hairStyle short|long|bald,beard,glasses,headwear net|cap|hardhat|none,shirt}}]; `props`[{id,kind,x,y,on,hidden,text,icon,color,state,scale,z,w,n,load,dirty}]; `events`.
Prop kinds: table desk crate plates cutlery cup glass apron gloves box bin extinguisher plant pallet chair whiteboard clipboard aid-kit alarm phone clock door exit-sign sign board icon machine coffee printer zone hang laptop. `on:"t1"` puts a prop on a table/desk. Wall items (sign, exit-sign, board, icon, clock, alarm, whiteboard) take `y` pixels (default ~300). `zone` = floor area (`w` px, `color`), `hang` = banner from the ceiling (`text`).
Events: `walk-to`{who,x,dur} `point`{who,target} `pick-up`{who,target,hand} `put-down`{who,target,x|on} `hand-over`{who,to,target} `hold`{who,item,pose carry|front|photo|ear|chest} `release`{who} `tick`|`cross`{target} `talk`{who} `wave`|`nod`|`thumbs`{who} `work`{who,target} (rub/press/wipe) `label`{target,text,dur} `highlight`{target} `wear`{who,item apron|gloves} `state`{target,to on|off|running|open|closed|error} `show`|`hide`{target} `face`{who,dir|target} `pulse`{target} `camera`{zoom,x,y,dur}.
```json
{"place":"kitchen","cast":[{"id":"sup","role":"supervisor","x":0.2,"face":"right"},{"id":"v1","role":"volunteer","x":0.7,"face":"left","apron":true}],
 "props":[{"id":"t","kind":"table","x":0.4},{"id":"c","kind":"crate","x":0.4,"on":"t","load":"dirty"},{"id":"m","kind":"machine","x":0.8}],
 "events":[{"at":"s1","do":"walk-to","who":"sup","x":0.45,"dur":1.4},{"at":"s1#3","do":"pick-up","who":"sup","target":"c"},{"at":"s2","do":"state","target":"m","to":"running"}]}
```
Keep the bottom 170 px and top-left 420x120 px free (caption, chip). People are ~430 px tall at scale 1; cast of 2-5 per scene.

## lineup  (several people in a row with ticks / count)
`params`: `place`, `people`[{id (default p1..),role,seed,look}], `leader`{id "lead",x,role}, `total`, `props`, `events`.
Events as step-person plus `count`{n} (shows "n / total"). Default (no events written): the leader talks per sentence and the others nod in turn; `tick`/`count` appear ONLY when written. With a leader the people start at x 0.27 so nobody overlaps the leader. Example: `{"people":[{},{},{},{}],"leader":{"x":0.08},"events":[{"at":"s2#2","do":"tick","target":"p1"},{"at":"s2#5","do":"count","n":4}]}`

## checklist  (large animated tick list)
`params`: `title`, `items` (strings or {id,text}, max 8), `events`: `tick`{target id|n} `highlight` `reveal`. Items without `reveal` events are visible from the start. Auto events (none written): each item highlights, then ticks on the first spoken word that matches it, so ticks come one by one.
`{"title":"Before you start","items":["Gloves on","Machine off"],"events":[{"at":"s3#2","do":"tick","target":1}]}`

## device-screen  (phone | tablet | laptop with an app screen)
`params`: `device`, `scale`, `x`, `screen`{kind checklist|rows|form|message|image, title, subtitle, button, items[{id,text,icon,color,sub}] | rows | fields[{id,label,value}] | messages[{id,from me|them,name,time,text <= 140}] | image "images/x.png"} (always drawn with status bar, app bar, tab bar / input bar; short lists are padded with ghost rows, short threads with grey context bubbles; message text scales up to fill the bubble), `events`.
Events: `tap`{target|x,y} `tick`{target} `press`{target:"button"} `highlight`{target} `label`{target,text,side} (callout beside the device) `reveal`{target} (item/message appears) `type`{target} (types field value) `zoom`{zoom,x,y}.
`{"device":"phone","screen":{"kind":"rows","title":"Home","items":[{"id":"r1","text":"Report incident","icon":"warning"}]},"events":[{"at":"s2#2","do":"tap","target":"r1"}]}`
Icons: warning stop fire firstaid phone info check clock photo lock mail user gear key run.

## picture-insert  (user image in a frame, callouts, zoom)
`params`: `image` ("images/file.png", missing = placeholder), `frame` photo|browser|plain, `caption`, `callouts`[{id,text,x,y (0..1 in the image),side}], `events`: `callout`{target id} `highlight`{box [x,y,w,h] 0..1} `zoom`{zoom,x,y}.
`{"image":"images/form.png","frame":"browser","callouts":[{"id":"c1","text":"Pick a type","x":0.5,"y":0.3}],"events":[{"at":"s3#1","do":"callout","target":"c1"}]}`

## sign-label  (big sign or word sticker)
`params`: `text` (<= 26), `sub`, `icon`, `color` green|red|yellow|blue|orange|#hex, `style` sign|sticker, `size`, `events`: `pulse` `shake` `sub` (shows sub) `tick`|`cross` `underline`.
`{"text":"STOP","icon":"stop","color":"red","events":[{"at":"s1#1","do":"shake"}]}`

## machine  (one big appliance with a state)
`params`: `appliance` machine (dishwasher)|coffee|printer, `state`, `scale`, `place`, `machine`{text,code,water}, `clock` ("H:MM" static or "H:MM>H:MM" hands sweep over the scene), `timer` (bubble text, e.g. "1 t", on the clock), `door` open|closed, `events`: `state`{to on|off|running|open|closed|error} `label`{text} `highlight` `pulse` `tick`.
`{"appliance":"printer","state":"on","events":[{"at":"s2","do":"state","to":"error"},{"at":"s2#3","do":"label","text":"Paper jam"}]}`

## warning  (alert card)
`params`: `title` (<= 34), `text` (<= 80), `icon` warning|stop|fire|firstaid|phone|info|lock|clock, `severity` danger|caution|info|ok, `events`: `pulse` `shake` `reveal`{target 1} (reveals the text).
`{"title":"Hot surface","text":"Wait until it is cool","icon":"fire","events":[{"at":"s1#2","do":"shake"}]}`

## steps-overview  /  summary
`steps-overview`: `title`, `steps` (strings or {id,text,icon}, 2-8; numbered), events `reveal`{target n} `highlight`. `summary`: `title`, `points` (ticked takeaways), same events. Items without reveal events appear one after another from the start. More than 4 items = two columns.
`{"title":"Three steps","steps":["Open the app","Pick a type","Send"],"events":[{"at":"s1#2","do":"reveal","target":1},{"at":"s1#5","do":"reveal","target":2}]}`

## title-card
Centred opener card (kicker pill, title, accent bar, sub) on the scene background. It is NOT the chapter card (full-bleed green, left-aligned): with a `chapter` header skip the title-card or use it for a different line.
`params`: `kicker`, `title` (<= 26), `sub`, `events`: `reveal` (shows sub at that time). `{"kicker":"TRAINING","title":"Closing shift","sub":"Five minutes","events":[{"at":"s1#2","do":"reveal"}]}`

## On-screen text counted for the reading pause (scripts/pace.mjs)
Use `import { onScreenWords, onScreenTexts, DENSE_TYPES } from '../library/onscreen.mjs'` (pure, no DOM). Dense types: device-screen, picture-insert, checklist, steps-overview, summary, sign-label, warning.
| type | params that count as on-screen text |
|---|---|
| step-person | props[].text, label events' text |
| lineup, machine | label events' text |
| checklist | title, items[].text |
| device-screen | screen.title/button, items/rows[].text, fields[].label/value, messages[].text, label events |
| picture-insert | caption, callouts[].text |
| sign-label | text, sub |
| warning | title, text |
| steps-overview | title, steps[].text |
| summary | title, points[].text |
| title-card | kicker, title, sub |
Hold = (words - threshold) x per-word pause (pace table), written to timing.json `scenes[{id,hold}]`; the engine keeps the scene until last sentence end + hold, then wipes. `pauseAfter` in the scene wins.

## Rules of thumb
- One idea per scene; vary types (people, screen, picture, sign) across a video; no two identical layouts in a row.
- Time visuals to words (`s3#2`), not to guesses; every spoken action should have a visible event.
- Text: short labels only; they auto-shrink but stay readable at <= the schema max lengths.
- Place people between x 0.08 and 0.92; leave gaps of >= 0.1 between people.
