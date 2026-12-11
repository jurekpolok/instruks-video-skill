# BCC instruction-video skill: design (draft, awaiting approval)

Status: approved direction 2026-12-11. Repo: github.com/jurekpolok/instruks-video-skill (private). Do not push without the user's yes.

## Intent
Internal BCC teams give the skill a document (MD file or Craft Docs page export, plus images). The skill turns it into a script and
a scene plan, asks which visual style and which language, produces a finished narrated 16:9 instruction video, and hands over a local
review page where the user annotates the video and copies the notes back to the agent for a revision round.
Works for anyone with a Claude licence (Claude Code on a Mac). No paid accounts needed: Piper voice is the default.

## Goals / non-goals
- Goals: token-friendly (the AI only reads a compact `doc.json` and writes `script.md` + `scenes.json`; everything else is scripts), BCC-branded from the official design tokens, six selectable styles, one-command revisions from review notes.
- Non-goals (v1): posting anywhere, live-action footage, 3D characters in v1, logo files (not available; rules only), Windows support.

## Flow (who does what)
| Step | Done by | Output |
|---|---|---|
| 1 Ingest | script `ingest` (md/docx/craft export + images, no AI) | `doc.json` (headings, steps, image refs, word counts) |
| 2 Ask | AI: language, style, voice (Piper or ElevenLabs), length | choices in `project.json` |
| 3 Script | AI writes spoken script, one sentence per entry, from `doc.json` only | `script.md` (manus) + `script.json` |
| 4 Scene plan | AI picks scene types from the library and fills params | `scenes.json` (validated by script) |
| 5 Style preview | script renders the first 2 scenes in each style as stills | `preview.png` for the user's pick |
| 6 Voice | script: Piper per sentence (exact durations), word timings estimated | `vo.wav`, `captions.json` |
| 7 Render | script: Playwright frames to ffmpeg, parts if needed | `silent.mp4` |
| 8 Mix + finish | script: voice only (no music), -14 LUFS | `<name>.mp4` |
| 9 Review | script starts a local review page (the editing-table app) | `notes.json` + copyable text |
| 10 Revise | AI reads only open notes, edits `scenes.json`/`script.json`, scripts re-run changed steps | new version |

## Key decisions needing approval
1. **One shared vector scene engine, five 2D styles as themes** (flat vector, sticker, blueprint, tech-line, paper cut-out): one scene library
   (people, machine, sign, checklist, phone, picture insert, step list, warning), themes change look via SVG filters and CSS (outline, paper texture,
   line-only, grid). Reason: hand-coding each style per video would cost many tokens. Trade-off: the result is in the same family as the approved
   previews, not pixel-identical. Clean 3D (three.js) is kept as a later add-on pack, not v1.
2. **Look = the approved previews** (user decision 11 Dec 2026: official tokens not needed): BCC green #1f8a5b / #2fb37a, ink #0f2a1f, hi-vis #e8f03a, shirt blue #2b4c9b, Montserrat 600/700/800.
3. **Pictures**: user images shown as inserts in a themed frame (screenshots, site photos); also used as reference by the AI when picking scene types.

## Review app (editing-table)
Original stores notes in Claude's artifact DB (`window.claude.use('db')`), which does not exist locally. v1: keep the UI, replace storage with a tiny
local Node server writing `notes.json` next to the video, keep "Copy notes as text", load fonts locally. Agent reads only `done:false` notes.

## Files (planned)
`SKILL.md` (short), `tokens/`, `scripts/` (ingest, plan-validate, voice, render, mix, preview, review-server), `engine/`, `styles/<name>/theme.json`,
`library/` (scene types, people, props), `review-app/`, `examples/` (the oppvask chapter as a regression test).
