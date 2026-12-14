#!/usr/bin/env node
// check.mjs <project> [--style name] [--max 20]   Layout lint without rendering a video or looking at frames.
// Loads the engine headlessly, samples every scene (start+0.5 s, each event, middle, end/hold) through window.layoutAt(t)
// (engine/debug.js: screen-space boxes of text, cards, images, people) and prints ONE LINE per problem plus CHECK OK / CHECK n problems.
// Detects: element in the caption zone (bottom 170 px) or scene-chip zone (top-left 420x120); text/cards cut by the frame edge;
//   text wider than the card/pill it sits on; overlapping labels; people overlapping > 30 %; frozen stretches (no visible motion
//   >= 3 s, camera drift ignored); missing images (picture-insert refs); too many on-screen words for the scene length (3 words/s,
//   calm 2.5, brisk 3.5). Works for every style (pass --style or it uses project.json). Exit code 1 on problems. ~1-3 s per scene.
// Each line ends with "-> fix:" naming the param to change. Same problem repeated over several samples is reported once.
import fs from 'node:fs'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { openEngine } from './engine-host.mjs';
import { onScreenWords } from '../library/onscreen.mjs';

const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const style = flag('--style'), MAX = +flag('--max', 20), projectArg = args[0];
if (!projectArg) { console.error('usage: check.mjs <project> [--style name] [--max 20]'); process.exit(2); }
const project = path.resolve(projectArg), rd = f => JSON.parse(fs.readFileSync(path.join(project, f), 'utf8'));
const proj = rd('project.json'), plan = rd('scenes.json'), W = 1920, H = 1080;
const CAP_Y = H - 144, CAP_X0 = 260, CAP_X1 = W - 260, CHIP_X = 420, CHIP_Y = 120, FROZEN_S = 3.0, GRID = 0.5;
const RATE = { calm: 2.5, normal: 3, brisk: 3.5 }[proj.pace || 'normal'] || 3;
const MINSCENE = (() => { try { return JSON.parse(fs.readFileSync(new URL('./pace.json', import.meta.url), 'utf8'))[proj.pace || 'normal'].min_scene; } catch { return 3; } })();
const sceneById = Object.fromEntries(plan.scenes.map(s => [s.id, s]));
// events each scene type accepts (library/schema.json), so a hint never recommends something validate.mjs rejects
const SCHEMA = JSON.parse(fs.readFileSync(new URL('../library/schema.json', import.meta.url), 'utf8')), DEFN = { 'step-person': 'stepPerson', lineup: 'lineup', checklist: 'checklist', 'device-screen': 'deviceScreen', 'picture-insert': 'pictureInsert', 'sign-label': 'signLabel', machine: 'machine', warning: 'warning', 'steps-overview': 'stepsOverview', summary: 'summary', 'title-card': 'titleCard' };
const allowedEvents = ty => SCHEMA.definitions?.[DEFN[ty]]?.properties?.events?.items?.properties?.do?.enum || [];
const PREFER = ['highlight', 'tap', 'reveal', 'tick', 'label', 'callout', 'pulse', 'shake', 'talk', 'nod', 'camera', 'zoom'];
function motionHint(sc) {
  const ty = sceneById[sc]?.type, al = allowedEvents(ty), dense = onScreenWords(sceneById[sc]) >= 6;
  let pick = PREFER.filter(e => al.includes(e) && !(dense && (e === 'zoom' || e === 'camera')));
  pick = pick.slice(0, 3); if (!pick.length) pick = al.slice(0, 3);
  const zoomy = pick.some(e => e === 'zoom' || e === 'camera');
  return `add one of the events this scene type accepts (${pick.join('/')}) inside it, spread the events over the sentence words, or shorten the scene (split sentences)${zoomy ? '; a zoom/camera event can push text under the caption, so re-run check.mjs afterwards' : ''}`;
}

const problems = [], seen = new Set();
if (proj.verbatim === true) {   // verbatim project: spoken text must equal the document and on-screen text must come from it (NOT IN SOURCE = warnings only, exit 0)
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./verbatim-check.mjs', import.meta.url)), project], { encoding: 'utf8' });
  process.stdout.write(r.stdout || ''); if (r.stderr) process.stderr.write(r.stderr);
  if (r.status === 1 || r.status === 2) problems.push(`verbatim ${(r.stdout || '').includes('VERBATIM DIFF') ? 'DIFF between plan and document' : 'check failed'}  -> fix: scene.mjs say, never reword`);
}
const P = (sc, t, key, msg, fix) => { const k = sc + '|' + key; if (seen.has(k)) return; seen.add(k); problems.push(`${sc} ${t == null ? '' : 't=' + t.toFixed(1) + ' '}${msg}  -> fix: ${fix}`); };
const moveHint = (sc, k) => {
  const ty = sceneById[sc]?.type;
  if (ty === 'picture-insert') return 'callouts[].y/side closer to the image centre, or a shorter caption';
  if (ty === 'device-screen') return 'screen scale lower or device x/y, label side:"left|right", shorter text';
  if (ty === 'step-person') return k === 'chip' ? 'prop/label y larger (lower) or text shorter' : 'props[].y smaller (wall items) or label dy negative; move people up with fewer props';
  return 'fewer items (max 4-5), shorter text, or smaller "size"';
};
const q = s => `'${s.length > 30 ? s.slice(0, 29) + '…' : s}'`;
const name = i => i.k === 'text' ? `${i.s.length > 28 ? 'text' : 'label'} ${q(i.s)}` : `${i.k === 'image' ? 'image' : 'card'} at (${i.x0},${i.y0})`;
const inter = (a, b) => ({ w: Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h: Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) });
const area = a => Math.max(0, a.x1 - a.x0) * Math.max(0, a.y1 - a.y0);

// ---- static checks: images, reading load
const imgRefs = o => { const r = []; (function walk(v) { if (typeof v === 'string') { if (/\.(png|jpe?g|webp|svg|gif)$/i.test(v)) r.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(o); return r; };
for (const sc of plan.scenes) for (const f of imgRefs(sc.params)) if (!fs.existsSync(path.join(project, f))) P(sc.id, null, 'img' + f, `image '${f}' not found (placeholder drawn)`, `copy the file to <project>/${f} (engine reads project-relative paths, e.g. images/x.png) or fix params.image`);

// No timing.json yet (check before voice): write a temporary ESTIMATED one (2.6 words/s x pace length_scale, pace gaps/holds), removed afterwards.
const tPath = path.join(project, 'timing.json'); let estimated = false;
if (!fs.existsSync(tPath)) {
  estimated = true;
  const pc = JSON.parse(fs.readFileSync(new URL('./pace.json', import.meta.url), 'utf8'))[proj.pace || 'normal'];
  let holds = {}; try { holds = rd('pace.json').holds || {}; } catch {}
  const sents = rd('script.json').sentences, sj = [], sc = []; let t = 0.4;
  const bySc = new Map(); for (const s of sents) { const w = s.text.split(/\s+/).filter(Boolean); const d = Math.max(0.8, w.length / 2.6 * pc.length_scale); const words = w.map((x, i) => ({ w: x, start: +(t + d * i / w.length).toFixed(3), end: +(t + d * (i + 1) / w.length).toFixed(3) })); sj.push({ id: s.id, start: +t.toFixed(3), end: +(t + d).toFixed(3), words }); (bySc.get(s.scene) || bySc.set(s.scene, []).get(s.scene)).push(sj.at(-1)); t += d + pc.gap; }
  let shift = 0; for (const [id, arr] of bySc) { const a = arr[0].start + shift, b = arr.at(-1).end + shift; let hold = holds[id] || 0; if (b - a + hold < pc.min_scene) hold = pc.min_scene - (b - a); if (shift) for (const x of arr) { x.start = +(x.start + shift).toFixed(3); x.end = +(x.end + shift).toFixed(3); for (const w of x.words) { w.start = +(w.start + shift).toFixed(3); w.end = +(w.end + shift).toFixed(3); } } sc.push({ id, start: +a.toFixed(3), end: +b.toFixed(3), hold: +hold.toFixed(2) }); shift += hold; }
  fs.writeFileSync(tPath, JSON.stringify({ duration: +(t + shift).toFixed(3), pace: proj.pace, estimated: true, sentences: sj, scenes: sc }));
  console.log('NOTE no timing.json yet: checking with ESTIMATED timing (run voice.py, then check again for exact results)');
}
const holdOf = {}; try { for (const x of JSON.parse(fs.readFileSync(tPath, 'utf8')).scenes || []) holdOf[x.id] = x.hold || 0; } catch {}
const t0wall = Date.now();
let eng; try { eng = await openEngine(project, style || proj.style); } catch (e) { if (estimated) fs.rmSync(tPath, { force: true }); throw e; }
try {
  await eng.page.waitForFunction('window.layoutAt && window.layoutInfo', null, { timeout: 15000 });
  const info = await eng.page.evaluate('window.layoutInfo'), chapterEnd = eng.info.chapterEnd || 0, hasCh = chapterEnd > 0;
  const at = t => eng.page.evaluate(t => window.layoutAt(t), t);
  for (const [si, sc] of info.entries()) {
    const start = si === 0 ? Math.max(sc.t0, sc.chipStart, hasCh ? chapterEnd + 0.3 : 0) : sc.t0, end = sc.t1, len = end - start;
    if (len < MINSCENE - 0.01) P(sc.id, null, 'short', `scene lasts only ${len.toFixed(1)} s (pace minimum ${MINSCENE} s)`, 'merge with a neighbour scene or add a sentence / "pauseAfter"');
    const words = onScreenWords(sceneById[sc.id]);
    if (words >= 6 && words / RATE > len + 0.05) P(sc.id, null, 'words', `${words} on-screen words need ${(words / RATE).toFixed(1)} s at ${RATE} words/s, scene lasts ${len.toFixed(1)} s`, `shorten the on-screen text, split the scene, or set "pauseAfter": ${Math.ceil((holdOf[sc.id] || 0) + words / RATE - len + 0.3)} on ${sc.id} (pauseAfter replaces the current hold of ${(holdOf[sc.id] || 0).toFixed(1)} s)`);
    // sticker pieces enter with a 1.9x 'slap' (8 frames): measure the settled frame, never the overshoot
    const SLAP = (style || proj.style) === 'sticker' ? 0.3 : 0, lo = start + 0.5 + SLAP, hi = end - 0.15, keys = new Set();
    const add = t => { for (const e of sc.events) if (t >= e.T && t < e.T + SLAP) t = e.T + SLAP; if (t >= lo - 1e-6 && t <= hi) keys.add(+t.toFixed(2)); };
    add(lo); add((start + end) / 2); add(end - 0.4); add(end - 0.2);
    for (const e of sc.events) { add(e.T + 0.6); if (e.dur > 0.8) add(e.T + e.dur + 0.1); }
    const grid = []; for (let t = lo; t <= hi + 1e-6; t += GRID) grid.push(+t.toFixed(2));
    const times = [...new Set([...grid, ...keys])].sort((a, b) => a - b), sigs = [];
    for (const t of times) {
      const L = await at(t); sigs.push([t, L.sig]); if (!keys.has(t)) continue;
      const fg = L.items.filter(i => i.layer === 'fg' && i.a >= 0.5), texts = fg.filter(i => i.k === 'text'), cards = fg.filter(i => i.k === 'box');
      for (const i of fg) {
        if (i.k === 'image' || (i.k === 'box' && i.h > 400)) continue;
        const key = i.k + (i.s || '');
        const cx = inter(i, { x0: CAP_X0, x1: CAP_X1, y0: CAP_Y, y1: H });
        if (cx.w > 4 && cx.h > 6 && i.y0 < H - 60) P(sc.id, t, 'cap' + key, `${name(i)} overlaps caption pill (${Math.round(cx.h)}px)`, moveHint(sc.id, 'cap'));
        const ch = inter(i, { x0: 0, x1: CHIP_X, y0: 0, y1: CHIP_Y });
        if (ch.w > 4 && ch.h > 2) P(sc.id, t, 'chip' + key, `${name(i)} overlaps scene chip (${Math.round(Math.min(ch.w, ch.h))}px)`, moveHint(sc.id, 'chip'));
      }
      for (const i of [...L.items.filter(i => i.layer === 'bg' && i.k === 'text' && i.a >= 0.5), ...texts, ...cards.filter(c => c.y1 - c.y0 < 400)]) {
        const d = Math.max(-i.x0, i.x1 - W, -i.y0, i.y1 - H);
        if (d > 2) P(sc.id, t, 'edge' + i.k + (i.s || ''), `${name(i)} cut by the frame edge (${Math.round(d)}px)`, i.k === 'text' ? 'move its x/y inwards (0.08-0.92), shorten the text or use side:"left|right" the other way' : 'move/shrink it (x 0.08-0.92, smaller scale)');
      }
      for (const tx of texts) {   // text wider than the card/pill it sits on
        const cx = (tx.x0 + tx.x1) / 2, cy = (tx.y0 + tx.y1) / 2;
        const host = cards.filter(c => c.x0 <= cx && c.x1 >= cx && c.y0 <= cy && c.y1 >= cy && area(c) > area(tx)).sort((a, b) => area(a) - area(b))[0];
        if (host) { const o = Math.max(host.x0 - tx.x0, tx.x1 - host.x1, host.y0 - tx.y0, tx.y1 - host.y1); if (o > 3) P(sc.id, t, 'ovf' + tx.s, `${name(tx)} overflows its box (${Math.round(o)}px)`, 'shorten the text (schema max length) or lower "size"'); }
      }
      for (let a = 0; a < texts.length; a++) for (let b = a + 1; b < texts.length; b++) {
        const A = texts[a], B = texts[b]; if (A.s === B.s) continue; const o = inter(A, B);
        if (o.w > 6 && o.h > 5) P(sc.id, t, 'ov' + [A.s, B.s].sort().join('|'), `${name(A)} overlaps ${name(B)} (${Math.round(Math.min(o.w, o.h))}px)`, 'separate them: other callouts[].side / y, delay one label (events at/dt), or shorten');
      }
      for (let a = 0; a < L.persons.length; a++) for (let b = a + 1; b < L.persons.length; b++) {
        const A = L.persons[a], B = L.persons[b], o = inter(A, B), f = o.w > 0 && o.h > 0 ? o.w * o.h / Math.min(area(A), area(B)) : 0;
        if (f > 0.3) P(sc.id, t, 'pp', `person '${A.id}' overlaps person '${B.id}' (${Math.round(f * 100)}%)`, `cast[].x further apart (>= 0.1 gap) or walk-to a different x in events`);
      }
    }
    // frozen: consecutive grid samples without a visible change
    const moved = (a, b) => { if (a.length !== b.length) return 99; let n = 0; for (let i = 0; i < a.length; i += 5) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3])) > 3 || Math.abs(a[i + 4] - b[i + 4]) > 8) n++; return n; };
    let runStart = sigs[0]?.[0];
    for (let i = 1; i <= sigs.length; i++) {
      const still = i < sigs.length && moved(sigs[i - 1][1], sigs[i][1]) <= 2;
      if (!still) { const runEnd = sigs[i - 1][0]; if (runEnd - runStart >= FROZEN_S) P(sc.id, runStart, 'frozen' + runStart, `frozen: nothing moves from t=${runStart.toFixed(1)} to ${runEnd.toFixed(1)} (${(runEnd - runStart).toFixed(1)} s)`, motionHint(sc.id)); if (i < sigs.length) runStart = sigs[i][0]; }
    }
  }
  const secs = ((Date.now() - t0wall) / 1000).toFixed(1);
  const n = problems.length; problems.slice(0, MAX).forEach(l => console.log(l)); if (n > MAX) console.log(`... +${n - MAX} more (fix these first, then re-run)`);
  console.log(n ? `CHECK ${n} problem${n > 1 ? 's' : ''}` : 'CHECK OK', `(${info.length} scenes checked in ${secs} s)`);
  process.exitCode = n ? 1 : 0;
} finally { await eng.close(); if (estimated) fs.rmSync(tPath, { force: true }); }
