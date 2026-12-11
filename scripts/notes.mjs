#!/usr/bin/env node
// notes.mjs <project> [--all] [--done id,id|all] [--reply "text"]
// Prints open review notes compactly: <id> [m:ss.cc] text | pin x% y% | drawing | vN
// --done marks notes done (and --reply sets the reply shown to the reviewer).
import fs from 'node:fs';
import path from 'node:path';

const a = process.argv.slice(2);
const opt = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const P = path.resolve(a.find((x, i) => !x.startsWith('--') && !['--done', '--reply'].includes(a[i - 1])) || '');
const f = path.join(P, 'review', 'notes.json');
let notes = []; try { notes = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
const fmt = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(2).padStart(5, '0'); };
const done = opt('--done'), reply = opt('--reply');
if (done) {
  const ids = done === 'all' ? notes.filter((n) => !n.done).map((n) => n.id) : done.split(',').map((s) => s.trim());
  let c = 0;
  for (const n of notes) if (ids.includes(n.id)) { n.done = true; if (reply) n.reply = reply; c++; }
  fs.writeFileSync(f + '.tmp', JSON.stringify(notes, null, 1)); fs.renameSync(f + '.tmp', f);
  console.log(`NOTES marked done: ${c}${c !== ids.length ? ' (unknown ids: ' + ids.filter((i) => !notes.some((n) => n.id === i)).join(',') + ')' : ''}`);
} else {
  const list = notes.filter((n) => a.includes('--all') || !n.done).sort((x, y) => x.t - y.t);
  if (!list.length) console.log('NOTES none open');
  else {
    console.log(`NOTES ${list.length} open`);
    for (const n of list) console.log(`${n.id} [${fmt(n.t)}] ${n.text || '(no text)'}` + (n.x != null ? ` | pin ${Math.round(n.x * 100)}% ${Math.round(n.y * 100)}%` : '') + (n.strokes && n.strokes.length ? ' | drawing' : '') + (n.ver ? ' | ' + n.ver : ''));
  }
}
