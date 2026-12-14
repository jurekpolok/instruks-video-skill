# plan.txt DSL (you write this, not JSON; `scripts/dsl.mjs expand <project>` makes script.json + scenes.json)
One scene = one line: `TYPE [TAG / Title] @place key=val ... | Sentence. | Sentence.` Long lines may continue on indented lines. `#` starts a comment line. Spaces in a value need "quotes". Sentences are spoken text (8-16 words, spelled-out numbers). `~` before a sentence = still needs a spoken rewrite (remove it).
Header lines (optional, first): `lang nb` (default = project.json) and `chapter 3 | KICKER | Title` (default none; `chapter -`).

## Types and their keys (anything else `key=val` goes straight into params; `a.b=1` nests; `key=[json]` raw)
- `step-person` people at a place: `@kitchen|changing-room|corridor|office|warehouse|outdoor|plain`, `cast=`, `prop=`, `do=` (`kitchen` and `changing-room` bring counters/hood/dish racks resp. lockers/bench/hooks; `decor=false` turns that off)
- `lineup` `people=4 leader.x=.08 total=4` (default events: leader talks, others nod; NO ticks or count: write `do=1#3:tick:p1 do=1.end:count:4` only when the sentence checks people) | `checklist` `title="..."` + bullets | `steps-overview` + bullets | `summary` `title=` + bullets
- `device-screen` `device=phone|tablet|laptop screen=checklist|rows|form|message|image screen.title= screen.button=` + bullets `msg=me:"hi"` `msg=them=Kari@09:12:"long text fills the bubble"` (sender and time optional) `screen.subtitle=` `field=Label:Value`. Screens are padded with app chrome, ghost rows and an input bar, never empty
- `picture-insert` `image=file.png frame=photo|browser|plain caption="..."` + bullets = callouts | `sign-label` `text= sub= icon= color= style=`
- `machine` `appliance=machine|coffee|printer state=on` `clock="7:00>8:00"` (wall clock, hands sweep over the scene; `"7:00"` = static) `timer="1 t"` (bubble on the clock) `door=open|closed` | `warning` `title= text= icon= severity=danger|caution|info|ok` | `title-card` `kicker= title= sub=`
Aliases: step pic check screen sign warn steps sum title. Chip: `[TAG / Title]` (tag <=22, title <=30 chars); omitted = same chip as the previous scene (no wipe). `[Title]` keeps the previous tag.
Scene extras: `id=sc7` `tr=cut|wipe` `pause=1.5` (silent hold in seconds).

## cast=ID[=ROLE][:flags][@x][face]   (repeat per person; x 0..1, default spread evenly)
ID `sup` `vol` `wrk` `off` (or `v1`, `sup2`) implies the role; other ids need `ola=off`. face `<` left `>` right `^` front.
Flags (comma list): beard glasses apron gloves hidden net cap hardhat short long bald seed=9 skin=#e3b08a hair=#3a2a20 shirt=#2b4c9b. `cast=sup@.2> cast=vol:beard,glasses@.7<`
## prop=[ID=]KIND[@x][,k=v,flag]   (id defaults to kind; always give @x)
Kinds: table desk crate plates cutlery cup glass apron gloves box bin extinguisher plant pallet chair whiteboard clipboard aid-kit alarm phone clock door exit-sign sign board icon machine coffee printer zone hang laptop. Extras: on=t text= icon= color= y= w= scale= load=dirty hidden. `prop=t=table@.4 prop=c=crate@.4,on=t,load=dirty prop=m=machine@.8,hidden`
step-person without cast/prop reuses the previous step-person's people and props (write them once, then only `do=`).
## Bullets (own line, `- `) = list items by type: checklist items, steps-overview steps, summary points, device-screen items, picture-insert callouts.
`- Gloves on`  `- #a Item with id`  `- *Row to tap {icon=warning,color=orange}`  callout: `- Pick a type @.5,.3 right` (x,y 0..1 in the image, side left|right, max 4)

## Events: none written = auto (items tick/reveal/callout spread over the sentences, people talk, hidden props show). Write them only when you need exact timing.
Inline in a sentence, fires at the next word: `| Open the app and {tap:r2}press Report. ` ; or line form `do=WHEN:action:args[,k=v]`.
WHEN: `2` sentence 2 of this scene | `2#3` its 3rd word (1-based) | `2.end` | `scene` | `scene.end` | `2.5s`; suffix `+0.4`/`-0.2` seconds.
Actions (args in order): walk-to:who:x | point:who:target | pick-up:who:target | put-down:who:target | hand-over:who:to:target | hold:who:item[:pose] | release:who | talk|wave|nod|thumbs:who | work:who:target | wear:who:item | face:who:dir | tick|cross|highlight|show|hide|pulse|reveal|callout|press|tap|type:target | state:target:to (machine: state:to) | label:target:text (machine: label:text) | count:n | zoom:zoom:x:y | camera:zoom:x:y. Extras after a comma: `dur=1.2 hand=l box=[.05,.7,.17,.2]`. Targets are ids or 1-based item numbers.

Checklist/steps/summary items with no written events are timed to the spoken words: each item lights up and ticks/reveals on the first word that matches it, one by one.
`--verbatim` plans (`autoplan.mjs <project> --verbatim`) keep the document's words untouched; check with `scripts/verbatim-check.mjs <project>`. A `chapter 1 | KICKER | Title` header is the chapter card; a `title-card` has its own centred layout, so use it only when there is no chapter card with the same title.

**On-screen text must come from the document.** Every string you write in a chip, label, sign, bullet, `msg=`, `field=`, callout or `text=` must be a word-for-word extract of the source document (numbers and clock times excepted). Do not invent message texts or labels. If a phone screen needs more content than the document gives, write fewer `msg=` lines or none: the engine pads the screen with ghost rows, ghost bubbles and generic app chrome. `scripts/verbatim-check.mjs <project>` prints `NOT IN SOURCE: ...` for violations (`--strict` = exit 1).

## Example 1: people + props, one chip, sentences inline
```
step-person [PÅ STEDET / Adgangskort] @office
  cast=ola=off@.3> cast=sup:glasses@.7<
  prop=d=desk@.55,w=400 prop=l=laptop@.55,on=d prop=ic=icon@.5,y=330,icon=warning,hidden
  do=1:walk-to:ola:.45,dur=1.2
  | Er du vitne til en hendelse, {show:ic}melder du fra i appen. | Kari {point:sup:l}viser deg hvor.
step-person | Så åpner du laptopen.
```
## Example 2: picture insert (user screenshot) with callouts, then a checklist
```
picture-insert [APPEN / Fyll ut skjemaet] image=skjema.svg frame=browser caption="Skjemaet"
  - Velg type @.5,.3 right
  - Kort beskrivelse @.4,.55 left
  | Velg type og skriv kort hva som skjedde. | Så trykker du Send inn.
checklist [APPEN / Før du sender] title="Sjekk før sending"
  - Hva skjedde?
  - Hvor skjedde det?
  - Bilde lagt ved
  | Husk å si hva, hvor og legge ved bilde.
```
## Example 3: phone screen, warning, summary
```
device-screen [APPEN / Startsiden] device=phone screen=rows screen.title=Hjem
  - Mine vakter {icon=clock}
  - *Meld hendelse {icon=warning,color=orange}
  | Åpne appen og trykk på Meld hendelse.
warning [SIKKERHET / Fare] title="Ring 113" text="Ved personskade" icon=firstaid severity=danger | Er noen skadet, ring først 113.
summary [OPPSUMMERING / Husk] title="Husk" | Meld alltid fra i appen. | Ring 113 ved skade.
  - Meld i appen
  - Ring 113 ved skade
```
