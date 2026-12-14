---
name: instruks-video
description: Turn an instruction document (Markdown, Word .docx, text, or a Craft Docs export with images) into a finished narrated 16:9 instruction video with captions, and a local review page for revision notes. Use when the user says "instruction video", "instruksjonsvideo", "lag en video av denne instruksjonen", "make a how-to video from this doc", "docs to video", "gjør denne veiledningen om til video", or hands over a guide/SOP/Craft page and wants a video. Free local Piper voice (Norwegian, English; optional de nl fr es it pt pl sv da fi). Never posts or uploads anything.
---

# instruks-video

`$SK` = this folder (normally `~/.claude/skills/instruks-video`). Projects live OUTSIDE it (ask where, default `~/instruks-videos/<name>`). Every step is a script that prints one compact line: read that line, nothing else.

## Token rules (follow strictly)
- Read as little as possible: never the source doc, `doc.json`, images, `timing.json`, `scenes.json`, `script.json`, `schema.json` or `SCENE-TYPES.md`. The only text you read is the script outputs, `plan.txt` once, and `library/DSL.md` only if you must write plan lines yourself.
- Write as little as possible: never create or rewrite JSON. The video is defined by `plan.txt` (compact DSL). Change it with `scene.mjs` one-line patches. The heavy writing is done by `draft.mjs` (a cheap model), not by you.
- Do not paste file contents into the chat. View ONE contact sheet, not many stills.

## 0. Setup (once)
`$SK/scripts/setup.sh` prints `SETUP OK` or what is missing (node 20+, ffmpeg, Chrome, python 3.10-3.13).

## 1. Ingest
```
$SK/scripts/new-project.sh <name> <parent-dir>
node $SK/scripts/ingest.mjs <file.md|.docx|.txt|.zip|craft-folder> --project <project>
```
Craft Docs: export the page as Markdown with assets (or zip). Read the one-line summary and the WARN lines only (missing images, long sections).

## 2. Ask the user: ONE message with all of this
1. Narration language (never assume; nb, en, en-gb, de, nl, fr, es, it, pt, pl, sv, da, fi; only the installed ones work: `ls $SK/voices/*.onnx`). 2. Style: `flat-vector`, `sticker`, `blueprint`, `tech-line`, `paper-cutout` (previews in `$SK/docs/previews/`). 3. Voice: do not ask; the built-in free Piper voice is used. Only if env `ELEVENLABS_API_KEY` is set may you also offer `elevenlabs` as an optional extra (then ask for the voice id); never mention it otherwise. 4. Pace: `calm` (long pauses, much screen text), `normal`, `brisk`. 5. Rough length and anything to leave out. Mention the ingest WARN lines.
Write the answers with ONE command, never sed or hand edits: `node $SK/scripts/set.mjs <project> lang=nb style=sticker pace=normal voice.engine=piper` (dot paths, JSON-typed values, prints the result; later changes of style/pace work the same). Do not continue until answered.

## 3. Plan (scripts write it, you do not)
```
node $SK/scripts/autoplan.mjs <project>      # rules, no AI: first plan.txt, sentences marked ~
node $SK/scripts/draft.mjs <project>         # one headless call (haiku/sonnet) rewrites ~ sentences, fixes types, validates
```
`draft.mjs` prints the model, tokens and `validate OK`. On `DRAFT FALLBACK: edit plan.txt yourself` rewrite the `~` sentences yourself: read `$SK/library/DSL.md`, edit `plan.txt` with scene.mjs (`say`, `set`), 8-16 words per sentence, spoken language, numbers spelled as read aloud, product and menu names exactly as in the doc, no invented facts (ask when the doc is unclear).
**VERBATIM MODE.** When the document is a finished reading script, or the user says the text must be read as written: use `node $SK/scripts/autoplan.mjs <project> --verbatim` and do NOT run `draft.mjs` (no rewriting). Sentences are the document's words (cut only at . ! ? ; and at a dash/comma when > 16 words or > 100 chars, numbers like "fire tusen" never split); nothing is invented (no intro, overview, summary, outro); the document title becomes the chapter card, clip headings become chips, headings marked "(leses ikke)" / "(kapittelkort ...)" are chips, never spoken. After every expand run `node $SK/scripts/verbatim-check.mjs <project>`: it must print `VERBATIM OK`; otherwise it prints the first differing words (fix with `scene.mjs say`, never reword). The autoplan is only a first draft: improve scene types with patches (device-screen with `msg=them=Name@09:12:"..."`, `machine clock="7:00>8:00" timer="1 t"`, `@kitchen`/`@changing-room`), keep every word.

**ON-SCREEN TEXT COMES FROM THE DOCUMENT (all modes).** Every on-screen string (chips, labels, signs, checklist items, phone/message texts and bubbles, callouts, captions) must be taken from, or be a short extract of, the source document. Never invent sentences, names, times or labels. If a device-screen needs more content than the document provides, use neutral placeholder rows (ghost rows, generic app chrome such as "Meldinger"/"Skriv en melding") instead of invented text, or drop the `msg=` lines. `node $SK/scripts/verbatim-check.mjs <project>` lists violations as `NOT IN SOURCE: <scene> ...` (exit 0, `--strict` exits 1); `check.mjs` runs it automatically for verbatim projects. Fix by quoting the document, then re-run.

## 4. Review the plan once, fix with patches
Read `plan.txt` ONCE (it is the only text you read). Fix only what is wrong:
```
node $SK/scripts/scene.mjs <project> list                       # id, type, first words
node $SK/scripts/scene.mjs <project> say s5 "New spoken text."
node $SK/scripts/scene.mjs <project> set sc3.type picture-insert   # set sc3.title "..." | sc3.chip "TAG / Title" | sc3.image x.png
node $SK/scripts/scene.mjs <project> move|split|merge|delete|add|new ...   # see header of scene.mjs
```
Every patch re-expands and prints what changed plus the stale steps. After bulk edits: `node $SK/scripts/dsl.mjs expand <project>` (writes script.json/scenes.json, validates, prints `validate OK` or errors with plan line numbers). Then:
```
node $SK/scripts/pace.mjs <project>      # reading holds + estimated length: tell the user; adjust if far from the wish
node $SK/scripts/check.mjs <project>     # layout lint, exit 1 on problems. Works before voice (ESTIMATED timing, says so) and exact after voice; re-run it after step 5
```
Order: expand -> (verbatim-check) -> pace -> check (optional here) -> voice -> check (exact) -> sheet. check.mjs hints only name events the scene type accepts. "frozen" lines on checklist/summary scenes with long reading holds are advisory. A `words ... need` line suggests a total `pauseAfter` (it replaces the automatic reading hold): `scene.mjs <project> set sc2.pauseAfter 3`.
Existing project without plan.txt: `node $SK/scripts/dsl.mjs dump <project>` makes one from scenes.json + script.json.

## 5. Voice
`$SK/.venv/bin/python $SK/scripts/voice.py <project>` prints `DURATION x s, N sentences, M re-synthesised` (only changed sentences are re-synthesised). Tell the user the real length BEFORE rendering.

## 6. Sheet, render, finish
```
node $SK/scripts/sheet.mjs <project>                 # writes out/sheet.jpg: one frame per scene, downscaled
node $SK/scripts/check.mjs <project>                 # exact layout lint now that voice timing exists (needs voice first for exact results)
node $SK/scripts/render.mjs <project> stills sc2,sc8,45.5   # scene ids or seconds, only for scenes check.mjs flagged: prints PNG paths
node $SK/scripts/render.mjs <project> video
$SK/scripts/finish.sh <project> v1                   # mix + mux, prints levels and duration check
```
Read `out/sheet.jpg` once (overlaps, clipped labels, wrong image, empty frames). Fix with patches, `check.mjs`, re-sheet. `finish.sh` writes `out/<name>.mp4` (voice only).

## 7. Review and revisions
`node $SK/scripts/review.mjs <project>` (run it in the background) opens the editing-table page; the user adds timed notes and says "done"; then stop that server process. Then:
```
node $SK/scripts/notes.mjs <project>      # open notes only: id [m:ss.cc] text | pin | drawing
node $SK/scripts/status.mjs <project>     # plan/pace/voice/render/finish: done|stale|todo + exact next command (re-expands plan.txt itself)
```
Map each note time to its scene (`scene.mjs list`, timing from `status`/`pace` output), change ONLY what the note asks with `scene.mjs` patches (never rewrite files), then run only the stale steps (sentence edits: voice + render + finish; scene edits: render + finish; style/pace: pace + voice + render + finish). Finish with the next label (`v2`, `v3`...). Mark handled notes: `notes.mjs <project> --done id1,id2 --reply "short text"`. Ask when a note is ambiguous. `review.mjs <project> --version v1` compares an older cut.

## 8. Other languages (ASK at the end, every time)
After `finish.sh` (and again once the review loop is closed) ask the user exactly: **"Do you also want this video in other languages? Available: <installed Piper languages from `ls $SK/voices/*.onnx`, as language names>."** If yes (languages chosen):
```
node $SK/scripts/translate.mjs <project> --to de,nl --run     # [--model sonnet|haiku] [--glossary terms.txt] [--out dir]
```
It makes sibling projects `<project>-<lang>` (one cheap model call per language, only texts translated) and runs pace, voice, check, render, finish for each, one line per step. Read only those lines. Tell the user: a native speaker should check on-screen text and sentences; images/screenshots are NOT translated (the script lists them). A language whose voice is not installed: `$SK/scripts/setup.sh --langs de,nl` (or `--langs all`), then repeat the question once more with the new languages. Revisions of a translation are patches on its own `plan.txt`. `status.mjs` lists the language siblings.

## Model use
The skill works with any model. The heavy text step (turning the document into spoken sentences and scene types) is done by `draft.mjs` through `claude -p` (Haiku for English, Sonnet for Norwegian and other languages; `--model haiku|sonnet|auto`). The interactive session can be the cheapest model that can follow the DSL: it only asks the question, runs scripts, reads `plan.txt` once and applies one-line patches. `scripts/tokens.mjs <file...>` estimates tokens (chars/3.6). `translate.mjs` uses Sonnet by default (`--model haiku` is cheaper for English).

## Rules
- Never post, upload, email or publish anything; the output stays in the project folder.
- Never print, log or store secrets. The ElevenLabs key is read only from env `ELEVENLABS_API_KEY`; one request per video, never retried in a loop. `draft.mjs` sends only the DSL spec, plan.txt, language and pace to the model.
- Language, style and pace are the user's choice: always ask, never default silently. The voice is Piper unless the user has set ELEVENLABS_API_KEY and wants ElevenLabs.
- If a script fails, read its one-line error, fix the input (plan.txt via patches), not the script. If setup problems persist, tell the user which tool is missing.
- Lineups carry no ticks/counts unless you write `tick`/`count` events (only when the sentence checks people); checklist ticks follow the spoken words one by one. Do not touch `engine/`, `library/`, `styles/` unless the user asks for engine changes. `scenes.json`/`script.json` are generated: edit `plan.txt` only.
