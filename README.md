# instruks-video (Claude skill)

Turns an instruction document (Markdown, Word `.docx`, plain text or a Craft Docs export with images) into a narrated 16:9 instruction video with captions, then lets you review the film in a local page and revise it with timed notes. The voice is free and local (Piper); everything is rendered on your own machine. Nothing is posted, uploaded or e-mailed anywhere.

Version 0.1.0. Licence: internal use, to be decided (see "Licences and credits").

## What it does
1. `ingest` reads the document into `doc.json` and copies its images.
2. `autoplan` (rules, no AI) writes a first scene plan, `plan.txt`, in a compact DSL. `draft` (one cheap headless `claude -p` call) rewrites the marked sentences into spoken language. For a finished reading script use verbatim mode instead (see below).
3. `voice` synthesises the narration with Piper and measures word timing. `check`, `sheet` and `render stills` let you look at the result before the film is rendered.
4. `render` draws every frame in headless Chrome, `finish` mixes voice (-14 LUFS) and muxes `out/<name>.mp4`.
5. `review` opens a local editing-table page where you add timed notes; Claude applies only what the notes ask for and re-renders the stale steps.

Claude Code drives all of this: you say "lag en instruksjonsvideo av denne filen" (or "make an instruction video of this file"), Claude asks once for language, style, pace and length, and then runs the scripts. Claude only reads one-line script results and `plan.txt` once; the heavy text work runs in the cheap `draft` call.

## Requirements
- macOS with Claude Code (the scripts also run on Linux if Chrome and ffmpeg are installed, but only macOS is tested)
- Node.js 20 or newer
- ffmpeg
- Google Chrome (or Chromium, Edge, Brave; set `CHROME=/path/to/binary` if it is not found)
- Python 3.10 to 3.13 (Piper needs onnxruntime wheels; 3.14 may fail)
- The `claude` CLI on PATH and logged in, for `draft.mjs` and `translate.mjs` (without it, edit `plan.txt` by hand)
- Internet for the first setup only (npm packages, Piper, voices from huggingface.co); a run afterwards needs no network except the optional `claude -p` calls

## Install
```
git clone https://github.com/jurekpolok/instruks-video-skill.git ~/.claude/skills/instruks-video   # private repo: needs a GitHub login with access (gh auth login)
~/.claude/skills/instruks-video/scripts/setup.sh                       # nb + en-us + en-gb
~/.claude/skills/instruks-video/scripts/setup.sh --langs de,nl,fr      # extra voices, or --langs all
~/.claude/skills/instruks-video/scripts/setup.sh --langs all --test    # also synthesises one test sentence per voice
```
Setup checks the tools, runs `npm install`, creates a Python venv with Piper and downloads the voices (Norwegian, US and UK English; about 200 MB, every extra language about 60 MB). It is safe to run again (first run about 30 s on a fast connection, repeat run under 1 s) and prints `SETUP OK` at the end. Restart Claude Code (or start a new session) so the skill is picked up.

Projects live outside the skill folder, by default in `~/instruks-videos/<name>`.

## Use
```
$SK/scripts/new-project.sh my-video ~/instruks-videos
node $SK/scripts/ingest.mjs guide.md --project ~/instruks-videos/my-video
node $SK/scripts/set.mjs ~/instruks-videos/my-video lang=nb style=sticker pace=normal voice.engine=piper
node $SK/scripts/autoplan.mjs ~/instruks-videos/my-video        # add --verbatim for a finished reading script
node $SK/scripts/draft.mjs ~/instruks-videos/my-video           # not in verbatim mode
node $SK/scripts/dsl.mjs expand ~/instruks-videos/my-video
$SK/.venv/bin/python $SK/scripts/voice.py ~/instruks-videos/my-video
node $SK/scripts/check.mjs ~/instruks-videos/my-video
node $SK/scripts/sheet.mjs ~/instruks-videos/my-video           # out/sheet.jpg, one frame per scene
node $SK/scripts/render.mjs ~/instruks-videos/my-video video
$SK/scripts/finish.sh ~/instruks-videos/my-video v1
```
`$SK` is the skill folder. Normally you do not type this yourself: Claude follows `SKILL.md`.

### Styles
Five looks, same scenes and same plan (previews in `docs/previews/`):
- `flat-vector` - clean flat colours, the default look
- `sticker` - die-cut stickers on a coloured backdrop, Lilita One word stickers, stop-motion jitter. Based on the MIT-licensed "animation-styles" #51 sticker explainer by Deenu Khan (see credits)
- `blueprint` - white line drawing on blueprint blue
- `tech-line` - dark background, glowing cyan outlines
- `paper-cutout` - paper pieces with soft shadows

Change later with `scripts/set.mjs <project> style=blueprint` and render again.

### Pace
`calm` (long pauses, much screen text), `normal`, `brisk`. Dense screens get an automatic reading hold; `scripts/pace.mjs <project>` prints the holds and the estimated length. A single scene can be changed with `scene.mjs <project> set sc2.pauseAfter 3`.

### Languages
Narration languages: nb (also no, nn), en (en-us), en-gb, and optionally de, nl, fr, es, it, pt (Brazil), pl, sv, da, fi. One Piper voice each (medium; en-gb is a high-quality voice), list in `scripts/voices.json`. Install the extra voices with `setup.sh --langs ...`; setup prints `VOICES installed` and `LANGUAGES available`.

Translate a finished video into other languages (Claude asks for this at the end of every run):
```
node scripts/translate.mjs <project> --to de,nl --run     # [--model sonnet|haiku|auto] [--glossary terms.txt] [--out dir] [--force]
```
It writes sibling projects `<project>-<lang>`: only the texts in `plan.txt` are translated (one `claude -p` call per language, validated, one retry); `--run` continues with pace, voice, check, render and finish for each language. Without `--run` it only writes and validates the plans. Glossary file lines are `term=translation` (all languages) or `de: term=translation`. Address form per language: du (nb, sv, da), Sie (de), u (nl), vous (fr), usted (es), Lei (it). Style, pace and engine are kept. Have a native speaker check the result.

### Review app
`node scripts/review.mjs <project>` starts a local server on 127.0.0.1 (random port) and opens the editing-table page: play the film, add notes at the current time (pins and drawings too), then tell Claude "done". Stop the server with Ctrl-C (or kill the process). Then:
- `node scripts/notes.mjs <project>` lists open notes, `--done id1,id2 --reply "text"` marks them handled
- `node scripts/status.mjs <project>` shows which steps are stale and the exact next command
- `review.mjs <project> --version v1` compares an older cut

### Verbatim mode
When the document already is a finished reading script (or the text must be read as written): `node scripts/autoplan.mjs <project> --verbatim` and skip `draft.mjs`. Sentences are the document's own words (cut only at `. ! ? ;`, and at a dash or comma when a sentence is longer than 16 words or 100 characters); nothing is invented (no intro, overview, summary or outro); the document title becomes the chapter card; headings marked "(leses ikke)" or "(kapittelkort ...)" become on-screen chips and are never spoken. `node scripts/verbatim-check.mjs <project>` must print `VERBATIM OK` (`--strict` exits 1 otherwise); `check.mjs` runs it for verbatim projects.

### Source-text rule
Every on-screen string (chips, labels, signs, checklist items, message bubbles, callouts, captions) must come from the source document, word for word or as a short extract. Nothing is invented: if a device screen needs more content than the document gives, the engine pads it with neutral ghost rows and generic app chrome. `verbatim-check.mjs` prints `NOT IN SOURCE: ...` for violations. Numbers, clock times and a small per-language list of generic UI words are exempt.

## Scripts
All print one-line results. `scripts/` overview:

| script | purpose |
|---|---|
| `new-project.sh <name> [dir]` | project folder and `project.json` |
| `ingest.mjs <src> --project <dir>` | document to `doc.json` and `images/` |
| `set.mjs <dir> key=value ...` | safe `project.json` edits (dot paths) |
| `autoplan.mjs <dir> [--verbatim]` | `doc.json` to a first `plan.txt` by rules |
| `verbatim-check.mjs <dir> [--strict]` | sentences and on-screen text against the source |
| `draft.mjs <dir> [--model haiku\|sonnet\|auto]` | one `claude -p` call rewrites the `~` sentences |
| `dsl.mjs expand\|dump <dir>` | `plan.txt` to `script.json` + `scenes.json`, and back |
| `scene.mjs <dir> list\|set\|say\|move\|split\|merge\|delete\|add\|new\|style\|pace` | one-line patches to `plan.txt` |
| `pace.mjs <dir>` | reading holds, estimated length |
| `voice.py <dir>` | Piper voice (run with `.venv/bin/python`), `timing.json` |
| `check.mjs <dir>`, `sheet.mjs <dir>` | layout lint; contact sheet `out/sheet.jpg` |
| `render.mjs <dir> stills ...\|video` | stills or the silent video |
| `finish.sh <dir> [vN]` | mix voice, -14 LUFS, mux to `out/<name>.mp4` |
| `review.mjs`, `notes.mjs`, `status.mjs` | review page, open notes, stale steps |
| `translate.mjs <dir> --to de,nl [--run]` | sibling projects in other languages |
| `tokens.mjs <file...>` | rough token estimate |

Try it: `docs/sample/printer-setup-en.md` (short, English, good for `--verbatim`), `docs/sample/sample.md` (short, Norwegian), `docs/sample/kontor-nyansatt.md` (about 25 steps, Norwegian), `docs/sample/kontor-sv.md` (Swedish). Two finished example plans are in `examples/`.

## Troubleshooting
- `Chrome not found`: install Google Chrome (or Chromium, Edge, Brave), or point to it: `CHROME="/path/to/Chrome" scripts/setup.sh`. Render, check and sheet all need it.
- `piper-tts install failed`: Piper needs a Python with onnxruntime wheels (3.10 to 3.13). `brew install python@3.12`, delete `.venv`, run `PYTHON=$(which python3.12) scripts/setup.sh`. Log: `/tmp/instruks-pip.log`.
- `ffmpeg missing` or `node 20+ missing`: `brew install ffmpeg node`, open a new terminal, run `scripts/setup.sh` again.
- `voice ... download failed`: huggingface.co is unreachable (VPN or proxy); run setup again, it only fetches what is missing.
- `draft.mjs` or `translate.mjs` fail with `claude` not found: run `claude` once to log in, or edit `plan.txt` by hand.
- A language is missing in the voice list: `scripts/setup.sh --langs de` (or `--langs all`).
- `check.mjs` reports a layout problem: it names the scene, time and a fix; apply it with `scene.mjs` and run `check.mjs` again.
- The skill does not show up in Claude Code: the folder must be `~/.claude/skills/instruks-video` (with `SKILL.md` directly inside); start a new session.

## Known limitations
- Bold and other inline formatting is lost at ingest (the text is read as plain text).
- Images that contain text (screenshots, photos of signs) are shown as they are and are not translated; `translate.mjs` lists them.
- Device screens are generic: phone, tablet and laptop with rows, forms or chat bubbles; no real app mock-ups. Phone and screen texts come only from the document, so a thin document gives ghost rows.
- Only Latin-script languages are supported (Piper medium voices; the engine font covers Latin and Latin Extended).
- Piper voices are single-speaker medium-quality voices; names and product terms may be mispronounced (write them phonetically in `plan.txt` if needed).
- Rendering is frame by frame in Chrome: about real time or slower per video minute.
- ElevenLabs is an optional extra, only used when the environment variable `ELEVENLABS_API_KEY` is set.

## Licences and credits
Licence of this skill: internal use, to be decided (TODO: the owner chooses a licence before any wider distribution).

Voices (Piper, downloaded by `setup.sh` from huggingface.co/rhasspy/piper-voices; each voice has its own licence in its `MODEL_CARD`, checked 2026-12):
| voice | language | dataset licence |
|---|---|---|
| `no_NO-talesyntese-medium` | nb, nn | CC0 |
| `en_US-kristin-medium` | en, en-us | public domain (LibriVox recordings; model card: "License: public domain") |
| `en_GB-cori-high` | en-gb | public domain (LibriVox recordings; model card: "License: public domain") |
| `de_DE-thorsten-medium` | de | CC0 |
| `nl_NL-pim-medium` | nl | CC0 |
| `fr_FR-siwis-medium` | fr | CC-BY 4.0 (attribution required: SIWIS database, University of Edinburgh) |
| `es_ES-davefx-medium` | es | CC0 |
| `it_IT-paola-medium` | it | CC0 |
| `pt_BR-faber-medium` | pt | CC0 |
| `pl_PL-gosia-medium` | pl | CC0 |
| `sv_SE-nst-medium` | sv | CC0 |
| `da_DK-talesyntese-medium` | da | CC0 |
| `fi_FI-harri-medium` | fi | CC0 |

Piper itself (`piper-tts`) is MIT licensed; the voices are downloaded, never bundled in this repository. Other English Piper voices (for example `en_GB-alan-medium`, `en_US-lessac-medium`, `en_US-ryan-medium`, `en_US-hfc_*`) carry non-commercial, research-only or unclear licences and are deliberately not used; check the `MODEL_CARD` of any voice you add yourself with `voice.voice` in `project.json`.

Fonts and code:
- Montserrat via `@fontsource/montserrat`: SIL Open Font License 1.1
- Lilita One via `@fontsource/lilita-one`: SIL Open Font License 1.1 (`engine/fonts/LICENSE-lilita-one-OFL.txt`)
- The `sticker` style is based on the "animation-styles" #51 sticker explainer by Deenu Khan, MIT licence (`styles/sticker/LICENSE-animation-styles`)
- npm dependencies: `playwright-core` (Apache-2.0), `mammoth` (BSD-2-Clause)
- Images in `docs/sample/` and `examples/` were made for this repository
