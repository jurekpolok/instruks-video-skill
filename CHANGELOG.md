# Changelog

## 0.1.0
First internal release.
- Document (Markdown, Word, text, Craft export) to narrated 16:9 instruction video with captions; free local Piper voice (nb, en-us, en-gb; optional de nl fr es it pt pl sv da fi).
- Five styles: flat-vector, sticker (based on animation-styles #51 by Deenu Khan, MIT), blueprint, tech-line, paper-cutout.
- Rules-based `autoplan`, one-call `draft`, verbatim mode with `verbatim-check`, on-screen text taken only from the source document.
- Pace options calm, normal, brisk; layout lint (`check`), contact sheet, stills, render, finish (-14 LUFS).
- English voices with commercial-safe licences: `en_US-kristin-medium` (en, en-us) and `en_GB-cori-high` (en-gb), both public domain (LibriVox). The Mycroft alan voice (all rights reserved) and the lessac voice (research-only data) are not used.
- Autoplan: a `machine` scene is only made for kitchen/household appliance nouns (oppvaskmaskin, dishwasher, oven, kaffemaskin ...). Sentences naming a printer, router, laptop and similar (`office_device` in `autoplan-keywords.json`) become device-screen / step-person scenes in the office set with desk and laptop.
- Local review page with timed notes, `notes`, `status`; `translate` to other languages.
