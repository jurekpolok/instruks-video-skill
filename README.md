# instruks-video (Claude skill)

Turns an instruction document (Markdown, Word, text or a Craft Docs export with images) into a narrated 16:9 instruction video, then lets you review it in a local page and revise with notes. Free local voice (Piper); ElevenLabs optional. Nothing is posted anywhere.

## Install
Requires a Mac with Claude Code, Node 20+, ffmpeg, Google Chrome and Python 3.
```
git clone <repo-url> ~/.claude/skills/instruks-video
~/.claude/skills/instruks-video/scripts/setup.sh                       # nb + en-us + en-gb
~/.claude/skills/instruks-video/scripts/setup.sh --langs de,nl,fr      # extra voices, or --langs all
~/.claude/skills/instruks-video/scripts/setup.sh --langs all --test    # also synthesises one test sentence per voice
```
Setup installs npm packages, a Python venv with Piper, the voices (Norwegian, US and UK English; about 200 MB from huggingface.co; every extra language is about 60 MB) and checks ffmpeg and Chrome. It is safe to run again.

Optional languages (Latin script, one medium Piper voice each, list in `scripts/voices.json`): `de` thorsten, `nl` pim, `fr` siwis, `es` davefx, `it` paola, `pt` faber (Brazil), `pl` gosia, `sv` nst, `da` talesyntese, `fi` harri. Setup prints `VOICES installed` and `LANGUAGES available`. Codes accepted in `project.json`: nb, no, nn, en, en-us, en-gb, de, nl, fr, es, it, pt, pl, sv, da, fi. The engine font (Montserrat latin + latin-ext) covers their diacritics.

## Use
Tell Claude Code: "lag en instruksjonsvideo av denne filen" and give it the file or the Craft export (export the page as Markdown with assets, or as zip). Claude asks once for language, style, voice, pace and length. A rules-based `autoplan` makes a first compact `plan.txt`, a cheap headless model call (`draft`, Haiku or Sonnet via `claude -p`) rewrites it into spoken sentences, and Claude only reads that one file and applies one-line patches. Output: `out/<name>.mp4`. Then it opens the review page: add notes on the film, tell Claude you are done, and it revises only what changed.

## Scripts (all print one-line results)
| script | purpose |
|---|---|
| `scripts/new-project.sh <name> [dir]` | project folder and `project.json` |
| `scripts/ingest.mjs <src> --project <dir>` | document to `doc.json` and `images/` |
| `scripts/autoplan.mjs <dir>` | doc.json to a first `plan.txt` by rules (no AI), sentences marked `~` |
| `scripts/draft.mjs <dir> [--model haiku\|sonnet\|auto]` | one headless `claude -p` call rewrites `~` sentences, validates, retries once, else keeps the autoplan |
| `scripts/dsl.mjs expand\|dump <dir>` | `plan.txt` (see `library/DSL.md`) to `script.json` + `scenes.json`, and back |
| `scripts/scene.mjs <dir> list\|set\|say\|move\|split\|merge\|delete\|add\|new\|style\|pace` | tiny patches to `plan.txt`, re-expand, report what changed and which steps are stale |
| `scripts/check.mjs <dir>`, `scripts/sheet.mjs <dir>` | compact quality problems; one contact sheet `out/sheet.png` |
| `scripts/tokens.mjs <file...>` | rough token estimate (chars / 3.6) |
| `scripts/validate.mjs`, `scripts/render.mjs` | scene plan check, stills and video |
| `scripts/pace.mjs <dir>` | reading holds for text-heavy scenes, estimated length |
| `scripts/voice.py <dir>` | Piper or ElevenLabs voice, `timing.json` (run with `.venv/bin/python`) |
| `scripts/finish.sh <dir> [vN]` | mix voice, -14 LUFS, mux |
| `scripts/review.mjs <dir> [--version vN]` | local review page |
| `scripts/notes.mjs <dir>` | open review notes, mark done |
| `scripts/status.mjs <dir>` | stale steps and next command; lists language siblings |
| `scripts/translate.mjs <dir> --to de,nl,en [--model sonnet\|haiku\|auto] [--out dir] [--glossary f.txt] [--run] [--force]` | sibling projects `<dir>-<lang>`: only the `plan.txt` texts are translated (one `claude -p` call per language, validated, one retry); `--run` continues with pace, voice, check, render, finish per language. Images with text are not translated |

Try it: `docs/sample/sample.md` (short, Norwegian) or `docs/sample/kontor-nyansatt.md` (about 25 steps, Norwegian). `draft.mjs` needs the `claude` CLI on PATH (your own login); without it, edit `plan.txt` by hand. Token budget: Claude reads SKILL.md plus `plan.txt` once (about 2-3k tokens) and writes only patches; the text-heavy step runs in a separate cheap call.

## Credits and licences
Piper voices: rhasspy/piper-voices (see each voice's licence on huggingface.co). Montserrat via `@fontsource/montserrat` (OFL).

## Other languages
After a video is finished: `node scripts/translate.mjs ~/instruks-videos/<name> --to de,nl --run`. Glossary file lines are `term=translation` (all languages) or `de: term=translation`. Address form per language: du (nb, sv, da), Sie (de), u (nl), vous (fr), usted (es), Lei (it). Pace, style and engine are kept; voice is that language's default Piper voice (edit `project.json` to change). Have a native speaker review the result.
