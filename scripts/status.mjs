#!/usr/bin/env node
// status.mjs <project>: which pipeline steps are done / stale, and the exact next command.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expandProject } from './dsl.mjs';

const P = path.resolve(process.argv[2] || '');
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!fs.existsSync(path.join(P, 'project.json'))) { console.error('not a project folder: ' + P); process.exit(2); }
const proj = JSON.parse(fs.readFileSync(path.join(P, 'project.json'), 'utf8'));
const name = proj.name || path.basename(P);
const mt = (f) => { try { return fs.statSync(path.join(P, f)).mtimeMs; } catch { return 0; } };
const partsM = () => { try { return Math.max(0, ...fs.readdirSync(path.join(P, 'out')).filter((x) => /^silent\.part_.*\.mp4$/.test(x)).map((x) => mt('out/' + x))); } catch { return 0; } };
const planTxt = path.join(P, 'plan.txt'), hasPlan = fs.existsSync(planTxt);
// plan.txt is the source of truth: re-expand (idempotent, only rewrites script/scenes.json when the content changed) so mtimes mean something.
let exp = null; if (hasPlan) { try { exp = expandProject(P, { validate: false }); } catch (e) { exp = { ok: false, line: String(e.message || e) }; } }
const T = { doc: mt('doc.json'), plan: mt('plan.txt'), script: mt('script.json'), scenes: mt('scenes.json'), proj: mt('project.json'), pace: mt('pace.json'), timing: mt('timing.json'),
  silent: Math.max(mt('out/silent.mp4'), partsM()), final: mt('out/' + name + '.mp4'), mix: mt('audio/mix.wav') };
const asks = ['style', 'lang', 'pace'].filter((k) => !proj[k]);
const S = '\x20', node = 'node ' + R + '/scripts/', py = R + '/.venv/bin/python ' + R + '/scripts/';
const steps = [];
const add = (n, state, cmd) => steps.push({ n, state, cmd });
add('ingest', T.doc ? 'done' : 'todo', `${node}ingest.mjs <source> --project ${P}`);
add('choices', asks.length ? 'todo' : 'done', asks.length ? 'ASK the user: ' + asks.join(', ') + ' (+ voice, length), then edit project.json' : '');
const marked = hasPlan ? (fs.readFileSync(planTxt, 'utf8').match(/\|\s*~/g) || []).length : 0;
add('plan', !hasPlan ? 'todo' : T.plan < T.doc ? 'stale' : exp && !exp.ok ? 'stale' : marked ? 'todo' : 'done',
  !hasPlan || T.plan < T.doc ? `${node}autoplan.mjs ${P} && ${node}draft.mjs ${P}` : exp && !exp.ok ? `fix plan.txt (${exp.line}); ${node}dsl.mjs expand ${P}` : `${node}draft.mjs ${P}   (${marked} ~ sentences still need a spoken rewrite; if draft falls back, rewrite them with scene.mjs say)`);
const paceStale = T.pace < Math.max(T.scenes, T.proj);
add('pace', !T.pace ? 'todo' : paceStale ? 'stale' : 'done', `${node}pace.mjs ${P}`);
add('voice', !T.timing ? 'todo' : T.timing < Math.max(T.script, T.pace, T.proj) ? 'stale' : 'done', `${py}voice.py ${P}`);
add('render', !T.silent ? 'todo' : T.silent < Math.max(T.timing, T.scenes, T.proj) ? 'stale' : 'done', `${node}render.mjs ${P} video`);
add('finish', !T.final ? 'todo' : T.final < Math.max(T.silent, T.timing) ? 'stale' : 'done', `${R}/scripts/finish.sh ${P} v<N>`);
let notes = 0; try { notes = JSON.parse(fs.readFileSync(path.join(P, 'review', 'notes.json'), 'utf8')).filter((n) => !n.done).length; } catch {}
console.log('STATUS ' + name + ': ' + steps.map((s) => `${s.n}=${s.state}`).join(' ') + ` | open notes ${notes}`);
const next = steps.find((s) => s.state !== 'done');
if (next) console.log(`NEXT (${next.n}${next.state === 'stale' ? ', stale' : ''}): ${next.cmd}`);
else console.log(notes ? `NEXT: ${node}notes.mjs ${P}  (revise, then re-run only stale steps)` : `NEXT: ${node}review.mjs ${P}`);
