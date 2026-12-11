#!/usr/bin/env node
// dsl.mjs expand <project> [--no-validate] | dump <project> [--force]
// plan.txt (compact DSL, see library/DSL.md) <-> script.json + scenes.json. Also a library for scene/autoplan/draft.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TYPES = ['step-person', 'lineup', 'checklist', 'device-screen', 'picture-insert', 'sign-label', 'machine', 'warning', 'steps-overview', 'summary', 'title-card'];
const ALIAS = { step: 'step-person', person: 'step-person', pic: 'picture-insert', check: 'checklist', screen: 'device-screen', sign: 'sign-label', warn: 'warning', steps: 'steps-overview', sum: 'summary', title: 'title-card' };
const BULLET_KEY = { checklist: 'items', 'steps-overview': 'steps', summary: 'points', 'picture-insert': 'callouts', 'device-screen': 'screen.items' };
const REPEAT = new Set(['cast', 'prop', 'do', 'msg', 'field']);
const ROLE = { sup: 'supervisor', supervisor: 'supervisor', vol: 'volunteer', volunteer: 'volunteer', v: 'volunteer', wrk: 'worker', work: 'worker', worker: 'worker', w: 'worker', off: 'office', office: 'office', o: 'office' };
const ROLE_OUT = { supervisor: 'sup', volunteer: 'vol', worker: 'wrk', office: 'off' };
const FACE = { '<': 'left', '>': 'right', '^': 'front' }, FACE_OUT = { left: '<', right: '>', front: '^' };
// action -> alternatives of positional args (longest first); everything else is written k=v after a comma
const ARGS = {
  'walk-to': [['who', 'x']], point: [['who', 'target']], 'pick-up': [['who', 'target']], 'put-down': [['who', 'target']], 'hand-over': [['who', 'to', 'target']],
  hold: [['who', 'item', 'pose'], ['who', 'item']], release: [['who']], talk: [['who']], wave: [['who']], nod: [['who']], thumbs: [['who']], work: [['who', 'target']], wear: [['who', 'item']], face: [['who', 'dir']],
  tick: [['target']], cross: [['target']], highlight: [['target'], []], show: [['target']], hide: [['target']], pulse: [['target'], []], shake: [['target'], []], reveal: [['target'], []],
  callout: [['target']], press: [['target']], tap: [['target']], type: [['target']], underline: [['target'], []], sub: [[]],
  state: [['target', 'to'], ['to']], label: [['target', 'text'], ['text']], count: [['n']], zoom: [['zoom', 'x', 'y'], ['zoom']], camera: [['zoom', 'x', 'y'], ['zoom']],
};
export const ACTIONS = Object.keys(ARGS);

// ---------------------------------------------------------------- low level text helpers
export const words = (t) => String(t).trim().split(/\s+/).filter(Boolean);
export function splitTop(s, sep) {
  const out = []; let cur = '', q = false, d = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '\\') cur += s[++i] ?? ''; else if (c === '"') q = false; continue; }
    if (c === '"') { q = true; cur += c; continue; }
    if (c === '[' || c === '{') d++; else if (c === ']' || c === '}') d--;
    if (d === 0 && (sep === ' ' ? /\s/.test(c) : c === sep)) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  out.bad = q || d !== 0;
  return sep === ' ' ? Object.assign(out.filter((x) => x !== ''), { bad: out.bad }) : out;
}
export function unq(s) {
  if (/^"(?:[^"\\]|\\.)*"$/s.test(s)) { try { return JSON.parse(s); } catch { /* fall through */ } }
  let o = ''; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '\\' && s[i + 1] === '"') { o += '"'; i++; } else if (c !== '"') o += c; }
  return o;
}
export function coerce(raw) {
  if (raw === undefined) return true;
  if (/^[[{]/.test(raw)) return JSON.parse(raw);
  if (raw.includes('"')) return unq(raw);
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(raw)) return Number(raw);
  if (raw === 'true') return true; if (raw === 'false') return false; if (raw === 'null') return null;
  return raw;
}
export const fmtNum = (n) => String(n).replace(/^(-?)0\./, '$1.');
export function fmtVal(v) {
  if (typeof v === 'number') return fmtNum(v);
  if (typeof v === 'boolean') return String(v);
  if (v === null) return 'null';
  if (typeof v === 'string') return /^[\p{L}\p{N}_.\/%#+-]+$/u.test(v) && !/^-?(\d+\.?\d*|\.\d+)$/.test(v) && !/^(true|false|null)$/.test(v) && !/^[[{]/.test(v) ? v : JSON.stringify(v);
  return JSON.stringify(v);
}
const isScalar = (v) => ['string', 'number', 'boolean'].includes(typeof v);
const splitKV = (s) => { const i = s.indexOf('='); return i < 0 ? [s, undefined] : [s.slice(0, i), s.slice(i + 1)]; };
const normType = (t) => ALIAS[t] || t;
export class DslError extends Error {}

// ---------------------------------------------------------------- parse plan.txt -> AST
// AST: {lang, chapter(undefined|null|obj), scenes:[{type,chip,id,tr,pause,place,toks:[{k,v,line}],bullets:[{t,line}],sents:[{id,mark,text,line}],line}]}
export function parsePlan(text) {
  const errs = [], ast = { lang: null, chapter: undefined, scenes: [] };
  const E = (line, msg, hint) => errs.push(`L${line}: ${msg}${hint ? '  -> ' + hint : ''}`);
  let cur = null;
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const addSents = (part, line) => {
    for (let seg of part.split('|')) {
      seg = seg.trim(); if (!seg) continue;
      let id = null, mark = false, m;
      if ((m = /^\((\w+)\)\s*/.exec(seg))) { id = m[1]; seg = seg.slice(m[0].length); }
      if (seg.startsWith('~')) { mark = true; seg = seg.slice(1).trim(); }
      if (!seg) { E(line, 'empty sentence'); continue; }
      cur.sents.push({ id, mark, text: seg, line });
    }
  };
  const topPipe = (s) => { let q = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '|') return i; } return -1; };
  const addTokens = (head, line) => {
    const toks = splitTop(head, ' ');
    if (toks.bad) E(line, 'unclosed quote or bracket', 'close the " or [ ] { }');
    for (const t of toks) {
      let m;
      if (t.startsWith('[') && t.endsWith(']') && !cur.chipSeen) { cur.chipSeen = true; const inner = t.slice(1, -1).trim(); const sp = inner.split(/\s+\/\s+/); const parts = sp.length > 1 ? [sp[0], sp.slice(1).join(' / ')] : inner.includes('/') ? [inner.slice(0, inner.indexOf('/')), inner.slice(inner.indexOf('/') + 1)] : [null, inner]; cur.chip = { tag: parts[0] === null ? null : parts[0].trim(), title: parts[1].trim() }; continue; }
      if (t.startsWith('@') && t.length > 1) { cur.place = t.slice(1); continue; }
      if ((m = /^([A-Za-z_][\w.-]*)=([\s\S]*)$/.exec(t))) {
        const [, k, v] = m;
        if (k === 'id') cur.id = v; else if (k === 'tr' || k === 'transition') cur.tr = v; else if (k === 'pause' || k === 'pauseAfter') cur.pause = v;
        else cur.toks.push({ k, v, line });
        continue;
      }
      E(line, `cannot read "${t.slice(0, 30)}"`, 'header tokens are key=value, @place or [TAG / Title]; sentences go after |');
    }
  };
  lines.forEach((raw, i) => {
    const line = i + 1, tr = raw.trim();
    if (!tr || tr.startsWith('#')) return;
    const isBullet = /^-\s+/.test(tr);
    if (isBullet) { if (!cur) return E(line, 'bullet before any scene'); cur.bullets.push({ t: tr.replace(/^-\s+/, '').trim(), line }); return; }
    if (!/^\s/.test(raw) && !tr.startsWith('|')) {
      const first = tr.split(/\s+/)[0];
      if (first === 'lang') { ast.lang = tr.split(/\s+/)[1] || null; cur = null; return; }
      if (first === 'chapter') {
        cur = null; const rest = tr.slice(7).trim();
        if (rest === '-' || rest === 'none' || rest === '') { ast.chapter = null; return; }
        const p = rest.split('|').map((x) => x.trim()); let num;
        if (/^\d+$/.test(p[0])) num = +p.shift(); else if (p[0] === '') p.shift();
        if (!p.length) return E(line, 'chapter needs a title', 'chapter 3 | KICKER | Title');
        const ch = {}; if (num !== undefined) ch.num = num; if (p.length > 1) { ch.kicker = p[0]; ch.title = p[1]; } else ch.title = p[0];
        ast.chapter = ch; return;
      }
      const type = normType(first);
      if (!TYPES.includes(type)) { E(line, `unknown scene type "${first}"`, 'types: ' + TYPES.join(' ')); cur = { type: 'step-person', chip: null, toks: [], bullets: [], sents: [], line, bad: true }; ast.scenes.push(cur); return; }
      cur = { type, chip: null, id: null, toks: [], bullets: [], sents: [], line };
      ast.scenes.push(cur);
      const body = tr.slice(first.length);
      const p = topPipe(body);
      addTokens(p < 0 ? body : body.slice(0, p), line);
      if (p >= 0) addSents(body.slice(p + 1), line);
      return;
    }
    if (!cur) return E(line, 'indented line before any scene');
    const p = topPipe(tr);
    if (p === 0) addSents(tr.slice(1), line);
    else { addTokens(p < 0 ? tr : tr.slice(0, p), line); if (p > 0) addSents(tr.slice(p + 1), line); }
  });
  for (const sc of ast.scenes) if (!sc.sents.length && !sc.bad) E(sc.line, `scene "${sc.type}" has no sentences`, 'add  | Spoken sentence.');
  ast.errs = errs;
  return ast;
}

// ---------------------------------------------------------------- serialize AST -> plan.txt
export function serializeScene(sc, prevChip) {
  const head = [sc.type];
  const chipSame = prevChip && sc.chip && prevChip.tag === sc.chip.tag && prevChip.title === sc.chip.title;
  if (sc.chip && !chipSame) head.push(`[${sc.chip.tag === null ? '' : sc.chip.tag + ' / '}${sc.chip.title}]`);
  if (sc.place) head.push('@' + sc.place);
  if (sc.id) head.push('id=' + sc.id);
  if (sc.tr) head.push('tr=' + sc.tr);
  if (sc.pause !== undefined && sc.pause !== null) head.push('pause=' + sc.pause);
  const tok = (t) => (t.v === undefined ? t.k : `${t.k}=${t.v}`);
  const rest = sc.toks.filter((t) => !REPEAT.has(t.k)).map(tok);
  const out = [head.concat(rest).join(' ')];
  for (const key of ['cast', 'prop', 'msg', 'field']) { const l = sc.toks.filter((t) => t.k === key).map(tok); if (l.length) out.push('  ' + l.join(' ')); }
  for (const t of sc.toks.filter((t) => t.k === 'do')) out.push('  ' + tok(t));
  for (const b of sc.bullets) out.push('  - ' + b.t);
  for (const s of sc.sents) out.push('  | ' + (s.id ? `(${s.id}) ` : '') + (s.mark ? '~ ' : '') + s.text);
  return out.join('\n');
}
export function serializePlan(ast) {
  const out = [];
  if (ast.lang) out.push('lang ' + ast.lang);
  if (ast.chapter === null) out.push('chapter -');
  else if (ast.chapter) { const c = ast.chapter; out.push('chapter ' + [c.num, c.kicker, c.title].filter((x) => x !== undefined && x !== '').join(' | ')); }
  let prev = null;
  for (const sc of ast.scenes) { out.push(''); out.push(serializeScene(sc, prev)); prev = sc.chip || prev; }
  return out.join('\n').replace(/^\n/, '') + '\n';
}

// ---------------------------------------------------------------- expand AST -> script.json + scenes.json
function parseAtTok(s, sc, sents, E) {
  const m = /^(?:(\d+)(?:#(\d+))?(\.end)?|scene(\.end)?|(\d*\.?\d+)s|-)([+-]\d*\.?\d+)?$/.exec(s);
  if (!m) { E(`bad time "${s}"`, 'use 1 | 1#3 (3rd word) | 1.end | scene | scene.end | 2.5s, optional +0.3 / -0.2'); return {}; }
  const r = {};
  if (m[1] !== undefined) {
    const k = +m[1];
    if (k < 1 || k > sents.length) { E(`sentence ${k} does not exist (scene has ${sents.length})`); return {}; }
    const w = m[2] !== undefined ? +m[2] : null;
    if (w !== null && w < 1) E('word numbers start at 1');
    r.at = sents[k - 1].sid + (w !== null ? '#' + (w - 1) : '') + (m[3] || '');
  } else if (m[0].startsWith('scene')) r.at = 'scene' + (m[4] || '');
  else if (m[5] !== undefined) r.at = Number(m[5]);
  if (m[6] !== undefined) r.dt = Number(m[6]);
  return r;
}
function buildEvent(body, E) {
  const parts = splitTop(body, ',');
  const head = splitTop(parts[0], ':'), action = head[0], pos = head.slice(1);
  const alts = ARGS[action], e = { do: action };
  if (!alts) { if (pos.length) E(`unknown action "${action}"`, 'actions: ' + ACTIONS.join(' ')); }
  else {
    const alt = alts.find((a) => a.length === pos.length) || (pos.length === 0 ? [] : null);
    if (!alt) { E(`"${action}" takes ${alts.map((a) => a.join(':') || 'nothing').join(' or ')}, got ${pos.length} value(s)`); return null; }
    alt.forEach((k, i) => { try { e[k] = coerce(pos[i]); } catch (x) { E('bad value ' + pos[i]); } });
  }
  for (const ex of parts.slice(1)) { if (!ex) continue; const [k, v] = splitKV(ex); try { e[k] = coerce(v); } catch { E(`bad JSON in ${k}`); } }
  return e;
}
function parseCast(raw, E) {
  let s = raw, face;
  const f = s.slice(-1);
  if (s.length > 1 && FACE[f]) { face = FACE[f]; s = s.slice(0, -1); }
  let x, mx;
  if ((mx = /@(-|-?\d*\.?\d+)$/.exec(s))) { x = mx[1] === '-' ? null : Number(mx[1]); s = s.slice(0, mx.index); }
  const parts = splitTop(s, ':'), head = parts[0], flags = parts[1] !== undefined ? splitTop(parts.slice(1).join(':'), ',') : [];
  const [idr, rolr] = splitKV(head);
  const c = {}; let role;
  const am = /^([a-z]+?)(\d*)$/.exec(idr);
  if (rolr !== undefined) role = ROLE[rolr] || (E(`unknown role "${rolr}"`, 'sup vol wrk off'), undefined);
  else if (am && ROLE[am[1]]) role = ROLE[am[1]];
  c.id = idr; if (role) c.role = role;
  const look = {};
  for (const fl of flags) {
    if (!fl) continue;
    const [k, v] = splitKV(fl);
    if (v === undefined) {
      if (['apron', 'gloves', 'hidden'].includes(k)) c[k] = true;
      else if (['beard', 'glasses'].includes(k)) look[k] = 1;
      else if (['net', 'cap', 'hardhat'].includes(k)) look.headwear = k;
      else if (['short', 'long', 'bald'].includes(k)) look.hairStyle = k;
      else if (k === 'nobeard') look.beard = 0; else if (k === 'noglasses') look.glasses = 0;
      else E(`unknown cast flag "${k}"`, 'beard glasses apron gloves hidden net cap hardhat short long bald seed=N skin=#hex hair=#hex shirt=#hex');
    } else if (['seed', 'scale'].includes(k) || ['apron', 'gloves', 'hidden'].includes(k)) c[k] = coerce(v);
    else look[k] = coerce(v);
  }
  if (Object.keys(look).length) c.look = look;
  return { c, x, face };
}
function parseProp(raw, E) {
  const parts = splitTop(raw, ','), first = parts[0];
  let s = first, x, mx;
  if ((mx = /@(-?\d*\.?\d+)$/.exec(s))) { x = Number(mx[1]); s = s.slice(0, mx.index); }
  const [a, b] = splitKV(s), p = {};
  const kind = b === undefined ? a : b;
  p.id = b === undefined ? null : a; p.kind = kind;
  if (x !== undefined) p.x = x;
  for (const ex of parts.slice(1)) { if (!ex) continue; const [k, v] = splitKV(ex); try { p[k] = coerce(v); } catch { E(`bad JSON in ${k}`); } }
  return p;
}
const setPath = (o, k, v) => { const ks = k.split('.'); let t = o; for (let i = 0; i < ks.length - 1; i++) { if (typeof t[ks[i]] !== 'object' || t[ks[i]] === null) t[ks[i]] = {}; t = t[ks[i]]; } t[ks[ks.length - 1]] = v; };
const getPath = (o, k) => k.split('.').reduce((t, x) => (t == null ? t : t[x]), o);

function parseBullet(b, type, n, E) {
  let t = b, id, star = false, m, attrs;
  if ((m = /^#(\w+)\s+/.exec(t))) { id = m[1]; t = t.slice(m[0].length); }
  if (type === 'picture-insert') {
    if (!(m = /^(.*?)\s+@(-?\d*\.?\d+),(-?\d*\.?\d+)(?:\s+(left|right))?$/.exec(t))) { E(`callout needs "text @x,y" (x,y 0..1 in the image)`, '- Pick a type @.5,.3 right'); return null; }
    const o = { id: id || 'c' + n, text: m[1].trim(), x: Number(m[2]), y: Number(m[3]) }; if (m[4]) o.side = m[4]; return { o };
  }
  if (t.startsWith('*')) { star = true; t = t.slice(1).trim(); }
  if ((m = /^(.*?)\s*\{([^{}]*)\}$/.exec(t))) { t = m[1]; attrs = {}; for (const a of splitTop(m[2], ',')) { if (!a) continue; const [k, v] = splitKV(a); try { attrs[k] = coerce(v); } catch { E('bad attribute ' + a); } } }
  if (id === undefined && !attrs) return { o: t, star };
  return { o: Object.assign(id ? { id } : {}, { text: t }, attrs || {}), star };
}

export function assignIds(ast) {
  let n = 0;
  ast.scenes.forEach((sc, i) => { sc.sid = sc.id || 'sc' + (i + 1); for (const s of sc.sents) { n++; s.sid = s.id || 's' + n; } });
  return ast;
}

function spread(sents, frac) {
  const wc = sents.map((s) => words(s.text).length), W = wc.reduce((a, b) => a + b, 0) || 1;
  let w = Math.min(Math.round(frac * W), W - 1);
  for (let i = 0; i < sents.length; i++) { if (w < wc[i]) return w === 0 ? sents[i].sid : `${sents[i].sid}#${w}`; w -= wc[i]; }
  return sents[0].sid;
}
// Anchor list items to the spoken words: item k -> 'sid#idx' of the first word (after the previous item's word) sharing a stem with the item text
// (prefix match >= 4 letters, nb/en/sv/da/de inflections), else an even spread that stays after the previous item. Returns [{at, dt}] per item.
function itemAnchors(items, sents) {
  const norm = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), flat = [];
  sents.forEach((s) => words(s.text).forEach((w, i) => flat.push({ sid: s.sid, i, n: norm(w) })));
  const txt = (it) => (it && typeof it === 'object' ? it.text : it) || '', out = []; let last = -1;
  items.forEach((it, k) => {
    const ws = words(txt(it)).map(norm).filter((w) => w.length >= 3);
    let pos = -1;
    for (let j = last + 1; j < flat.length && pos < 0; j++) for (const w of ws) { const m = Math.min(5, w.length, flat[j].n.length); if (m >= 3 && flat[j].n.slice(0, m) === w.slice(0, m)) { pos = j; break; } }
    if (pos < 0) { pos = Math.min(flat.length - 1, Math.max(last + 1, Math.round(k / items.length * flat.length))); }
    last = pos; out.push({ at: flat[pos].i === 0 ? flat[pos].sid : `${flat[pos].sid}#${flat[pos].i}`, dt: 0.15 });
  });
  return out;
}
function autoEvents(type, p, sents) {
  const ev = [], s1 = sents[0].sid, n = (a) => (a || []).length;
  const seq = (cnt, mk) => { for (let k = 0; k < cnt; k++) ev.push({ at: spread(sents, k / cnt), ...mk(k) }); };
  const targetOf = (it, k) => (it && typeof it === 'object' && it.id ? it.id : k + 1);
  const timed = (list, mk) => { const a = itemAnchors(list, sents); list.forEach((it, k) => ev.push({ ...a[k], ...mk(k) })); };
  if (type === 'checklist') { timed(p.items || [], (k) => ({ do: 'highlight', target: targetOf(p.items[k], k), dt: -0.35, dur: 0.6 })); timed(p.items || [], (k) => ({ do: 'tick', target: targetOf(p.items[k], k) })); }   // row lights up just before its word, then ticks   // one by one, on the word that names the item
  else if (type === 'steps-overview') timed(p.steps || [], (k) => ({ do: 'reveal', target: k + 1, dt: -0.1 }));
  else if (type === 'summary') timed(p.points || [], (k) => ({ do: 'reveal', target: k + 1, dt: -0.1 }));
  else if (type === 'picture-insert') { if (n(p.callouts)) seq(n(p.callouts), (k) => ({ do: 'callout', target: p.callouts[k].id })); else ev.push({ at: s1, do: 'zoom', zoom: 1.15, x: 0.5, y: 0.5 }); }
  else if (type === 'device-screen') {
    const sc = p.screen || {}, its = sc.items || sc.rows || [];
    if (sc.kind === 'checklist' && its.length) timed(its, (k) => ({ do: 'tick', target: targetOf(its[k], k) }));
    else if (n(sc.messages)) seq(sc.messages.length, (k) => ({ do: 'reveal', target: sc.messages[k].id }));
    else if (n(sc.fields)) seq(sc.fields.length, (k) => ({ do: 'type', target: sc.fields[k].id }));
    else if (its.length) { const st = its.findIndex((i) => i && i.__star); const k = st < 0 ? 0 : st; ev.push({ at: s1, do: 'tap', target: targetOf(its[k], k) }); ev.push({ at: s1, dt: 0.2, do: 'highlight', target: targetOf(its[k], k), dur: 2 }); }
    if (sc.button) ev.push({ at: sents[sents.length - 1].sid + '.end', dt: -0.3, do: 'press', target: 'button' });
    if (!ev.length) ev.push({ at: s1, do: 'zoom', zoom: 1.1, x: 0.5, y: 0.5 });
  } else if (type === 'sign-label') ev.push({ at: s1, do: 'pulse' });
  else if (type === 'warning') ev.push({ at: s1, do: p.severity === 'danger' ? 'shake' : 'pulse' });
  else if (type === 'title-card') ev.push({ at: s1, dt: 0.5, do: 'reveal' });
  else if (type === 'machine') ev.push({ at: s1, do: 'pulse' });
  else if (type === 'lineup') {   // no ticks / count by default (they mean nothing): the leader talks sentence by sentence, the others nod in turn. Write do=..:tick / count only when the sentence is about checking people.
    const c = n(p.people) || 4, lead = p.leader ? (p.leader.id || 'lead') : null;
    const pid = (k) => (p.people && p.people[k] && p.people[k].id) || 'p' + (k + 1);
    if (lead) sents.forEach((s) => ev.push({ at: s.sid, do: 'talk', who: lead })); else ev.push({ at: s1, do: 'talk', who: pid(0) });
    for (let k = lead ? 0 : 1; k < c; k++) ev.push({ at: spread(sents, (k + 0.5) / c), do: 'nod', who: pid(k) });
  }
  else {
    const hid = (p.props || []).filter((q) => q.hidden);
    if (n(p.cast)) ev.push({ at: s1, do: 'talk', who: p.cast[0].id });
    hid.forEach((q, k) => ev.push({ at: spread(sents, k / hid.length), do: 'show', target: q.id }));
    if (!ev.length) ev.push({ at: 'scene', do: 'camera', zoom: 1.05, x: 0.5, y: 0.5, dur: 4 });
  }
  return ev;
}

export function expandPlan(ast, ctx = {}) {
  assignIds(ast);
  const errs = [...(ast.errs || [])], warns = [];
  const script = { lang: ast.lang || ctx.lang || null, sentences: [] };
  if (!script.lang) errs.push('L1: no language: ask the user, then run: node ' + path.join(ROOT, 'scripts/set.mjs') + ' <project> lang=nb  (or put a  lang nb  line in plan.txt)');
  const scenes = []; let prevChip = null, marked = 0;
  const seenS = new Set(), seenSc = new Set();
  let prevStep = null;
  for (const sc of ast.scenes) {
    if (sc.bad) continue;
    const E = (msg, hint, line) => errs.push(`L${line || sc.line}: ${sc.sid} ${msg}${hint ? '  -> ' + hint : ''}`);
    if (seenSc.has(sc.sid)) E(`duplicate scene id ${sc.sid}`); seenSc.add(sc.sid);
    const sents = sc.sents.map((s) => ({ sid: s.sid, text: s.text, line: s.line, mark: s.mark }));
    // inline events {action:args} inside sentence text
    const inl = [];
    sents.forEach((s, i) => {
      const re = /\{([^{}]*)\}/g; let m, out = '', last = 0;
      while ((m = re.exec(s.text))) { out += s.text.slice(last, m.index); const w = words(out).length; inl.push({ body: m[1], i, w, line: s.line }); last = m.index + m[0].length; }
      out += s.text.slice(last); s.text = out.replace(/\s+/g, ' ').trim();
      if (!s.text) E(`sentence ${i + 1} is empty`);
      if (s.text.length > 100) E(`sentence ${i + 1} has ${s.text.length} chars (max 100)`, 'split it');
      if (seenS.has(s.sid)) E(`duplicate sentence id ${s.sid}`); seenS.add(s.sid);
      if (s.mark) marked++;
      script.sentences.push({ id: s.sid, text: s.text, scene: sc.sid });
    });
    // chip
    let chip = sc.chip;
    if (chip) { if (chip.tag === null) chip = { tag: prevChip ? prevChip.tag : chip.title.toUpperCase().slice(0, 22), title: chip.title }; chip = { tag: chip.tag.toUpperCase(), title: chip.title }; }
    else if (prevChip) chip = prevChip; else E('first scene needs a chip', 'e.g. [TAG / Title]');
    if (chip) { if (chip.tag.length > 22) E(`chip tag "${chip.tag}" is ${chip.tag.length} chars (max 22)`); if (chip.title.length > 30) E(`chip title "${chip.title}" is ${chip.title.length} chars (max 30)`); prevChip = chip; }
    // params
    const p = {};
    if (sc.place) p.place = sc.place;
    const cast = [], props = [], msgs = [], fields = [], bullets = [], doToks = [], usedIds = new Set();
    const uniq = (base) => { let id = base, n = 2; while (usedIds.has(id)) id = base + n++; usedIds.add(id); return id; };
    for (const t of sc.toks) {
      const e = (m, h) => E(m, h, t.line);
      try {
        if (t.k === 'cast') { const { c, x, face } = parseCast(t.v ?? '', e); if (c.id) { const am = /^([a-z]+?)(\d*)$/.exec(c.id); if (!usedIds.has(c.id) && !(am && ROLE[am[1]] && cast.some((q) => q.c.id === c.id))) usedIds.add(c.id); else c.id = uniq(c.id); } cast.push({ c, x, face }); }
        else if (t.k === 'prop') { const q = parseProp(t.v ?? '', e); q.id = q.id === null ? uniq(q.kind) : (usedIds.add(q.id), q.id); props.push(q); }
        else if (t.k === 'msg') { const m = /^(me|them)(?:=([^:@"]+))?(?:@(\d{1,2}[:.]\d{2}))?:([\s\S]*)$/.exec(t.v || ''); if (!m) e('msg needs me:"text" or them:"text" (optional sender and time: them=Kari@09:12:"text")'); else msgs.push({ id: 'm' + (msgs.length + 1), from: m[1], ...(m[2] ? { name: m[2].trim() } : {}), ...(m[3] ? { time: m[3].replace('.', ':') } : {}), text: unq(m[4]) }); }
        else if (t.k === 'field') { const i = (t.v || '').indexOf(':'); const parts = splitTop(t.v || '', ':'); if (parts.length < 2) e('field needs Label:Value'); else fields.push({ id: 'f' + (fields.length + 1), label: unq(parts[0]), value: unq(parts.slice(1).join(':')) }); void i; }
        else if (t.k === 'do') doToks.push(t);
        else if (t.k === 'people') { const nn = Number(t.v); if (Number.isInteger(nn)) p.people = Array.from({ length: nn }, () => ({})); else p.people = coerce(t.v); }
        else if (t.k === 'screen' && t.v !== undefined && !/^[[{]/.test(t.v)) setPath(p, 'screen.kind', unq(t.v));
        else if (t.k === 'image' && typeof coerce(t.v) === 'string' && !coerce(t.v).includes('/')) p.image = 'images/' + coerce(t.v);
        else if (t.k === 'events') p.events = [...(p.events || []), ...coerce(t.v)];
        else setPath(p, t.k, coerce(t.v));
      } catch (x) { e(`cannot read ${t.k}=${String(t.v).slice(0, 24)}`, 'JSON/quotes broken'); }
    }
    // cast: auto x when no @ given
    if (cast.length) {
      p.cast = cast.map(({ c, x, face }, i) => {
        const o = { ...c };
        if (x === undefined) o.x = cast.length === 1 ? 0.5 : Math.round((0.15 + (0.7 * i) / (cast.length - 1)) * 100) / 100; else if (x !== null) o.x = x;
        if (face) o.face = face;
        return reorderCast(o);
      });
    }
    if (props.length) p.props = props;
    // step-person without cast/prop reuses the previous step-person's people and props
    if (sc.type === 'step-person' && !cast.length && !props.length && prevStep) {
      p.cast = JSON.parse(JSON.stringify(prevStep.cast || [])); p.props = JSON.parse(JSON.stringify(prevStep.props || []));
      if (!p.cast.length) delete p.cast; if (!p.props.length) delete p.props;
      if (!sc.place && prevStep.place) p.place = prevStep.place;
    }
    // bullets -> list
    if (sc.bullets.length) {
      const key = BULLET_KEY[sc.type];
      if (!key) E(`${sc.type} takes no "- bullets"`, 'bullets are for checklist, steps-overview, summary, picture-insert (callouts), device-screen (items)');
      else {
        const list = []; let k = 0;
        for (const b of sc.bullets) { const r = parseBullet(b.t, sc.type, ++k, (m, h) => E(m, h, b.line)); if (r) { if (r.star && typeof r.o === 'string') list.push({ text: r.o, __star: true }); else if (r.star) list.push({ ...r.o, __star: true }); else list.push(r.o); } }
        setPath(p, key, list);
      }
    }
    if (msgs.length) setPath(p, 'screen.messages', msgs);
    if (fields.length) setPath(p, 'screen.fields', fields);
    // events
    const ev = [...(p.events || [])];
    for (const t of doToks) {
      const e = (m, h) => E(m, h, t.line);
      const parts = splitTop(t.v || '', ',');
      const head = splitTop(parts[0], ':'); const atS = head.shift();
      const at = parseAtTok(atS, sc, sents, e);
      const evt = buildEvent([head.join(':'), ...parts.slice(1)].join(','), e);
      if (evt) ev.push({ ...(at.at !== undefined ? { at: at.at } : {}), ...(at.dt !== undefined ? { dt: at.dt } : {}), ...evt });
    }
    for (const x of inl) {
      const evt = buildEvent(x.body, (m, h) => E(m, h, x.line));
      if (evt) ev.push({ at: x.w === 0 ? sents[x.i].sid : `${sents[x.i].sid}#${x.w}`, ...evt });
    }
    if (ev.length) p.events = ev;
    else if (sents.length) p.events = autoEvents(sc.type, p, sents);
    // strip internal marker
    const strip = (o) => { if (Array.isArray(o)) o.forEach(strip); else if (o && typeof o === 'object') { delete o.__star; Object.values(o).forEach(strip); } };
    for (const ev2 of p.events || []) void ev2;
    const params = JSON.parse(JSON.stringify(p, (k, v) => (k === '__star' ? undefined : v)));
    if (sc.type === 'step-person') prevStep = params;
    void strip;
    const out = { id: sc.sid };
    if (chip) out.chip = chip;
    out.type = sc.type; out.sentences = sents.map((s) => s.sid);
    if (sc.tr) out.transition = sc.tr;
    if (sc.pause !== undefined && sc.pause !== null) { const n = Number(sc.pause); if (Number.isNaN(n)) E('pause must be a number of seconds'); else out.pauseAfter = n; }
    out.params = params;
    scenes.push(out);
  }
  const chapter = ast.chapter === undefined ? null : ast.chapter;
  return { script, scenes: { chapter, scenes }, errs, warns, marked };
}
function reorderCast(o) { const r = {}; for (const k of ['id', 'role', 'seed', 'look', 'x', 'face']) if (o[k] !== undefined) r[k] = o[k]; for (const k of Object.keys(o)) if (!(k in r)) r[k] = o[k]; return r; }

// ---------------------------------------------------------------- dump scenes.json + script.json -> AST
const bareOk = (s) => typeof s === 'string' && /^[\p{L}\p{N}_.\/%#+-]+$/u.test(s);
function atToTok(e, sids) {
  let s;
  if (e.at === undefined) s = '-';
  else if (typeof e.at === 'number') s = fmtNum(e.at) + 's';
  else {
    const m = /^(\w+?)(?:#(\d+))?(\.end)?$/.exec(e.at);
    if (e.at === 'scene' || e.at === 'scene.end') s = e.at;
    else { const k = m ? sids.indexOf(m[1]) : -1; if (k < 0) return null; s = `${k + 1}${m[2] !== undefined ? '#' + (+m[2] + 1) : ''}${m[3] || ''}`; }
  }
  if (e.dt !== undefined) s += (e.dt >= 0 ? '+' : '') + fmtNum(e.dt);
  return s;
}
function evToTok(e, sids) {
  const at = atToTok(e, sids); if (at === null || typeof e.do !== 'string') return null;
  const alts = [...(ARGS[e.do] || []), []].sort((a, b) => b.length - a.length);
  const alt = alts.find((a) => a.every((k) => e[k] !== undefined && isScalar(e[k]))); if (!alt) return null;
  const pos = alt.map((k) => fmtVal(e[k]));
  const extras = Object.keys(e).filter((k) => !['at', 'dt', 'do', ...alt].includes(k)).map((k) => `${k}=${typeof e[k] === 'object' ? JSON.stringify(e[k]) : fmtVal(e[k])}`);
  if (typeof e.do !== 'string' || !/^[\w-]+$/.test(e.do)) return null;
  return [at, e.do, ...pos].join(':') + (extras.length ? ',' + extras.join(',') : '');
}
function castToTok(c) {
  const allowed = ['id', 'role', 'seed', 'x', 'face', 'scale', 'apron', 'gloves', 'hidden', 'look'];
  if (Object.keys(c).some((k) => !allowed.includes(k)) || typeof c.id !== 'string' || !/^\w+$/.test(c.id)) return null;
  let head = c.id; const am = /^([a-z]+?)(\d*)$/.exec(c.id), implied = am && ROLE[am[1]];
  if (c.role !== implied) { if (!c.role) return null; head += '=' + ROLE_OUT[c.role]; }
  const fl = [];
  if (c.seed !== undefined) fl.push('seed=' + fmtVal(c.seed)); if (c.scale !== undefined) fl.push('scale=' + fmtVal(c.scale));
  for (const k of ['apron', 'gloves', 'hidden']) if (c[k] !== undefined) fl.push(c[k] === true ? k : `${k}=${c[k]}`);
  for (const [k, v] of Object.entries(c.look || {})) {
    if (!isScalar(v)) return null;
    if ((k === 'beard' || k === 'glasses') && v === 1) fl.push(k);
    else if (k === 'headwear' && ['net', 'cap', 'hardhat'].includes(v)) fl.push(v);
    else if (k === 'hairStyle' && ['short', 'long', 'bald'].includes(v)) fl.push(v);
    else if (['id', 'role', 'x', 'face', 'seed', 'scale', 'apron', 'gloves', 'hidden', 'nobeard', 'noglasses', 'short', 'long', 'bald', 'cap', 'hardhat'].includes(k) || (k === 'net')) { if (k === 'net') fl.push('net=' + fmtVal(v)); else return null; }
    else fl.push(`${k}=${fmtVal(v)}`);
  }
  return head + (fl.length ? ':' + fl.join(',') : '') + (c.x !== undefined ? '@' + fmtNum(c.x) : '@-') + (c.face ? FACE_OUT[c.face] : '');
}
function propToTok(q) {
  if (typeof q.id !== 'string' || typeof q.kind !== 'string') return null;
  const ex = []; for (const [k, v] of Object.entries(q)) { if (['id', 'kind', 'x'].includes(k)) continue; if (!isScalar(v)) return null; ex.push(v === true ? k : `${k}=${fmtVal(v)}`); }
  return (q.id === q.kind ? '' : q.id + '=') + q.kind + (q.x !== undefined ? '@' + fmtNum(q.x) : '') + (ex.length ? ',' + ex.join(',') : '');
}
function itemToBullet(it, i, type) {
  if (typeof it === 'string') return it;
  if (!it || typeof it.text !== 'string') return null;
  const ex = []; for (const [k, v] of Object.entries(it)) { if (k === 'id' || k === 'text') continue; if (!isScalar(v)) return null; ex.push(`${k}=${fmtVal(v)}`); }
  return (it.id !== undefined ? `#${it.id} ` : '') + it.text + (ex.length ? ` {${ex.join(',')}}` : '');
}
function sceneToAst(sc, sids, mode, prevChip) {
  const a = { type: sc.type, chip: sc.chip ? { ...sc.chip } : null, id: null, toks: [], bullets: [], sents: [], line: 0 };
  if (sc.transition) a.tr = sc.transition;
  if (sc.pauseAfter !== undefined) a.pause = String(sc.pauseAfter);
  const T = (k, v) => a.toks.push({ k, v });
  const p = JSON.parse(JSON.stringify(sc.params || {}));
  if (mode === 'raw') { T('params', JSON.stringify(p)); return a; }
  if (typeof p.place === 'string' && /^[\w-]+$/.test(p.place)) { a.place = p.place; delete p.place; }
  if (Array.isArray(p.cast)) { const l = p.cast.map(castToTok); if (l.every(Boolean)) { l.forEach((x) => T('cast', x)); delete p.cast; } }
  if (Array.isArray(p.props)) { const l = p.props.map(propToTok); if (l.every(Boolean)) { l.forEach((x) => T('prop', x)); delete p.props; } }
  if (Array.isArray(p.people) && p.people.every((x) => x && typeof x === 'object' && !Object.keys(x).length) && p.people.length) { T('people', String(p.people.length)); delete p.people; }
  const bk = BULLET_KEY[sc.type];
  if (bk) {
    const arr = getPath(p, bk);
    if (Array.isArray(arr) && arr.length) {
      let l;
      if (sc.type === 'picture-insert') l = arr.map((c, i) => (Object.keys(c).every((k) => ['id', 'text', 'x', 'y', 'side'].includes(k)) && typeof c.text === 'string' ? `${c.id === 'c' + (i + 1) ? '' : `#${c.id} `}${c.text} @${fmtNum(c.x)},${fmtNum(c.y)}${c.side ? ' ' + c.side : ''}` : null));
      else l = arr.map((it, i) => itemToBullet(it, i, sc.type));
      if (l.every((x) => x !== null)) { l.forEach((t) => a.bullets.push({ t })); const ks = bk.split('.'); let o = p; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; delete o[ks[ks.length - 1]]; }
    }
  }
  if (p.screen && typeof p.screen === 'object') {
    const s = p.screen;
    if (Array.isArray(s.messages) && s.messages.every((m, i) => m.id === 'm' + (i + 1) && ['me', 'them'].includes(m.from) && typeof m.text === 'string' && Object.keys(m).every((k) => ['id', 'from', 'text', 'name', 'time'].includes(k)) && (!m.name || /^[^:@"=]+$/.test(m.name)) && (!m.time || /^\d{1,2}:\d{2}$/.test(m.time)))) { s.messages.forEach((m) => T('msg', `${m.from}${m.name ? '=' + m.name : ''}${m.time ? '@' + m.time : ''}:${JSON.stringify(m.text)}`)); delete s.messages; }
    if (Array.isArray(s.fields) && s.fields.every((f, i) => f.id === 'f' + (i + 1) && typeof f.label === 'string' && typeof f.value === 'string' && Object.keys(f).length === 3)) { s.fields.forEach((f) => T('field', `${JSON.stringify(f.label)}:${JSON.stringify(f.value)}`)); delete s.fields; }
    if (typeof s.kind === 'string' && bareOk(s.kind)) { T('screen', s.kind); delete s.kind; }
  }
  const events = p.events; delete p.events;
  // generic params
  const flat = (obj, pre) => {
    for (const [k, v] of Object.entries(obj)) {
      const key = pre + k;
      if (typeof v === 'string' && key === 'image' && v.startsWith('images/') && !v.slice(7).includes('/')) T('image', fmtVal(v.slice(7)));
      else if (isScalar(v) || v === null) T(key, fmtVal(v));
      else if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length && Object.values(v).every((x) => isScalar(x)) && pre === '') flat(v, key + '.');
      else T(key, JSON.stringify(v));
    }
  };
  flat(p, '');
  a.toks.sort((x, y) => (REPEAT.has(x.k) || x.k === 'people' ? 1 : 0) - (REPEAT.has(y.k) || y.k === 'people' ? 1 : 0) || 0);
  if (Array.isArray(events)) {
    if (mode === 'events-raw') T('events', JSON.stringify(events));
    else for (const e of events) { const t = e && typeof e === 'object' ? evToTok(e, sids) : null; if (t === null) { a.toks.push({ k: 'events', v: JSON.stringify(events) }); a.toks = a.toks.filter((x) => x.k !== 'do'); break; } T('do', t); }
  }
  void prevChip;
  return a;
}
export function dumpToAst(scenesDoc, script, projLang) {
  const ast = { lang: script.lang && script.lang !== projLang ? script.lang : null, chapter: scenesDoc.chapter === undefined ? undefined : scenesDoc.chapter, scenes: [], errs: [] };
  if (scenesDoc.chapter === null || scenesDoc.chapter === undefined) ast.chapter = null;
  const text = Object.fromEntries((script.sentences || []).map((s) => [s.id, s.text]));
  let pos = 0;
  const problems = [];
  scenesDoc.scenes.forEach((sc, i) => {
    const sids = sc.sentences, explicit = sids.some((sid, k) => sid !== 's' + (pos + k + 1));
    const prev = i ? scenesDoc.scenes[i - 1] : null;
    const mk = (mode) => {
      const a = sceneToAst(sc, sids, mode);
      if (sc.id !== 'sc' + (i + 1)) a.id = sc.id;
      a.sents = sids.map((sid) => ({ id: explicit ? sid : null, mark: false, text: text[sid] ?? '' }));
      return a;
    };
    let chosen = null;
    for (const mode of ['full', 'events-raw', 'raw']) {
      const a = mk(mode);
      const snippet = (prev ? serializeScene(a, prev.chip) : serializeScene(a, null));
      const test = parsePlan((prev && prev.chip && !a.chip ? '' : '') + snippet + '\n');
      void test;
      // re-expand in isolation with the correct id offsets
      const re = reExpandScene(snippet, sc, i, pos, prev);
      if (re.ok) { chosen = a; break; }
      if (process.env.DSL_DEBUG) console.error(mode, sc.id, re.why);
      if (mode === 'raw') problems.push(`${sc.id}: ${re.why}`);
    }
    ast.scenes.push(chosen || mk('raw'));
    pos += sids.length;
  });
  ast.problems = problems;
  return ast;
}
function reExpandScene(snippet, sc, i, pos, prev) {
  const full = (prev && prev.chip ? `${prev.type} [${prev.chip.tag} / ${prev.chip.title}] ${prev.type === 'x' ? '' : ''}\n  | x\n` : '') + snippet + '\n';
  void full;
  // build a mini plan: filler scenes keep the ids/offsets right
  const filler = [];
  for (let k = 0; k < i; k++) filler.push('');
  const ast = parsePlan(snippet + '\n');
  if (ast.errs.length) return { ok: false, why: ast.errs[0] };
  const s0 = ast.scenes[0];
  // emulate id offsets
  s0.id = s0.id || sc.id;
  let n = pos; for (const s of s0.sents) { n++; s.id = s.id || 's' + n; }
  if (!s0.chip && prev) s0.chip = prev.chip; else if (!s0.chip) s0.chip = sc.chip;
  const r = expandPlan({ lang: 'xx', chapter: null, scenes: [s0], errs: [] });
  if (r.errs.length) return { ok: false, why: r.errs[0] };
  const got = r.scenes.scenes[0];
  const want = sc;
  const norm = (o) => JSON.stringify(sortKeys(o));
  if (norm(got) !== norm(want)) { if (process.env.DSL_DEBUG) console.error(norm(got), '\n', norm(want)); }
  if (norm(got) !== norm(want)) return { ok: false, why: 'does not round-trip' };
  return { ok: true };
}
function sortKeys(o) { if (Array.isArray(o)) return o.map(sortKeys); if (o && typeof o === 'object') return Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortKeys(o[k])])); return o; }
export const deepEqual = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));

// ---------------------------------------------------------------- project io
export function readJson(f, dflt) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return dflt; } }
export function writeIfChanged(f, content) { try { if (fs.readFileSync(f, 'utf8') === content) return false; } catch { /* new file */ } fs.writeFileSync(f, content); return true; }
export function planPath(P) { return path.join(P, 'plan.txt'); }

// expand plan.txt in project P: writes script.json + scenes.json (only if changed). Returns {ok, line, changed:[...]}
export function expandProject(P, { validate = true, text } = {}) {
  const proj = readJson(path.join(P, 'project.json'), {});
  const src = text ?? fs.readFileSync(planPath(P), 'utf8');
  const ast = parsePlan(src);
  const r = expandPlan(ast, { lang: proj.lang });
  const lines = [];
  if (r.errs.length) {
    r.errs.slice(0, 8).forEach((e) => lines.push('ERR  ' + e)); if (r.errs.length > 8) lines.push(`... ${r.errs.length - 8} more`);
    return { ok: false, line: `EXPAND FAILED: ${r.errs.length} error(s)`, lines, changed: [], ast };
  }
  const changed = [];
  if (writeIfChanged(path.join(P, 'script.json'), JSON.stringify(r.script, null, 1) + '\n')) changed.push('script.json');
  if (writeIfChanged(path.join(P, 'scenes.json'), JSON.stringify(r.scenes, null, 1) + '\n')) changed.push('scenes.json');
  const nS = r.script.sentences.length;
  let tail = '', ok = true;
  if (validate) {
    let out = '';
    try { out = execFileSync(process.execPath, [path.join(ROOT, 'scripts/validate.mjs'), P], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { out = (e.stdout || '') + (e.stderr || ''); ok = false; }
    const lm = Object.fromEntries(ast.scenes.map((s) => [s.sid, s.line]));
    for (const l of out.split('\n')) {
      if (/^(ERR|warn)/.test(l)) { const m = /\b(sc\w+)\b/.exec(l); lines.push(l.replace(/\s+/g, ' ').slice(0, 220) + (m && lm[m[1]] ? ` (plan line ${lm[m[1]]})` : '')); }
      else if (/error\(s\)|^OK/.test(l)) tail = ' | validate ' + l.trim();
    }
    if (!tail && !ok) tail = ' | validate FAILED';
  }
  if (r.marked) lines.push(`${r.marked} sentence(s) still marked ~ (rewrite them as spoken text)`);
  return { ok, line: `EXPAND ${r.scenes.scenes.length} scenes, ${nS} sentences${r.marked ? `, ${r.marked} marked ~` : ''}, wrote ${changed.join('+') || 'nothing (unchanged)'}${tail}`, lines, changed, ast, result: r };
}

export function dumpProject(P) {
  const proj = readJson(path.join(P, 'project.json'), {});
  const scenes = readJson(path.join(P, 'scenes.json')), script = readJson(path.join(P, 'script.json'));
  if (!scenes || !script) throw new DslError('scenes.json and script.json are needed');
  const ast = dumpToAst(scenes, script, proj.lang);
  return { ast, text: serializePlan(ast), problems: ast.problems };
}

// ---------------------------------------------------------------- CLI
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [cmd, proj, ...flags] = process.argv.slice(2);
  if (!['expand', 'dump'].includes(cmd) || !proj) { console.error('usage: dsl.mjs expand <project> [--no-validate] | dump <project> [--force]'); process.exit(2); }
  const P = path.resolve(proj);
  if (!fs.existsSync(path.join(P, 'project.json'))) { console.error('not a project folder: ' + P); process.exit(2); }
  if (cmd === 'expand') {
    if (!fs.existsSync(planPath(P))) { console.error('no plan.txt in ' + P + ' (run autoplan.mjs, or dsl.mjs dump for an existing project)'); process.exit(1); }
    const r = expandProject(P, { validate: !flags.includes('--no-validate') });
    r.lines.forEach((l) => console.log(l));
    console.log(r.line);
    process.exit(r.ok ? 0 : 1);
  } else {
    if (fs.existsSync(planPath(P)) && !flags.includes('--force')) { console.error('plan.txt exists (use --force to overwrite)'); process.exit(1); }
    const d = dumpProject(P);
    fs.writeFileSync(planPath(P), d.text);
    console.log(`DUMP ${d.ast.scenes.length} scenes -> plan.txt (${d.text.length} chars)${d.problems.length ? ' | raw fallback: ' + d.problems.join('; ') : ''}`);
  }
}
