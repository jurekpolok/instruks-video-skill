#!/usr/bin/env node
// verbatim-check.mjs <project>   Compares the plan's spoken sentences (joined, in order) with the READABLE text of doc.json
// (meta paragraphs and headings marked "leses ikke" excluded). Whitespace, punctuation, case and dashes are ignored.
// Prints VERBATIM OK (n words) or the first differing words with context; exit 1 on a difference.
import fs from 'node:fs'; import path from 'node:path';
import { expandProject, readJson } from './dsl.mjs';
import { readableSections, normWords } from './verbatim-lib.mjs';
const P = path.resolve(process.argv[2] || '');
if (!fs.existsSync(path.join(P, 'doc.json'))) { console.error('no doc.json in ' + P + ' (run ingest.mjs first)'); process.exit(2); }
if (fs.existsSync(path.join(P, 'plan.txt'))) { try { expandProject(P, { validate: false }); } catch { /* the check below reports missing script */ } }
const script = readJson(path.join(P, 'script.json'), null);
if (!script) { console.error('no script.json: run dsl.mjs expand first'); process.exit(2); }
const src = normWords(readableSections(readJson(path.join(P, 'doc.json'))).flatMap((r) => r.text).join(' '));
const plan = normWords(script.sentences.map((s) => s.text).join(' '));
let i = 0; const n = Math.min(src.length, plan.length);
while (i < n && src[i] === plan[i]) i++;
if (i === n && src.length === plan.length) { console.log(`VERBATIM OK (${plan.length} words, ${script.sentences.length} sentences identical to the source)`); process.exit(0); }
const ctx = (a, k) => a.slice(Math.max(0, k - 4), k).join(' ') + ' [' + (a.slice(k, k + 5).join(' ') || '<end>') + ']';
console.log(`VERBATIM DIFF at word ${i + 1}: plan "${ctx(plan, i)}" vs source "${ctx(src, i)}"  (plan ${plan.length} words, source ${src.length})  -> fix the sentence with scene.mjs say, never reword`);
process.exit(1);
