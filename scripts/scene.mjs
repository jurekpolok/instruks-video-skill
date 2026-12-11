#!/usr/bin/env node
// scene.mjs <project> list | set <id>.<field> <value> | unset <id>.<field> | add <scN>.<key> <value> | say <sN> "<text>"
//   | move <scN> after|before <scM> | move <scN> first|last | split <sN> | merge <scN> | delete <scN|sN>
//   | new after <scN>|first|last "<plan lines>" | style <name> | pace <calm|normal|brisk>
// Edits plan.txt (source of truth), re-expands it, prints only what changed and which pipeline steps are stale.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, TYPES, parsePlan, serializePlan, expandProject, assignIds, readJson, planPath, dumpProject, splitTop, fmtVal, unq, words } from './dsl.mjs';

const [proj, cmd, ...args] = process.argv.slice(2);
const USAGE = 'usage: scene.mjs <project> list | set <id>.<field> <value> | unset | add | say <sN> "text" | move | split <sN> | merge <scN> | delete <id> | new | style <name> | pace <p>';
if (!proj || !cmd) { console.error(USAGE); process.exit(2); }
const P = path.resolve(proj);
if (!fs.existsSync(path.join(P, 'project.json'))) { console.error('not a project folder: ' + P); process.exit(2); }
const die = (m) => { console.error('ERR ' + m); process.exit(1); };
const ALIAS = { step: 'step-person', pic: 'picture-insert', check: 'checklist', screen: 'device-screen', sign: 'sign-label', warn: 'warning', steps: 'steps-overview', sum: 'summary', title: 'title-card' };
const REPEAT = ['cast', 'prop', 'do', 'msg', 'field'];
const BUL = ['items', 'steps', 'points', 'callouts', 'screen.items'];

// ---- project.json edits
if (cmd === 'style' || cmd === 'pace') {
  const v = args[0]; if (!v) die(`${cmd} needs a value`);
  if (cmd === 'pace' && !['calm', 'normal', 'brisk'].includes(v)) die('pace is calm|normal|brisk');
  const styles = fs.readdirSync(path.join(ROOT, 'styles')).filter((d) => fs.existsSync(path.join(ROOT, 'styles', d, 'theme.json')));
  if (cmd === 'style' && !styles.includes(v)) die('style is one of: ' + styles.join(', '));
  const pj = path.join(P, 'project.json'), o = readJson(pj, {}); const old = o[cmd];
  if (old === v) { console.log(`${cmd} already ${v}`); process.exit(0); }
  o[cmd] = v; fs.writeFileSync(pj, JSON.stringify(o, null, 2) + '\n');
  console.log(`OK ${cmd}: ${old ?? '-'} -> ${v}`); stale(); process.exit(0);
}

function stale() {
  try {
    const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts/status.mjs'), P], { encoding: 'utf8' });
    const m = /^STATUS [^:]*: (.*?) \|/m.exec(out); if (!m) return;
    const st = Object.fromEntries(m[1].split(' ').map((x) => x.split('=')));
    const names = ['pace', 'voice', 'render', 'finish'];
    const s = names.filter((n) => st[n] === 'stale'), t = names.filter((n) => st[n] === 'todo');
    console.log(`stale: ${s.join(' ') || '-'}${t.length ? ' | not run yet: ' + t.join(' ') : ''}`);
  } catch { /* status is advisory */ }
}

// ---- load plan
if (!fs.existsSync(planPath(P))) {
  if (!fs.existsSync(path.join(P, 'scenes.json'))) die('no plan.txt (run autoplan.mjs or write plan.txt)');
  const d = dumpProject(P); fs.writeFileSync(planPath(P), d.text); console.log(`(created plan.txt from scenes.json, ${d.ast.scenes.length} scenes)`);
}
const oldText = fs.readFileSync(planPath(P), 'utf8');
const ast = parsePlan(oldText);
if (ast.errs.length) { ast.errs.slice(0, 6).forEach((e) => console.log('ERR ' + e)); die('plan.txt does not parse: fix it first'); }
assignIds(ast);
const sceneIdx = (id) => ast.scenes.findIndex((s) => s.sid === id);
const sentLoc = (id) => { for (let i = 0; i < ast.scenes.length; i++) { const k = ast.scenes[i].sents.findIndex((s) => s.sid === id); if (k >= 0) return [i, k]; } return null; };
const needScene = (id) => { const i = sceneIdx(id); if (i < 0) die(`no scene "${id}" (scene.mjs <project> list)`); return i; };
const autoFmt = (v) => (/^-?(\d+\.?\d*|\.\d+)$/.test(v) || /^(true|false|null)$/.test(v) || /^[[{]/.test(v) ? v : fmtVal(v));
const tokOf = (k, v) => ({ k, v });
const shiftAt = (v, from, delta, upTo = Infinity) => v.replace(/^(\d+)/, (m, n) => (+n >= from && +n < upTo ? String(+n + delta) : m));
const atIdx = (v) => { const m = /^(\d+)/.exec(v || ''); return m ? +m[1] : null; };
const effChip = (i) => { for (let k = i; k >= 0; k--) if (ast.scenes[k].chip) return { ...ast.scenes[k].chip }; return { tag: 'TAG', title: 'Title' }; };

const desc = [];
// step-person scenes without cast/prop inherit from the previous step-person: keep that stable across structural edits
function inheritance() {
  let cast = [], prop = [], place = null;
  for (const sc of ast.scenes) {
    if (sc.type !== 'step-person') continue;
    const own = sc.toks.some((t) => t.k === 'cast' || t.k === 'prop');
    if (own) { cast = sc.toks.filter((t) => t.k === 'cast'); prop = sc.toks.filter((t) => t.k === 'prop'); place = sc.place || null; sc._inh = null; }
    else sc._inh = { cast, prop, place: sc.place || place };
  }
}
inheritance(); for (const sc of ast.scenes) sc._old = sc._inh;
function keepInheritance() {
  inheritance();
  for (const sc of ast.scenes) {
    if (sc.type !== 'step-person' || !sc._old || !sc._inh) continue;
    if (JSON.stringify(sc._old) === JSON.stringify(sc._inh)) continue;
    sc.toks.unshift(...sc._old.prop.map((t) => ({ ...t })).reverse(), ...sc._old.cast.map((t) => ({ ...t })).reverse());
    sc.toks = [...sc.toks.filter((t) => t.k === 'cast'), ...sc.toks.filter((t) => t.k === 'prop'), ...sc.toks.filter((t) => t.k !== 'cast' && t.k !== 'prop')];
    if (!sc.place && sc._old.place) sc.place = sc._old.place;
  }
}
const STRUCT = ['move', 'split', 'merge', 'delete', 'new'];
function setField(sc, i, field, value, mode) {
  const bullets = BUL.includes(field) || field === 'item' || field === 'bullet';
  if (field === 'type') { const t = ALIAS[value] || value; if (!TYPES.includes(t)) die('type is one of: ' + TYPES.join(' ')); sc.type = t; }
  else if (field === 'chip') { const sp = value.split(/\s+\/\s+/); sc.chip = sp.length > 1 ? { tag: sp[0], title: sp.slice(1).join(' / ') } : { tag: null, title: value }; if (sc.chip.tag === null) sc.chip.tag = effChip(i).tag; }
  else if (field === 'chip.tag' || field === 'tag') { sc.chip = { ...effChip(i), tag: value }; }
  else if (field === 'chip.title') { sc.chip = { ...effChip(i), title: value }; }
  else if (field === 'place') sc.place = value;
  else if (field === 'tr' || field === 'transition') sc.tr = value;
  else if (field === 'pause' || field === 'pauseAfter') sc.pause = value;
  else if (field === 'id') sc.id = value;
  else if (bullets) { const l = value.split('|').map((x) => x.trim()).filter(Boolean); if (mode === 'add') l.forEach((t) => sc.bullets.push({ t })); else sc.bullets = l.map((t) => ({ t })); }
  else if (field === 'sentence' && mode === 'add') sc.sents.push({ id: null, mark: false, text: value });
  else if (REPEAT.includes(field)) {
    const toks = splitTop(value, ' ');
    if (mode !== 'add') sc.toks = sc.toks.filter((t) => t.k !== field);
    toks.forEach((t) => sc.toks.push(tokOf(field, t)));
  } else {
    if (mode === 'add') die(`add works for ${[...REPEAT, ...BUL, 'sentence'].join(' ')}`);
    const f = sc.toks.findIndex((t) => t.k === field), tk = tokOf(field, autoFmt(value));
    if (f >= 0) { sc.toks[f] = tk; sc.toks = sc.toks.filter((t, j) => t.k !== field || j === f); } else sc.toks.push(tk);
  }
}

switch (cmd) {
  case 'list': {
    ast.scenes.forEach((sc) => {
      const ids = sc.sents.map((s) => s.sid), first = sc.sents[0];
      const w = words((first?.text || '').replace(/\{[^{}]*\}/g, '')).slice(0, 6).join(' ');
      console.log(`${sc.sid} ${sc.type} ${ids.length > 1 ? ids[0] + '-' + ids[ids.length - 1] : ids[0]}${sc.sents.some((s) => s.mark) ? ' ~' : ''} "${w}"`);
    });
    process.exit(0);
  }
  case 'set': case 'unset': case 'add': {
    const [target, ...rest] = args; const value = rest.join(' ');
    if (!target || (cmd !== 'unset' && !value)) die(`${cmd} <scN|sN>.<field> <value>`);
    const dot = target.indexOf('.'); const ref = dot < 0 ? target : target.slice(0, dot), field = dot < 0 ? '' : target.slice(dot + 1);
    const loc = sentLoc(ref);
    if (loc && (field === 'text' || field === '')) { const s = ast.scenes[loc[0]].sents[loc[1]]; if (cmd !== 'set') die('use set/say for sentence text'); s.text = value; s.mark = false; desc.push(`${ref}.text`); break; }
    const i = needScene(ref), sc = ast.scenes[i];
    if (!field) die('give a field: ' + ref + '.<field>');
    if (cmd === 'unset') {
      if (BUL.includes(field)) sc.bullets = []; else if (['chip', 'tr', 'pause', 'place'].includes(field)) { if (field === 'chip') sc.chip = null; else sc[field] = undefined; } else sc.toks = sc.toks.filter((t) => t.k !== field);
    } else setField(sc, i, field, value, cmd);
    desc.push(`${cmd} ${target}`);
    break;
  }
  case 'say': {
    const [sid, ...t] = args; const text = t.join(' ').trim(); if (!sid || !text) die('say <sN> "text"');
    const loc = sentLoc(sid); if (!loc) die(`no sentence "${sid}"`);
    const s = ast.scenes[loc[0]].sents[loc[1]]; s.text = text; s.mark = false; desc.push(`say ${sid}`);
    break;
  }
  case 'delete': {
    const [id] = args; if (!id) die('delete <scN|sN>');
    const loc = sentLoc(id);
    if (loc) {
      const sc = ast.scenes[loc[0]];
      if (sc.sents.length === 1) { ast.scenes.splice(loc[0], 1); desc.push(`delete ${id} (scene ${sc.sid} removed, it had only this sentence)`); break; }
      sc.sents.splice(loc[1], 1); const k = loc[1] + 1;
      sc.toks = sc.toks.filter((t) => { if (t.k !== 'do') return true; const n = atIdx(t.v); return n !== k; }).map((t) => (t.k === 'do' ? { ...t, v: shiftAt(t.v, k + 1, -1) } : t));
      desc.push(`delete ${id}`);
    } else { const i = needScene(id); ast.scenes.splice(i, 1); desc.push(`delete ${id}`); }
    break;
  }
  case 'move': {
    const [id, how, ref] = args; const i = needScene(id); if (!how) die('move <scN> after|before <scM> | first | last | to <pos>');
    const [sc] = ast.scenes.splice(i, 1);
    if (!sc.chip) sc.chip = effChipFrom(i);
    let pos;
    if (how === 'first') pos = 0; else if (how === 'last') pos = ast.scenes.length;
    else if (how === 'to') pos = Math.max(0, Math.min(ast.scenes.length, +ref - 1));
    else { const j = ast.scenes.findIndex((s) => s.sid === ref); if (j < 0) die(`no scene "${ref}"`); pos = how === 'after' ? j + 1 : j; }
    ast.scenes.splice(pos, 0, sc); desc.push(`move ${id} -> position ${pos + 1} (ids renumber)`);
    break;
    function effChipFrom(k) { for (let q = k - 1; q >= 0; q--) if (ast.scenes[q] && ast.scenes[q].chip) return { ...ast.scenes[q].chip }; return null; }
  }
  case 'split': {
    const [sid] = args; const loc = sentLoc(sid); if (!loc) die('split <sN> (the sentence that starts the new scene)');
    const [i, k] = loc; if (k === 0) die('that sentence already starts its scene');
    const sc = ast.scenes[i];
    const moved = sc.sents.splice(k); const from = k + 1;
    const nsc = { ...sc, id: null, chip: null, toks: [], bullets: sc.bullets.map((b) => ({ ...b })), sents: moved, line: 0 };
    nsc.toks = sc.toks.filter((t) => t.k !== 'do').map((t) => ({ ...t }));
    const stay = [];
    for (const t of sc.toks) { if (t.k !== 'do') { stay.push(t); continue; } const n = atIdx(t.v); if (n !== null && n >= from) nsc.toks.push({ ...t, v: shiftAt(t.v, from, -(from - 1)) }); else stay.push(t); }
    sc.toks = stay; sc.id = sc.id || null;
    ast.scenes.splice(i + 1, 0, nsc);
    desc.push(`split before ${sid}: scene ${sc.sid} now ${sc.sents.length} sentence(s), new scene after it (ids renumber)`);
    break;
  }
  case 'merge': {
    const [id] = args; const i = needScene(id); const a = ast.scenes[i], b = ast.scenes[i + 1]; if (!b) die('no next scene to merge with');
    const off = a.sents.length;
    a.sents.push(...b.sents);
    const have = new Set(a.toks.filter((t) => t.k === 'cast' || t.k === 'prop').map((t) => t.k + ':' + (splitTop(t.v || '', ',')[0].replace(/^(\w+)=.*/, '$1').replace(/[:@<>^].*$/, ''))));
    for (const t of b.toks) {
      if (t.k === 'do') a.toks.push({ ...t, v: shiftAt(t.v, 1, off) });
      else if (t.k === 'cast' || t.k === 'prop') { const key = t.k + ':' + splitTop(t.v || '', ',')[0].replace(/^(\w+)=.*/, '$1').replace(/[:@<>^].*$/, ''); if (!have.has(key)) a.toks.push(t); }
    }
    a.bullets.push(...b.bullets);
    ast.scenes.splice(i + 1, 1); desc.push(`merge ${id} + next (ids renumber; check events with scene.mjs list)`);
    break;
  }
  case 'new': {
    const [where, ...a2] = args; let ref = null, text;
    if (where === 'after') { ref = a2.shift(); text = a2.join(' '); } else { text = a2.join(' '); }
    if (!text) die('new after <scN>|first|last "<type [Chip] ... | sentence>"');
    const pa = parsePlan(text.replace(/\\n/g, '\n') + '\n');
    if (pa.errs.length || pa.scenes.length !== 1) die((pa.errs[0] || 'give exactly one scene') + '');
    let pos = ast.scenes.length;
    if (where === 'first') pos = 0; else if (where === 'after') { const j = needScene(ref); pos = j + 1; }
    ast.scenes.splice(pos, 0, pa.scenes[0]); desc.push(`new scene at position ${pos + 1} (ids renumber)`);
    break;
  }
  default: console.error(USAGE); process.exit(2);
}

// ---- write, expand, report
if (STRUCT.includes(cmd)) keepInheritance();
const oldScenes = readJson(path.join(P, 'scenes.json')), oldScript = readJson(path.join(P, 'script.json'));
fs.writeFileSync(planPath(P), serializePlan(ast));
const r = expandProject(P, { validate: true });
if (!r.ok && r.lines.some((l) => /^ERR\s+L\d+:/.test(l)) || r.line.startsWith('EXPAND FAILED')) {
  fs.writeFileSync(planPath(P), oldText); expandProject(P, { validate: false });
  r.lines.forEach((l) => console.log(l)); console.log('ROLLED BACK (plan.txt unchanged): ' + desc.join('; ')); process.exit(1);
}
console.log('OK ' + desc.join('; '));
// what changed
const ch = [];
const structural = STRUCT.includes(cmd) || (oldScript && oldScript.sentences.length !== readJson(path.join(P, 'script.json')).sentences.length);
const newScenes = readJson(path.join(P, 'scenes.json')), newScript = readJson(path.join(P, 'script.json'));
const om = new Map((oldScenes?.scenes || []).map((s) => [s.id, s])), nm = new Map(newScenes.scenes.map((s) => [s.id, s]));
for (const [id, s] of nm) { const o = om.get(id); if (!o) ch.push(`+${id}`); else for (const k of ['chip', 'type', 'sentences', 'transition', 'pauseAfter']) if (JSON.stringify(o[k]) !== JSON.stringify(s[k])) ch.push(`${id}.${k}`); if (o) { const keys = new Set([...Object.keys(o.params), ...Object.keys(s.params)]); for (const k of keys) if (JSON.stringify(o.params[k]) !== JSON.stringify(s.params[k])) ch.push(`${id}.${k}`); } }
for (const id of om.keys()) if (!nm.has(id)) ch.push(`-${id}`);
const ot = new Map((oldScript?.sentences || []).map((s) => [s.id, s.text])), nt = new Map(newScript.sentences.map((s) => [s.id, s.text]));
for (const [id, t] of nt) { if (!ot.has(id)) ch.push(`+${id}`); else if (ot.get(id) !== t) ch.push(`${id}.text`); }
for (const id of ot.keys()) if (!nt.has(id)) ch.push(`-${id}`);
console.log('changed: ' + (structural ? `structure (${oldScenes?.scenes?.length ?? '?'} -> ${newScenes.scenes.length} scenes, ids renumbered; see: scene.mjs <project> list)` : ch.length ? ch.slice(0, 12).join(' ') + (ch.length > 12 ? ` (+${ch.length - 12} more)` : '') : 'nothing in script.json/scenes.json'));
r.lines.slice(0, 6).forEach((l) => console.log(l));
console.log(r.line.replace(/^EXPAND [^|]*\|?\s*/, '') || r.line);
stale();
void unq;
