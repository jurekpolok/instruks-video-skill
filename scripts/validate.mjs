#!/usr/bin/env node
// node scripts/validate.mjs <project>   -> compact errors with fix hints; exit 1 on errors
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTimeline, PACE_FALLBACK } from '../engine/timeline.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = path.resolve(process.argv[2] || '.');
const errs = [], warns = [];
const E = (where, msg, hint) => errs.push(`ERR  ${where}: ${msg}${hint ? '  -> ' + hint : ''}`), Wn = (where, msg) => warns.push(`warn ${where}: ${msg}`);
const read = (f, opt) => { const p = path.join(project, f); if (!fs.existsSync(p)) { if (!opt) E(f, 'file missing', 'create it (see docs/CONTRACT.md)'); return null; } try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { E(f, 'invalid JSON: ' + e.message); return null; } };

// ---- mini JSON-schema validator (subset: $ref type enum const required properties items min/max Items/Length/imum pattern oneOf allOf if/then)
const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'library/schema.json'), 'utf8'));
const ref = r => r.slice(2).split('/').reduce((o, k) => o[k], schema);
const typeOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
function check(v, s, p, out) {
  if (s.$ref) return check(v, ref(s.$ref), p, out);
  if (s.oneOf) { const ok = s.oneOf.some(o => { const o2 = []; check(v, o, p, o2); return !o2.length; }); if (!ok) { const first = []; check(v, s.oneOf[0], p, first); out.push([p, 'does not match any allowed form', s.description || (first[0] && first[0][1])]); } return; }
  if (s.type) { const ts = [].concat(s.type), t = typeOf(v); if (!ts.some(x => x === t || (x === 'number' && t === 'integer'))) { out.push([p, `should be ${ts.join('|')}, got ${t}`, s.description]); return; } }
  if (s.enum && !s.enum.includes(v)) out.push([p, `"${v}" not allowed`, 'use one of: ' + s.enum.join(', ')]);
  if (s.const !== undefined && v !== s.const) out.push([p, `must be ${s.const}`]);
  if (typeof v === 'string') { if (s.maxLength && v.length > s.maxLength) out.push([p, `"${v}" is ${v.length} chars, max ${s.maxLength}`, 'shorten the text']); if (s.minLength && v.length < s.minLength) out.push([p, 'empty text']); if (s.pattern && !new RegExp(s.pattern).test(v)) out.push([p, `"${v}" has the wrong format`, s.description]); }
  if (typeof v === 'number') { if (s.minimum !== undefined && v < s.minimum) out.push([p, `${v} < min ${s.minimum}`]); if (s.maximum !== undefined && v > s.maximum) out.push([p, `${v} > max ${s.maximum}`]); }
  if (Array.isArray(v)) { if (s.minItems && v.length < s.minItems) out.push([p, `needs at least ${s.minItems} item(s)`]); if (s.maxItems && v.length > s.maxItems) out.push([p, `has ${v.length} items, max ${s.maxItems}`, 'split into two scenes']); if (s.items) v.forEach((x, i) => check(x, s.items, `${p}[${i}]`, out)); }
  if (v && typeof v === 'object' && !Array.isArray(v)) { for (const k of s.required || []) if (v[k] === undefined) out.push([p, `missing "${k}"`]); for (const [k, ps] of Object.entries(s.properties || {})) if (v[k] !== undefined) check(v[k], ps, p ? `${p}.${k}` : k, out); }
  for (const a of s.allOf || []) { if (a.if) { const o2 = []; check(v, a.if, p, o2); if (!o2.length && a.then) check(v, a.then, p, out); } else check(v, a, p, out); }
}

const scenesDoc = read('scenes.json'), script = read('script.json'), timing = read('timing.json', true), proj = read('project.json');
if (scenesDoc) {
  const out = []; check(scenesDoc, schema, '', out);
  // attribute errors to scene ids
  for (const [p, m, h] of out) { const mm = /^scenes\[(\d+)\]/.exec(p); const id = mm ? (scenesDoc.scenes[+mm[1]]?.id || `scene#${mm[1]}`) : 'scenes.json'; E(id, `${p.replace(/^scenes\[\d+\]\.?/, '') || '(scene)'} ${m}`, h); }
  const sentIds = new Set((script?.sentences || []).map(s => s.id)), seen = new Map();
  const sentText = Object.fromEntries((script?.sentences || []).map(s => [s.id, s.text]));
  (scenesDoc.scenes || []).forEach((sc, i) => {
    const id = sc.id || `scene#${i}`, p = sc.params || {};
    for (const sid of sc.sentences || []) { if (script && !sentIds.has(sid)) E(id, `sentence ${sid} is not in script.json`); if (seen.has(sid)) E(id, `sentence ${sid} is already used by ${seen.get(sid)}`, 'each sentence belongs to exactly one scene'); seen.set(sid, id); }
    if (!(p.events || []).length) E(id, 'no events', 'every scene needs at least one event (no static slides)');
    const ids = new Set([...(p.cast || []).map(c => c.id), ...(p.people || []).map((c, k) => c.id || 'p' + (k + 1)), ...(p.props || []).map(c => c.id), 'machine', 'lead', ...(p.leader ? [p.leader.id || 'lead'] : [])]);
    const actor = ['step-person', 'lineup', 'machine'].includes(sc.type);
    (p.events || []).forEach((e, k) => {
      const w = `${id} events[${k}]`;
      if (typeof e.at === 'string') { const m = /^(s\w+?)(?:#(\d+))?(?:\.end)?$/.exec(e.at); if (m && !(sc.sentences || []).includes(m[1])) E(w, `"at":"${e.at}" refers to a sentence that is not in this scene`, `scene sentences: ${(sc.sentences || []).join(', ')}`); if (m && m[2] !== undefined && timing) { const s = timing.sentences.find(s => s.id === m[1]); if (s?.words && +m[2] >= s.words.length) E(w, `"at":"${e.at}": sentence has only ${s.words.length} words (0-based)`); } }
      if (e.at === undefined) Wn(w, 'no "at": starts with the scene');
      if (actor) { if (e.who && !ids.has(e.who)) E(w, `who "${e.who}" is not a cast member`, 'cast ids: ' + [...(p.cast || []).map(c => c.id)].join(', ')); for (const k2 of ['target', 'on']) if (typeof e[k2] === 'string' && !ids.has(e[k2]) && !/^__h\d+$/.test(e[k2])) E(w, `${k2} "${e[k2]}" is not a cast/prop id`, 'ids: ' + [...ids].join(', ')); if (e.to && e.do === 'hand-over' && !ids.has(e.to)) E(w, `to "${e.to}" unknown`); }
    });
    if (actor) for (const pr of p.props || []) if (pr.on && !ids.has(pr.on)) E(id, `prop ${pr.id}: on "${pr.on}" unknown`);
    for (const f of JSON.stringify(sc).match(/"[^"]+\.(png|jpe?g|webp|svg|gif)"/gi) || []) { const n = f.slice(1, -1); if (!fs.existsSync(path.join(project, n)) && !fs.existsSync(path.join(project, 'images', n))) Wn(id, `image "${n}" not found in project (placeholder will be drawn)`); }
  });
  if (script) for (const s of script.sentences || []) { if (!seen.has(s.id)) E('coverage', `sentence ${s.id} ("${String(s.text).slice(0, 30)}...") is in no scene`, 'add it to a scene.sentences list, in order'); if (String(s.text).length > 100) E('script', `${s.id} is ${s.text.length} chars: too long for 2 caption lines`, 'split the sentence'); }
  // order: scenes must use sentences in script order
  if (script) { const order = script.sentences.map(s => s.id); let last = -1; for (const sc of scenesDoc.scenes || []) for (const sid of sc.sentences || []) { const k = order.indexOf(sid); if (k < last) E(sc.id, `sentence ${sid} is out of order`); last = Math.max(last, k); } }
  // timing and scene lengths
  if (timing) {
    for (const s of script?.sentences || []) if (!timing.sentences.find(t => t.id === s.id)) E('timing.json', `no timing for ${s.id}`, 're-run the voice step');
    let pace = proj?.pace || 'normal', table = PACE_FALLBACK;
    try { const pj = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/pace.json'), 'utf8')); table = Object.fromEntries(Object.entries(pj.paces || pj).map(([k, v]) => [k, { minScene: v.minScene ?? v.min_scene ?? v.minSceneLength ?? v.min_scene_length ?? PACE_FALLBACK[k]?.minScene }])); } catch { }
    const minLen = (table[pace] || table.normal || { minScene: 3 }).minScene, tl = buildTimeline(scenesDoc.scenes || [], timing, scenesDoc.chapter);
    for (const s of tl.scenes) { if (s.len < minLen - 0.01) E(s.id, `${s.len.toFixed(1)} s is shorter than the minimum ${minLen} s (pace ${pace})`, 'merge with a neighbour scene or add a sentence'); if (s.len > 14.05) E(s.id, `${s.len.toFixed(1)} s is longer than 14 s`, 'split the scene at a sentence boundary'); }
    console.log(tl.scenes.map(s => `${s.id}:${s.len.toFixed(1)}s${s.hold ? `(+${s.hold.toFixed(1)} hold)` : ''}`).join(' '));
  }
}
if (proj) {
  if (!fs.existsSync(path.join(ROOT, 'styles', proj.style || '?', 'theme.json'))) E('project.json', `style "${proj.style}" has no styles/<name>/theme.json`, 'use: ' + fs.readdirSync(path.join(ROOT, 'styles')).filter(d => fs.existsSync(path.join(ROOT, 'styles', d, 'theme.json'))).join(', '));
  if (!['calm', 'normal', 'brisk'].includes(proj.pace)) Wn('project.json', 'pace is not set (calm|normal|brisk): ask the user');
}
warns.forEach(w => console.log(w)); errs.forEach(e => console.log(e));
console.log(errs.length ? `${errs.length} error(s), ${warns.length} warning(s)` : `OK (${warns.length} warning(s))`);
process.exit(errs.length ? 1 : 0);
