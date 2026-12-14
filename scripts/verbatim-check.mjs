#!/usr/bin/env node
// verbatim-check.mjs <project>   Compares the plan's spoken sentences (joined, in order) with the READABLE text of doc.json
// (meta paragraphs and headings marked "leses ikke" excluded). Whitespace, punctuation, case and dashes are ignored.
// Prints VERBATIM OK (n words) or the first differing words with context; exit 1 on a difference.
// Second check (all projects, also run by check.mjs when project.json has verbatim:true): every ON-SCREEN string in scenes.json (chips, labels,
// bubble/msg texts and names, sign texts, checklist items, callouts, titles) must come from the source doc. Words not found in doc.json (numbers,
// clock times and the per-language "onscreen_generic" allowlist in autoplan-keywords.json excepted) print as "NOT IN SOURCE: sc8 message 'text' -> words".
// Exit code stays as above (0 = loud warning only); --strict makes NOT IN SOURCE exit 1. Fix: use a short extract of the document, or neutral ghost rows.
import fs from 'node:fs'; import path from 'node:path';
import { expandProject, readJson } from './dsl.mjs';
import { onScreenTexts } from '../library/onscreen.mjs';
import { readableSections, normWords } from './verbatim-lib.mjs';
const STRICT = process.argv.includes('--strict');
const P = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || '');
if (!fs.existsSync(path.join(P, 'doc.json'))) { console.error('no doc.json in ' + P + ' (run ingest.mjs first)'); process.exit(2); }
if (fs.existsSync(path.join(P, 'plan.txt'))) { try { expandProject(P, { validate: false }); } catch { /* the check below reports missing script */ } }
const script = readJson(path.join(P, 'script.json'), null);
if (!script) { console.error('no script.json: run dsl.mjs expand first'); process.exit(2); }
const src = normWords(readableSections(readJson(path.join(P, 'doc.json'))).flatMap((r) => r.text).join(' '));
const plan = normWords(script.sentences.map((s) => s.text).join(' '));
let i = 0; const n = Math.min(src.length, plan.length);
while (i < n && src[i] === plan[i]) i++;
let code = 0;
if (i === n && src.length === plan.length) console.log(`VERBATIM OK (${plan.length} words, ${script.sentences.length} sentences identical to the source)`);
else {
const ctx = (a, k) => a.slice(Math.max(0, k - 4), k).join(' ') + ' [' + (a.slice(k, k + 5).join(' ') || '<end>') + ']';
console.log(`VERBATIM DIFF at word ${i + 1}: plan "${ctx(plan, i)}" vs source "${ctx(src, i)}"  (plan ${plan.length} words, source ${src.length})  -> fix the sentence with scene.mjs say, never reword`);
code = 1; }

// ---- on-screen text must come from the document
const scenesP = path.join(P, 'scenes.json');
if (fs.existsSync(scenesP)) {
  const proj = readJson(path.join(P, 'project.json'), {}), lang = String(proj.lang || 'en').slice(0, 2);
  const kw = readJson(new URL('./autoplan-keywords.json', import.meta.url).pathname, {}).onscreen_generic || {};
  const allow = new Set([...(kw.en || []), ...(kw[lang] || [])].flatMap((x) => normWords(x)));
  const docAll = readJson(path.join(P, 'doc.json'), {}), srcAll = [];
  (function walk(v, k) { if (typeof v === 'string') { if (k !== 'source' && !/\.(png|jpe?g|svg|webp|gif)$/i.test(v)) srcAll.push(...normWords(v)); } else if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) walk(x, kk); })(docAll);
  const srcSet = new Set(srcAll);
  const stem = (w) => w.slice(0, Math.max(4, w.length - 3));
  const stems = new Set(srcAll.map(stem));
  const known = (w) => /\d/.test(w) || w.length < 2 || allow.has(w) || srcSet.has(w) || stems.has(stem(w)) || (w.length >= 5 && [...srcSet].some((x) => x.length >= 4 && w.startsWith(stem(x))));
  const bad = [];
  for (const sc of readJson(scenesP, { scenes: [] }).scenes) {
    const strs = [['chip', sc.chip?.tag], ['chip', sc.chip?.title], ...onScreenTexts(sc).map((t) => ['text', t])];
    const p = sc.params || {};
    if (sc.type === 'device-screen') { strs.push(['subtitle', p.screen?.subtitle]); (p.screen?.messages || []).forEach((m) => strs.push(['sender', m.name])); }
    (p.props || []).forEach((q) => { if (q.text) strs.push(['prop', q.text]); });
    const seen = new Set();
    for (const [kind, t] of strs) {
      if (!t || seen.has(t)) continue; seen.add(t);
      const miss = normWords(t).filter((w) => !known(w));
      if (miss.length) bad.push(`NOT IN SOURCE: ${sc.id} ${sc.type} ${kind} "${t}" -> ${miss.join(' ')}`);
    }
  }
  if (bad.length) { bad.forEach((b) => console.log(b)); console.log(`NOT IN SOURCE: ${bad.length} on-screen string(s) are not from the document -> use a short extract of the source text, or neutral ghost rows / generic app chrome (never invented sentences)`); if (STRICT) code = 1; }
  else console.log('ONSCREEN OK (every on-screen string comes from the document or the generic allowlist)');
}
process.exit(code);
