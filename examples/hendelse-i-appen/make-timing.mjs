// Fabricates script.json + timing.json (no real voice): ~0.07 s per character, normal pace gap 0.35 s,
// and inserts the reading-pause hold after dense scenes exactly like voice.py/pace.mjs would (normal: 0.22 s per on-screen word above 8, max 3 s).
import fs from 'node:fs';
import { onScreenWords, DENSE_TYPES } from '../../library/onscreen.mjs';
const sc = JSON.parse(fs.readFileSync('scenes.json', 'utf8')).scenes, S = JSON.parse(fs.readFileSync('sentences.json', 'utf8'));
const text = Object.fromEntries(S.map(s => [s.id, s.text]));
let t = 0.6; const sentences = [], scenes = [];
for (const s of sc) {
  for (const id of s.sentences) {
    const ws = text[id].split(/\s+/), tot = text[id].length; let c = 0; const words = ws.map(w => { const a = t + c * 0.07; c += w.length + 1; return { w, start: +a.toFixed(3), end: +(t + Math.min(c - 1, tot) * 0.07).toFixed(3) }; });
    sentences.push({ id, start: +t.toFixed(3), end: +(t + tot * 0.07).toFixed(3), words }); t += tot * 0.07 + 0.35;
  }
  const n = DENSE_TYPES.includes(s.type) ? onScreenWords(s) : 0, hold = s.pauseAfter ?? Math.min(3, Math.max(0, (n - 8) * 0.22));
  scenes.push({ id: s.id, hold: +hold.toFixed(2), words: n }); t += hold;
}
fs.writeFileSync('script.json', JSON.stringify({ lang: 'nb', sentences: S }, null, 1));
fs.writeFileSync('timing.json', JSON.stringify({ duration: +(t + 0.6).toFixed(2), sentences, scenes }));
console.log('duration', t.toFixed(1), scenes.map(s => `${s.id}:${s.words}w/+${s.hold}s`).join(' '));
