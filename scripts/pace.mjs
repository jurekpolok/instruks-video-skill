#!/usr/bin/env node
// pace.mjs <project>: counts on-screen words per dense scene (from scenes.json params) and writes <project>/pace.json
// {pace, holds:{sceneId:seconds}, words:{sceneId:n}}. voice.py inserts the holds as silence after each scene's last sentence.
// Prints the estimated video length if timing.json exists.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const P = path.resolve(process.argv[2] || '');
const here = path.dirname(fileURLToPath(import.meta.url));
const table = JSON.parse(fs.readFileSync(path.join(here, 'pace.json'), 'utf8'));
const rd = (f) => { try { return JSON.parse(fs.readFileSync(path.join(P, f), 'utf8')); } catch { return null; } };
const proj = rd('project.json'), plan = rd('scenes.json');
if (!proj || !plan) { console.error('PACE ERROR: need project.json and scenes.json in ' + P); process.exit(1); }
const pc = table[proj.pace];
if (!pc || proj.pace === 'dense_types') { console.error('PACE ERROR: project.json "pace" must be calm|normal|brisk (ask the user)'); process.exit(1); }

const SKIP = new Set(['id', 'type', 'file', 'src', 'image', 'img', 'icon', 'at', 'on', 'sentence', 'sentences', 'cast', 'props', 'color', 'colour', 'pos', 'position', 'anim', 'kind', 'who', 'size', 'x', 'y', 'chip', 'pauseAfter']);
const looksId = (s) => !/\s/.test(s) && /^[a-z0-9_.\/-]+$/.test(s);
const words = (v, key) => {
  if (typeof v === 'string') return SKIP.has(key) || looksId(v) ? 0 : (v.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
  if (Array.isArray(v)) return v.reduce((n, x) => n + words(x, key), 0);
  if (v && typeof v === 'object') return Object.entries(v).reduce((n, [k, x]) => n + words(x, k), 0);
  return 0;
};
const holds = {}, counts = {};
for (const sc of plan.scenes || []) {
  const dense = table.dense_types.includes(sc.type);
  const n = dense ? words(sc.params || {}, '') : 0;
  counts[sc.id] = n;
  let h = Math.max(0, n - pc.word_threshold) * pc.word_pause;
  h = Math.min(h, pc.hold_cap);
  if (typeof sc.pauseAfter === 'number') h = sc.pauseAfter;
  else if (typeof sc.params?.pauseAfter === 'number') h = sc.params.pauseAfter;
  if (h > 0) holds[sc.id] = +h.toFixed(2);
}
fs.writeFileSync(path.join(P, 'pace.json'), JSON.stringify({ pace: proj.pace, holds, words: counts }, null, 1));
const total = Object.values(holds).reduce((a, b) => a + b, 0);
let len = '';
const tm = rd('timing.json'), sj = rd('script.json');
if (sj) {
  // rough estimate before voice: 2.6 words/s at normal, scaled by length_scale, plus gaps
  const w = sj.sentences.reduce((n, s) => n + s.text.split(/\s+/).length, 0);
  const est = (w / 2.6) * pc.length_scale + sj.sentences.length * pc.gap + total + 1;
  len = `, estimated length ${Math.round(est)} s (${Math.floor(est / 60)}:${String(Math.round(est % 60)).padStart(2, '0')})`;
}
if (tm) len = `, current voiced length ${tm.duration} s (re-run voice.py to apply)`;
console.log(`PACE ${proj.pace}: ${Object.keys(holds).length} scenes with reading holds, +${total.toFixed(1)} s${len}`);
