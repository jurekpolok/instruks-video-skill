# Contract between the pipeline scripts and the scene engine

Repo root = the skill folder (users clone it to `~/.claude/skills/instruks-video`). Node 20+, ffmpeg and Chrome are required; Python 3 for Piper.
Look and tokens: Montserrat 600/700/800 via `@fontsource/montserrat`; green `#1f8a5b`, green2 `#2fb37a`, ink `#0f2a1f`, hi-vis `#e8f03a`, shirt `#2b4c9b`, caption pill = dark translucent with white bold text, scene chip top-left (green TAG over white title pill), green chapter card (kicker, big title, white underline). Reference implementation of all of it: `/Users/jurek/video-creations/style-previews-2/shared/{spec.js,overlay.js}` and the approved style folders in `/Users/jurek/video-creations/style-previews-2/styles/` (flat-vector, sticker-explainer-v2, blueprint, tech-line-v2, paper-cutout-v3; clean-3d-new is NOT in v1) and the 10 s versions in `style-previews-3/styles/`.

## A project folder (one per video, created by `scripts/new-project.sh <name>`, lives outside the skill folder)
```
<project>/
  doc.json        ingest output: {title, lang?, sections:[{h, level, steps:[...], paras:[...], images:[{file,alt}]}], images:[...]}   (no AI)
  script.md       the manus: A. hook/summary, B. per-scene notes, C. spoken script (AI writes)
  script.json     {"lang":"nb|en|...","sentences":[{"id":"s1","text":"...","scene":"sc1"}]}  (AI writes; one sentence per entry, 8-16 words)
  scenes.json     scene plan, validated by scripts/validate.mjs against library/schema.json (AI writes; see below)
  project.json    {"style":"flat-vector|sticker|blueprint|tech-line|paper-cutout","voice":{"engine":"piper|elevenlabs","voice":"..."},"lang":"nb","pace":"calm|normal|brisk","resolution":[1920,1080],"fps":30}
  images/         user images (copied by ingest)
  audio/vo.wav, audio/mix.wav, timing.json   (voice step)
  out/            silent.mp4, <name>.mp4, preview.png, versions/
  review/         notes.json written by the review server
```
## timing.json (voice step output)
`{"duration":s,"sentences":[{"id":"s1","start":s,"end":s,"words":[{"w":"Start","start":s,"end":s}]}]}`. Piper is synthesised per sentence (exact sentence timing, 0.35 s gap), word times are estimated by character count inside the sentence; ElevenLabs gives real word times. Captions = sentence text split into 2 chunks (max ~42 chars per chunk) timed by word times.

## scenes.json (owned by the engine; the schema file `library/schema.json` + `library/SCENE-TYPES.md` are the truth)
```
{"chapter": {"num":3,"kicker":"...","title":"..."} | null,
 "scenes":[{"id":"sc1","chip":{"tag":"PÅ STEDET","title":"Adgangskort"},"type":"<scene type>","sentences":["s1","s2"],
            "params":{...type specific: cast, props, labels, image refs, events keyed to sentence ids/offsets...}}]}
```
Scene start/end come from the sentences' timing (first start to last end, scene boundaries = a sentence boundary), never typed in by hand. Every scene must contain at least one event/motion (no static slides), cuts at 3-14 s per scene.

## Engine entry (owned by the engine)
`engine/index.html?project=<dir>&style=<name>` loads `scenes.json`, `timing.json`, `project.json`, the style theme, sets `window.renderAt(t)` (pure function of t, seeded random) and `window.ready` (Promise). `scripts/render.mjs <project> stills <t,t,..>|video [from to]` screenshots at 1920x1080, 30 fps via Playwright (playwright-core + system Chrome, path from `$CHROME` or auto-detected), pipes to ffmpeg, parts supported. Frame parity with the shared overlay: caption pill bottom (keep bottom ~170 px free), scene chip top-left, chapter card.

## Review app contract
`scripts/review.mjs <project> [--version vN]` serves `review-app/` on localhost (random free port, opens the browser), serves `out/<name>.mp4`, stores notes at `review/notes.json` as `[{id,t,x,y,text,strokes,ver,done,reply,createdAt}]` (same fields as the original app in `review-app/index.original.html`), has a "Copy notes as text" button producing the same text format as the original. `scripts/notes.mjs <project>` prints only open notes (compact) for the agent and marks them done on request.

## Pace (user choice, asked once per video)
`project.json.pace` = `calm` | `normal` | `brisk` (the agent MUST ask; never assume). Table (owned by `scripts/pace.json`, read by voice.py, validate.mjs and the engine):
| pace | Piper speed (length_scale) | gap between sentences | min scene length | per-word reading pause on dense screens |
|---|---|---|---|---|
| calm | 1.12 | 0.6 s | 4 s | 0.30 s per on-screen word above 6 |
| normal | 1.0 | 0.35 s | 3 s | 0.22 s above 8 |
| brisk | 0.9 | 0.2 s | 2.5 s | 0.15 s above 10 |
(ElevenLabs: use the engine's speed setting 0.9/1.0/1.1 closest to the table.) **Dense screens**: scenes whose on-screen text is large (device-screen, picture-insert with labels, checklist, steps-overview, summary, sign-label, warning) get an extra silent hold after the scene's last sentence = (on-screen words - threshold) x per-word pause, capped at 3 s (calm 4 s), computed by `scripts/pace.mjs <project>` from scenes.json and written to `timing.json` as `scenes[].hold`; voice.py inserts that silence after the scene's last sentence and shifts later timings; the engine keeps the scene on screen through the hold and animates it (no frozen frame: slow zoom/idle motion, ticks arriving). Scenes may override with `"pauseAfter": seconds`. The same dial applies to caption chunk duration. The final video length is reported to the user before rendering.
