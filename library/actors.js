// Scene types step-person + lineup: people acting at a place with props, driven by events keyed to sentences.
import { ctx, W, H, FY, C, clamp, lerp, seg, io, ioc, outBack, outCubic, mod, win, kf, rr, fillRR, circ, ell, poly, line, stroke, txt, pill, check, sparkle, onBg, onFg } from '../engine/gfx.js';
import { person, genPerson, A, reach, reachW, lerpArm, walker, swing } from './people.js';
import * as P from './props.js';
import * as I from './items.js';
import { place } from './places.js';
import { decorFor } from './decor.js';
import { resolveEvents } from '../engine/timeline.js';

// ---------------- prop registry ----------------
// draw(p, x, y, t, st): x = centre, y = base (floor or host top). size(p) -> {w,h}; grip: offset from hand to draw origin when held.
const mut = (s, w = 0.55) => `rgba(255,255,255,${w})`;
const K = {
  table: { size: p => ({ w: p.w || 420, h: 190 }), draw: (p, x, y) => P.steelTable(x - (p.w || 420) / 2, y, p.w || 420, 190) },
  desk: { size: p => ({ w: p.w || 420, h: 200 }), draw: (p, x, y) => I.desk(x - (p.w || 420) / 2, y, p.w || 420) },
  crate: { size: () => ({ w: 150, h: 90 }), grip: [0, 45], draw: (p, x, y) => P.crate(x, y, 150, 90, p.load === 'dirty' ? (cx, cy) => { P.dirtyPlate(cx, cy + 30, 120); P.dirtyPlate(cx - 6, cy + 18, 120); P.dirtyPlate(cx + 4, cy + 6, 116); } : p.load === 'cutlery' ? (cx, cy) => { P.cutleryBundle(cx - 30, cy + 40, 4, 3); P.cup(cx + 20, cy + 44, 34, 38); P.glass(cx + 54, cy + 44, 28, 48); } : p.load === 'plates' ? (cx, cy) => P.plateStack(cx, cy + 40, 3, { w: 100 }) : null, p.color === 'light' ? C.crateL : C.crate) },
  plates: { size: p => ({ w: 120, h: 14 * (p.n || 4) }), grip: [0, 20], draw: (p, x, y) => P.plateStack(x, y, p.n || 4, { w: 120, dirty: p.dirty }) },
  cutlery: { size: () => ({ w: 90, h: 80 }), grip: [0, 10], draw: (p, x, y) => P.cutleryBundle(x, y, 6, 2) },
  cup: { size: () => ({ w: 40, h: 44 }), grip: [0, 20], draw: (p, x, y) => P.cup(x, y) },
  glass: { size: () => ({ w: 34, h: 58 }), grip: [0, 25], draw: (p, x, y) => P.glass(x, y) },
  apron: { size: p => ({ w: 68 * (p.scale || 1), h: 96 * (p.scale || 1) }), grip: [0, -30], draw: (p, x, y) => P.apron(x, y - 86 * (p.scale || 1), p.scale || 1) },
  gloves: { size: () => ({ w: 76, h: 52 }), grip: [0, 0], draw: (p, x, y) => P.gloveBox(x, y - 26) },
  box: { size: p => ({ w: p.w || 150, h: p.h || 110 }), grip: [0, 55], draw: (p, x, y) => I.box(x, y, p.w || 150, p.h || 110, p.color, p.text) },
  bin: { size: () => ({ w: 90, h: 120 }), draw: (p, x, y) => I.bin(x, y, p.color || C.blue) },
  extinguisher: { size: () => ({ w: 60, h: 190 }), draw: (p, x, y) => I.extinguisher(x, y) },
  plant: { size: () => ({ w: 100, h: 230 }), draw: (p, x, y) => I.plant(x, y, p.scale || 1) },
  pallet: { size: p => ({ w: p.w || 260, h: 22 }), draw: (p, x, y) => I.pallet(x, y, p.w || 260) },
  chair: { size: () => ({ w: 110, h: 230 }), draw: (p, x, y) => I.chair(x, y) },
  whiteboard: { wall: 300, size: p => ({ w: p.w || 420, h: p.h || 260 }), draw: (p, x, y) => I.whiteboard(x - (p.w || 420) / 2, y - (p.h || 260) / 2, p.w || 420, p.h || 260) },
  clipboard: { center: 1, size: () => ({ w: 68, h: 92 }), grip: [0, 0], draw: (p, x, y) => I.clipboard(x, y, 1.1) },
  'aid-kit': { center: 1, size: () => ({ w: 124, h: 80 }), grip: [0, 20], draw: (p, x, y) => I.aidKit(x, y) },
  alarm: { wall: 300, center: 1, size: () => ({ w: 100, h: 100 }), draw: (p, x, y, t, st) => I.alarmBell(x, y, t, st.name === 'ringing' || st.name === 'on' ? 1 : 0, p.scale || 1.2) },
  phone: { center: 1, size: () => ({ w: 90, h: 170 }), grip: [0, 0], draw: (p, x, y, t, st) => P.phone(x, y, 90, 170, 0, (w, h) => { fillRR('#f4faf7', 0, 0, w, h, 0); fillRR(C.green, 0, 0, w, 34, 0); for (let i = 0; i < 4; i++) fillRR(i % 2 ? C.mint : '#dfe8e4', 10, 48 + i * 28, w - 20, 18, 6); }) },
  clock: { wall: 300, center: 1, size: p => ({ w: 200, h: 200 }), draw: (p, x, y, t, st) => P.wallClock(x, y, p.r || 90, (p.minute || 0) + (st.age || 0) * (p.speed || 4), p.hour ?? 11) },
  door: { size: () => ({ w: 270, h: 500 }), draw: (p, x, y, t, st) => P.exitDoor(x - 135, y, st.open ?? (st.name === 'open' ? 1 : 0), t) },
  'exit-sign': { wall: 322, center: 1, size: () => ({ w: 332, h: 100 }), draw: (p, x, y, t) => P.exitSign(x, y, p.scale || 1, 0.5 + 0.5 * Math.sin(t * 3)) },
  sign: { wall: 300, center: 1, size: p => { ctx.font = `800 ${p.size || 84}px Cap`; return { w: ctx.measureText(p.text || '').width + 90 + (p.icon ? (p.size || 84) * 1.5 : 0), h: (p.size || 84) * 1.9 }; }, draw: (p, x, y) => I.signBoard(x, y, p.text || '', { size: p.size, color: pcol(p.color), icon: p.icon, post: p.post }) },
  board: { wall: 320, center: 1, size: () => ({ w: 152, h: 150 }), draw: (p, x, y, t, st) => { fillRR('rgba(15,42,31,0.16)', x - 68, y - 66, 152, 150, 18); fillRR('#ffffff', x - 76, y - 74, 152, 150, 18); fillRR(C.green2, x - 76, y - 74, 152, 22, [18, 18, 0, 0]); I.icon(p.icon || 'user', x, y + 10, 40, p.color ? pcol(p.color) : C.green); if (p.text) txt(p.text, x, y - 62, 15, '#fff', 800); } },
  icon: { wall: 300, center: 1, size: p => ({ w: (p.r || 60) * 2, h: (p.r || 60) * 2 }), draw: (p, x, y) => { I.icon(p.icon || 'info', x, y, p.r || 60, pcol(p.color)); } },
  coffee: { size: p => ({ w: 300 * (p.scale || 1), h: 420 * (p.scale || 1) }), draw: (p, x, y, t, st) => applianceDraw('coffee', p, x, y, t, st) },
  printer: { size: p => ({ w: 520 * (p.scale || 1), h: 300 * (p.scale || 1) }), draw: (p, x, y, t, st) => applianceDraw('printer', p, x, y, t, st) },
  machine: { size: p => ({ w: 440 * (p.scale || 0.9), h: 432 * (p.scale || 0.9) }), top: 0, draw: (p, x, y, t, st, S) => machineDraw(p, x, y, t, st, S) },
  zone: { floor: 1, size: p => ({ w: 400, h: 20 }), draw: (p, x, y, t, st, S) => { const w = (p.w || 520) / 2; I.zoneFloor(x - w, x + w, y - 55, pcol(p.color), p.text, st.draw ?? 1, win(t, st.T0 || 0, (st.T0 || 0) + 1.2, 0.3)); } },
  hang: { size: () => ({ w: 300, h: 80 }), draw: (p, x, y, t, st) => I.hang(x, p.y ?? 262, p.text || '', pcol(p.color), st.k ?? 1) },
  laptop: { size: () => ({ w: 200, h: 120 }), draw: (p, x, y) => { fillRR('#55656d', x - 100, y - 14, 200, 14, 5); fillRR('#1c2a2f', x - 84, y - 124, 168, 112, 8); fillRR(C.mint2, x - 76, y - 116, 152, 96, 4); fillRR(C.green, x - 76, y - 116, 152, 18, [4, 4, 0, 0]); for (let i = 0; i < 3; i++) fillRR('#d4e6dd', x - 66, y - 90 + i * 22, 100 - i * 14, 10, 4); } },
};
export const PROP_KINDS = Object.keys(K);
const COL = { green: C.green, red: C.red, yellow: C.yellow, blue: C.blue, orange: C.orange, ink: C.ink, dark: C.ink };
function pcol(c) { return COL[c] || c || C.green; }

function machineDraw(p, x, y, t, st, S) {
  const s = p.scale || 0.9, name = st.name || 'on';
  const run = name === 'running', err = name === 'error', off = name === 'off', open = st.open ?? (name === 'open' ? 1 : 0);
  const onText = p.text || (S.lang === 'nb' ? 'PÅ' : 'ON');
  const disp = off ? 'off' : err ? 'E04' : 'PÅ';
  // machine() hardcodes 'PÅ'; for other languages draw over it via custom text after the call
  P.machine(x, y, { s, open, display: disp, water: p.water ?? 0.6, steam: run ? 1 : 0, spray: run ? 1 : 0, pool: run ? 0.5 : 0, flash: err ? 0.6 + 0.4 * Math.sin(t * 6) : 0, btn: st.btn || 0 }, t);
  if (!err && !off && onText !== 'PÅ') { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); fillRR(C.green, -100, -163, 100, 62, 9); txt(onText, -50, -131, onText.length > 3 ? 24 : 36, '#fff', 800); ctx.restore(); }
  if (err && p.code) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); fillRR(C.redD, -100, -163, 100, 62, 9); txt(p.code, -50, -131, 34, '#fff', 800); ctx.restore(); }
}


function applianceDraw(kind, p, x, y, t, st) {
  const s = p.scale || 1, name = st.name || 'on', run = name === 'running', err = name === 'error', off = name === 'off', open = st.open ?? (name === 'open' ? 1 : 0);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const dcol = err ? C.redD : off ? '#26353c' : C.green, dtxt = err ? (p.code || 'E04') : off ? '' : (p.text || 'OK');
  poly(C.shadow, [[-150, 0], [150, 0], [260, 22], [-40, 22]]);
  if (kind === 'coffee') {
    fillRR(C.steelD, -150, -20, 300, 20, 6); fillRR('#3c4a52', -150, -420, 300, 410, 26); fillRR(C.steel2, -134, -404, 268, 150, 18);
    fillRR('#33454f', -100, -380, 200, 90, 12); fillRR(dcol, -90, -372, 180, 74, 9); if (dtxt) txt(dtxt, 0, -335, dtxt.length > 3 ? 30 : 42, '#fff', 800);
    fillRR(C.steel, -134, -240, 268, 24, 8); fillRR('#26353c', -26, -216, 52, 38, 8);
    fillRR('#1c2a2f', -110, -60, 220, 14, 6); const cupY = -60; fillRR('#ffffff', -34, cupY - 70, 68, 70, [6, 6, 22, 22]); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(40, cupY - 38, 18, -1.3, 1.3); ctx.stroke();
    if (run) { const f = 0.5 + 0.5 * Math.sin(t * 8); stroke('#6b4226', 7); line(0, -180, 0, cupY - 14); fillRR('#6b4226', -28, cupY - 14 - 40 * (0.5 + 0.5 * Math.sin(t * .8 + 1)), 56, 40, 6); circ('rgba(255,255,255,0.7)', 0, -90 - mod(t * 60, 60), 12 * f); P.steamPuffs && 0; }
    if (open > 0.05) fillRR('#e3ebe8', -134, -430 - 28 * open, 268, 22, 8);
  } else {
    fillRR('#dfe5e8', -260, -190, 520, 190, 22); fillRR('#c8d2d6', -260, -190, 520, 40, [22, 22, 0, 0]); fillRR('#33454f', 130, -150, 110, 56, 8); fillRR(dcol, 138, -144, 94, 44, 6); if (dtxt) txt(dtxt, 185, -122, dtxt.length > 3 ? 20 : 26, '#fff', 800);
    fillRR('#9eacb2', -200, -90, 400, 14, 6); fillRR('#ffffff', -150, -300 - (open ? 40 * open : 0), 300, 120, 6); for (let i = 0; i < 4; i++) fillRR('#cfd9d4', -120, -280 - (open ? 40 * open : 0) + i * 20, 240 - i * 30, 8, 4);
    const out = run ? 60 + 40 * mod(t * 0.8, 1) : 0; if (out > 0) { ctx.save(); ctx.beginPath(); ctx.rect(-170, -90, 340, 140); ctx.clip(); fillRR('#ffffff', -140, -80 + out - 60, 280, 170, 4); stroke(C.steel3, 4); for (let i = 0; i < 4; i++) line(-110, -50 + out - 60 + i * 24, 60 + i * 10, -50 + out - 60 + i * 24); ctx.restore(); }
    if (err) { circ(C.red, -200, -120, 14); }
  }
  ctx.restore();
}

const FOLLOW = { walk: 330 };
const DUR = { 'walk-to': 0, point: 1.8, 'pick-up': 1.0, 'put-down': 1.0, 'hand-over': 1.5, tick: 0.7, talk: 0, wave: 1.5, nod: 1.0, work: 2.2, label: 2.8, highlight: 2.0, camera: 1.2, wear: 0.5, show: 0.4, hide: 0.3, face: 0.3, pulse: 0.9, thumbs: 1.3, look: 1.5, state: 0.6, count: 0.5, hold: 0.4, release: 0.3, cross: 0.7 };

// anchor points for targets
function anchorOf(S, id, t) {
  const a = S.actorsById[id]; if (a) { const f = S.frames[id]; const fr = f || { x: a.x0, s: a.s }; return { x: fr.x, top: S.fy - 440 * a.s, mid: S.fy - 260 * a.s, bottom: S.fy, w: 140 * a.s, person: true }; }
  const p = S.propsById[id]; if (p) { const g = S.pframes[id]; if (g && g.holder) return anchorOf(S, g.holder, t); if (g) { return { x: g.x, top: g.top, mid: (g.top + g.base) / 2, bottom: g.base, w: g.w }; } return { x: p.px, top: p.pyTop, mid: (p.pyTop + p.pBase) / 2, bottom: p.pBase, w: 100 }; }
  return null;
}

export function prepare(params, env, kind = 'step-person') {
  const sc = env.sc, S = { params, env, lang: env.lang, sc, place: params.place || 'kitchen', fy: FY };
  S.events = resolveEvents(params.events, sc).map(e => ({ ...e, dur: e.dur ?? (e.do === 'talk' ? Math.max(0.8, ((sc.sent[e.at?.split(/[#.]/)[0]] || {}).end ?? e.T + 2) - e.T) : (DUR[e.do] ?? 1)) }));
  // cast
  let cast = params.cast || [];
  if (kind === 'lineup') {
    const n = (params.people || []).length || 4, x0 = params.x0 ?? (params.leader ? 0.27 : 0.18), x1 = params.x1 ?? (params.leader ? 0.86 : 0.82);   // a leader at the left edge keeps a clear gap to person 1
    cast = (params.people || [{}, {}, {}, {}]).map((pp, i) => ({ id: pp.id || 'p' + (i + 1), role: pp.role || 'volunteer', seed: pp.seed ?? i + 1, look: pp.look, x: n > 1 ? x0 + (x1 - x0) * i / (n - 1) : 0.5, face: pp.face || 'front', apron: pp.apron, gloves: pp.gloves }));
    if (params.leader) cast.unshift({ id: params.leader.id || 'lead', role: params.leader.role || 'supervisor', seed: params.leader.seed ?? 9, look: params.leader.look, x: params.leader.x ?? 0.06, face: 'right' });
  }
  S.cast = cast.map((c, i) => {
    const look = genPerson({ ...(c.look || {}), role: c.role || 'volunteer', seed: c.seed ?? (i + 1) });
    const face = c.face || 'right';
    return { ...c, i, look, s: c.scale ?? (c.role === 'supervisor' ? 1.1 : 1), x0: (c.x ?? (0.2 + 0.15 * i)) * W, dir0: face === 'left' ? -1 : 1, idleTurn: face === 'front' ? 0 : 0.3, hasApron: c.apron ?? look.hasApron ?? 0, gloves0: c.gloves ?? 0, hidden: !!c.hidden };
  });
  S.actorsById = Object.fromEntries(S.cast.map(c => [c.id, c]));
  S.frames = {};
  // props with placements
  S.props = (params.props || []).map((p, i) => ({ ...p, _i: i, x: (p.x ?? 0.5) * W }));
  S.propsById = Object.fromEntries(S.props.map(p => [p.id, p]));
  S.pframes = {};
  // transient held items
  S.events.forEach((e, k) => { if (e.do === 'hold') { e.item_id = `__h${k}`; const pr = { id: e.item_id, kind: e.item || 'phone', ...(e.props || {}), x: 0, transient: true, _i: 999 + k, hidden: true, vis: [{ T: e.T, v: true }] }; S.props.push(pr); S.propsById[pr.id] = pr; e._prop = pr; } });
  // walk segments per actor
  S.walks = {}; S.cast.forEach(c => { S.walks[c.id] = []; });
  let xs = Object.fromEntries(S.cast.map(c => [c.id, c.x0]));
  S.events.filter(e => e.do === 'walk-to' && S.walks[e.who]).forEach(e => {
    const x0 = xs[e.who], x1 = (e.x ?? 0.5) * W, dist = Math.abs(x1 - x0), dur = e.dur ?? Math.max(0.9, dist / FOLLOW.walk + 0.5);
    S.walks[e.who].push({ T0: e.T, T1: e.T + dur, x0, x1, ev: e }); xs[e.who] = x1; e.dur = dur;
  });
  S.xAt = (id, t) => { const c = S.actorsById[id]; let x = c.x0; for (const w of S.walks[id]) { if (t >= w.T1) x = w.x1; else if (t > w.T0) return walker(t, w.T0, w.T1, w.x0, w.x1, 0.35, c.s).x; } return x; };
  S.heldAt = heldAtFactory(S);
  // prop placements: [{T, holder, x, on, hidden}]
  for (const p of S.props) p.pl = [{ T: -1e9, holder: null, x: p.x, on: p.on || null, ex: p.dy || 0 }];
  for (const e of S.events) {
    const mid = e.T + e.dur * 0.5;
    if (e.do === 'pick-up' && S.propsById[e.target]) S.propsById[e.target].pl.push({ T: mid, holder: e.who, hand: e.hand });
    if (e.do === 'put-down') { const pr = S.propsById[e.target] || S.propsById[S.heldAt(e.who, mid)]; if (pr) { const c = S.actorsById[e.who]; const px = e.x != null ? e.x * W : S.xAt(e.who, mid) + (c ? c.dir0 : 1) * 110; pr.pl.push({ T: mid, holder: null, x: px, on: e.on || null, dx: e.dx || 0 }); } }
    if (e.do === 'hand-over') { const pr = S.propsById[e.target] || S.propsById[S.heldAt(e.who, e.T)]; if (pr) pr.pl.push({ T: mid, holder: e.to }); }
    if (e.do === 'hold' && e._prop) e._prop.pl.push({ T: e.T, holder: e.who, hand: e.hand, pose: e.pose });
    if (e.do === 'release') { const pr = S.propsById[S.heldAt(e.who, e.T)]; if (pr) { pr.pl.push({ T: e.T + 0.2, holder: null, gone: true }); } }
    if (e.do === 'state' && S.propsById[e.target]) (S.propsById[e.target].states ||= []).push({ T: e.T, to: e.to, ev: e });
    if (e.do === 'show' || e.do === 'hide') { const o = S.propsById[e.target] || S.actorsById[e.target]; if (o) (o.vis ||= []).push({ T: e.T, v: e.do === 'show' }); }
  }
  // sort placements by time (events are sorted already, but pick-up mid may reorder)
  for (const p of S.props) p.pl.sort((a, b) => a.T - b.T);
  return S;
}
// who holds what at time t (used while preparing; placements built so far in event order)
function heldAtFactory(S) { return (who, t) => { let r = null; for (const p of S.props) { let cur = null; for (const q of p.pl) if (q.T <= t) cur = q; if (cur && cur.holder === who && !cur.gone) r = p.id; } return r; }; }

function visAt(o, t, hiddenInit) { let v = !hiddenInit, T0 = -1e9; for (const q of o.vis || []) if (q.T <= t) { v = q.v; T0 = q.T; } return { v, T0 }; }
function stateAt(p, t) {
  let name = p.state || (p.kind === 'machine' ? 'on' : p.kind === 'door' ? 'closed' : 'on'), T0 = -1e9, prev = name;
  for (const q of p.states || []) if (q.T <= t) { prev = name; name = q.to; T0 = q.T; }
  const k = seg(t, T0, T0 + 0.6);
  let open; if (p.kind === 'machine' || p.kind === 'door') { const tgt = name === 'open' ? 1 : 0, from = prev === 'open' ? 1 : 0; open = lerp(from, tgt, io(k)); }
  return { name, T0, open, age: t - (p.states?.[0]?.T ?? 0) };
}

// ---------------- drawing ----------------
const hostDepth = (S, p) => { let d = 0; while (p && p.on && S.propsById[p.on] && d < 5) { p = S.propsById[p.on]; d++; } return d; };
function propFrame(S, p, t) {
  const kd = K[p.kind] || K.box, sz = kd.size(p);
  let cur = p.pl[0]; for (const q of p.pl) if (q.T <= t) cur = q;
  if (cur.gone) return null;
  const vis = visAt(p, t, p.hidden); if (!vis.v) return null;
  const mk = o => ({ kd, sz, w: sz.w, vis, cur, holder: cur.holder, pose: cur.pose, hand: cur.hand, ...o });
  if (cur.holder) return mk({ x: null, base: 0, top: 0 });
  let x = cur.x ?? p.x, base = p.y !== undefined && !K[p.kind]?.wall ? p.y : S.fy + (p.dy || 0);
  const hostId = cur.on !== undefined && cur.T > -1e8 ? cur.on : p.on, host = hostId && S.propsById[hostId];
  if (kd.wall) base = p.y ?? kd.wall;
  else if (host) {
    const h = S.pframes[hostId]; if (!h) return null; const hk = h.kd;
    x = h.x + (cur.T > -1e8 ? (cur.dx || 0) : (p.x - host.x)); base = h.base - (hk.topOf ? hk.topOf(host) : h.sz.h) + (p.dy || 0);
  }
  return mk({ x, base, top: base - (kd.center || kd.wall ? sz.h / 2 : sz.h) });
}
function propFrameBase(S, p, t) { const kd = K[p.kind] || K.box, sz = kd.size(p); return { x: p.x, base: kd.wall ? (p.y ?? kd.wall) : S.fy, top: S.fy - sz.h, w: sz.w }; }

function actorFrame(S, c, t) {
  const walks = S.walks[c.id], ev = S.events;
  // position
  let x = c.x0, ph = 0, amp = 0, moveDir = 0, dist0 = 0;
  for (const w of walks) {
    if (t >= w.T1) { x = w.x1; moveDir = Math.sign(w.x1 - w.x0) || moveDir; }
    else if (t > w.T0) { const q = walker(t, w.T0, w.T1, w.x0, w.x1, 0.35, c.s); x = q.x; ph = q.ph; amp = q.amp; moveDir = q.dir; break; }
  }
  // facing events
  let dir = c.dir0, idleTurn = c.idleTurn;
  for (const e of ev) if (e.do === 'face' && e.who === c.id && e.T <= t) { if (e.dir === 'front') idleTurn = 0; else { dir = e.dir === 'left' ? -1 : 1; idleTurn = 0.3; } if (e.target) { const a = anchorOf(S, e.target, t); if (a) { dir = Math.sign(a.x - x) || dir; idleTurn = 0.3; } } }
  if (moveDir) { dir = moveDir; }
  let turn = lerp(idleTurn, 1, clamp(amp * 3));
  // gestures
  const g = ev.filter(e => e.who === c.id && ['point', 'pick-up', 'put-down', 'hand-over', 'wave', 'work', 'thumbs', 'tick', 'look'].includes(e.do) && t >= e.T - 0.01 && t <= e.T + e.dur + 0.3);
  const gw = e => io(seg(t, e.T, e.T + 0.32)) * (1 - io(seg(t, e.T + e.dur - 0.28, e.T + e.dur)));
  let gT = null, gwMax = 0;
  for (const e of g) { const w = gw(e); if (w > gwMax) { gwMax = w; gT = e; } }
  const tgtEv = g.find(e => (e.target || e.to) && e.do !== 'tick'); let gdir = dir;
  if (tgtEv) { const a = anchorOf(S, tgtEv.do === 'hand-over' ? tgtEv.to : tgtEv.target, t); if (a) gdir = Math.sign(a.x - x) || dir; }
  const tw = tgtEv ? gw(tgtEv) : 0;
  if (tw > 0 && amp < 0.1) { if (gdir !== dir) { turn = tw < .5 ? lerp(turn, 0, tw * 2) : lerp(0, 0.55, (tw - .5) * 2); if (tw >= .5) dir = gdir; } else turn = lerp(turn, 0.55, tw); }
  // talking
  let talk = 0; for (const e of ev) if (e.do === 'talk' && e.who === c.id) talk = Math.max(talk, win(t, e.T, e.T + e.dur, 0.15) * 0.85);
  let nod = 0; for (const e of ev) if (e.do === 'nod' && e.who === c.id) nod += 8 * Math.sin(Math.PI * 2 * 1.5 * (t - e.T)) * win(t, e.T, e.T + e.dur, .15);
  return { x, ph, amp, dir, turn, talk, nod, g, gw, gT, tgtEv, moveDir };
}

function visibleActor(S, c, t) { const v = visAt(c, t, c.hidden); return v.v ? { k: globalThis.THEME_HOOKS?.popScale ? globalThis.THEME_HOOKS.popScale(seg(t, v.T0, v.T0 + 0.3)) : outBack(seg(t, v.T0, v.T0 + 0.4), 1.2), T0: v.T0 } : (v.T0 > -1e8 && t - v.T0 < 0.3 ? { k: 1 - seg(t, v.T0, v.T0 + 0.3), T0: v.T0 } : null); }

const POSE = { carry: [64, -232], front: [70, -222], photo: [64, -372], ear: [50, -366], chest: [54, -262] };

export function draw(S, t) {
  const fy = S.fy, P0 = S.params, items = [];
  // ---- background
  onBg(() => { place(S.place, 0, { decor: P0.decor }); });
  // prop frames
  S.pframes = {};
  const order = S.props.slice().sort((a, b) => hostDepth(S, a) - hostDepth(S, b));
  for (const p of order) { const f = propFrame(S, p, t); if (f) S.pframes[p.id] = f; }
  // actor frames
  const af = {};
  for (const c of S.cast) { const f = actorFrame(S, c, t); af[c.id] = f; S.frames[c.id] = { x: f.x, s: c.s }; }
  // back props
  onFg(() => {
    if (P0.decor !== false && globalThis.THEME_HOOKS?.decor !== false) for (const d of decorFor(S.place, fy)) scope({ id: 'decor-' + d.id, kind: 'decor', x: (d.box[0] + d.box[2]) / 2, bb: d.box, floor: false, zone: null, box: d.box, T0: null }, d.draw);   // set dressing (kitchen counters/hood/racks, changing-room lockers/bench), library/decor.js
    for (const p of S.props) {
      const f = S.pframes[p.id]; if (!f || f.holder || p.z === 'front') continue;
      drawProp(S, p, f, t);
    }
    // marks, highlights drawn after people; people first
    for (const c of S.cast) {
      const vis = visibleActor(S, c, t); if (!vis) continue;
      const f = af[c.id]; const o = { ...c.look };
      const sway = Math.sin(t * 1.7 + c.i * 1.3) * 1.5;
      // base arms
      let arms = f.amp > 0.02 ? swing(f.ph, f.amp, f.dir) : { r: A.down(1), l: A.down(-1) };
      const Pp = { x: f.x, y: fy + (c.dy || 0), s: c.s, turn: f.turn, dir: f.dir };
      // gestures
      for (const e of f.g) {
        const w = f.gw(e); if (w <= 0) continue;
        const sd = f.turn > 0.45 ? -f.dir : (e.hand === 'l' ? -1 : e.hand === 'r' ? 1 : (anchorOf(S, e.target || e.to, t)?.x ?? f.x + f.dir) >= f.x ? 1 : -1);
        const key = sd > 0 ? 'r' : 'l';
        if (e.do === 'point' || e.do === 'tick' || e.do === 'look') {
          const a = e.target ? anchorOf(S, e.target, t) : { x: (e.x ?? 0.5) * W, mid: e.y != null ? e.y * H : fy - 300 };
          if (a && e.do === 'point') { const ang = reachW(Pp, sd, a.x, (e.aim === 'top' ? a.top : a.mid) ?? a.mid, 1); arms[key] = lerpArm(arms[key], ang, w); }
          if (e.do === 'tick') { const ang = reachW(Pp, sd, f.x + f.dir * 110, fy - 330 * c.s + Math.sin(t * 8) * 8, 1); arms[key] = lerpArm(arms[key], ang, w); }
        }
        if (e.do === 'wave') { const ang = [sd * (2.5 + 0.18 * Math.sin(t * 9)), sd * (2.9 + 0.5 * Math.sin(t * 9 + 1))]; arms[key] = lerpArm(arms[key], ang, w); }
        if (e.do === 'thumbs') { arms[key] = lerpArm(arms[key], reachW(Pp, sd, f.x + f.dir * 70 * c.s, fy - 400 * c.s, 1), w); }
        if (e.do === 'pick-up' || e.do === 'put-down' || e.do === 'hand-over' || e.do === 'work') {
          let a;
          if (e.do === 'pick-up') a = anchorOf(S, e.target, t);
          else if (e.do === 'put-down') { const pl = S.propsById[e.target]; const px = e.x != null ? e.x * W : f.x + f.dir * 110; const hostA = e.on ? anchorOf(S, e.on, t) : null; a = { x: hostA ? hostA.x : px, mid: hostA ? hostA.top - 30 : fy - 90 }; }
          else if (e.do === 'hand-over') { const o = anchorOf(S, e.to, t); a = { x: (f.x + o.x) / 2 + Math.sign(o.x - f.x) * 40, mid: fy - 250 * c.s }; }
          else a = e.target ? anchorOf(S, e.target, t) : { x: f.x + f.dir * 120, mid: fy - 200 };
          if (a) {
            const osc = e.do === 'work' ? Math.sin(t * 7) * 34 : 0, oy = e.do === 'work' ? Math.sin(t * 3.5) * 10 : 0;
            const tx = a.x + osc, ty = (e.do === 'pick-up' ? a.mid : a.mid) + oy;
            if (e.do === 'pick-up' || e.do === 'put-down') { const both = !!(S.propsById[e.target || S.heldAt(e.who, e.T)] && ['crate', 'box', 'plates'].includes((S.propsById[e.target || S.heldAt(e.who, e.T)] || {}).kind)); arms[key] = lerpArm(arms[key], reachW(Pp, sd, tx, ty, 1), w); if (both) arms[key === 'r' ? 'l' : 'r'] = lerpArm(arms[key === 'r' ? 'l' : 'r'], reachW(Pp, -sd, tx - sd * 20, ty, 1), w); }
            else arms[key] = lerpArm(arms[key], reachW(Pp, sd, tx, ty, 1), w);
          }
        }
      }
      // holding
      const held = S.props.filter(p => S.pframes[p.id]?.holder === c.id);
      for (const p of held) {
        const pf = S.pframes[p.id], pl = pf.cur, since = pl.T;
        const wk = io(seg(t, since - (pl.pose ? 0 : 0), since + 0.3));
        const pose = pl.pose || ((p.kind === 'crate' || p.kind === 'box' || p.kind === 'plates') ? 'front' : 'carry');
        const [px, py] = POSE[pose]; const d = f.dir, sd = pf.hand === 'l' ? -1 : pf.hand === 'r' ? 1 : (f.turn > 0.45 ? -d : d);
        if (pose === 'front') { for (const s2 of [1, -1]) arms[s2 > 0 ? 'r' : 'l'] = lerpArm(arms[s2 > 0 ? 'r' : 'l'], reach(s2, d * px, py, f.turn, d, 1), wk); }
        else arms[sd > 0 ? 'r' : 'l'] = lerpArm(arms[sd > 0 ? 'r' : 'l'], reach(sd, d * px, py, f.turn, d, 1), wk);
        o.heldItems = (o.heldItems || []); o.heldItems.push({ p, pose, sd });
      }
      // wear events
      let apron = c.hasApron ? 1 : 0, gloves = !!c.gloves0, headOn = true;
      for (const e of S.events) if (e.do === 'wear' && e.who === c.id && e.T <= t + 0.5) { if (e.item === 'apron') apron = outBack(seg(t, e.T, e.T + e.dur), 1) ; if (e.item === 'gloves' && t >= e.T + 0.15) gloves = true; if (e.item === 'headwear') headOn = true; }
      for (const e of S.events) if (e.do === 'wear' && e.who === c.id && e.item === 'apron' && e.off && e.T <= t) apron = 1 - seg(t, e.T, e.T + 0.4);
      const sc = vis.k;
      const holdFront = hands => {
        for (const hi of o.heldItems || []) { const pf = S.pframes[hi.p.id]; const kd = pf.kd; const g = kd.grip || [0, 0]; const hnd = hi.pose === 'front' ? [(hands.r[0] + hands.l[0]) / 2, (hands.r[1] + hands.l[1]) / 2] : (hi.sd > 0 ? hands.r : hands.l); const d = f.dir; const gx = (hi.pose === 'front' ? 0 : 0) + (g[0] || 0); drawProp(S, hi.p, pf, t, hnd[0] + gx, hnd[1] + g[1], true); }
      };
      scope({ id: c.id, kind: 'person', box: [f.x - 150 * c.s, fy - 480 * c.s, f.x + 150 * c.s, fy + 60], T0: vis.T0 > -1e8 ? vis.T0 : null }, () => {
      ctx.save(); if (sc < 0.999) { ctx.translate(f.x, fy); ctx.scale(sc, sc); ctx.translate(-f.x, -fy); }
      person(f.x, fy + (c.dy || 0), { ...o, s: c.s, dir: f.dir, turn: f.turn, arms, apron, gloves, walkAmp: f.amp, ph: f.ph, dy: sway, lookX: f.dir * 0.6, talk: f.talk, nod: f.nod, holdFront: o.heldItems ? holdFront : null }, t);
      ctx.restore(); });
    }
    // front props
    for (const p of S.props) { const f = S.pframes[p.id]; if (f && !f.holder && p.z === 'front') drawProp(S, p, f, t); }
    // marks / labels / highlights / counters
    drawOverlays(S, t, af);
  });
  void items; void P0;
}

// theme object scope: every person / prop is drawn inside scope() so a theme can give each object its own treatment (sticker die-cut border,
// blueprint per-object draw-on). Registers the object in THEME_FRAME.objs; THEME_HOOKS.object(meta, fn) may redirect fn's drawing. Nested calls (held items) join their holder.
let _depth = 0;
function scope(meta, fn) {
  if (_depth || !globalThis.THEME_FRAME) return fn();
  _depth++; try { const h = globalThis.THEME_HOOKS?.object; globalThis.THEME_FRAME.objs.push({ ...meta, m: ctx.getTransform() }); if (h) h(meta, fn); else fn(); } finally { _depth--; }
}
function drawProp(S, p, f, t, hx, hy, held) {
  if (held || _depth) return drawProp0(S, p, f, t, hx, hy, held);
  const w = f.sz.w, x = f.x, tall = p.kind === 'hang';
  scope({ id: p.id, kind: p.kind, x, bb: [x - w / 2, f.base - f.sz.h, x + w / 2, f.base], floor: !f.holder && Math.abs(f.base - S.fy) < 10, zone: p.kind === 'zone' ? [x - (p.w || 520) / 2, x + (p.w || 520) / 2, f.base - 115, f.base - 15, p.color] : null, box: [x - w / 2 - 60, tall ? -20 : Math.min(f.top, f.base - f.sz.h) - (['machine', 'coffee', 'printer'].includes(p.kind) ? 340 : 90), x + w / 2 + 60, tall ? 480 : Math.max(f.base, f.top + f.sz.h) + 60], T0: f.vis && f.vis.v && f.vis.T0 > -1e8 ? f.vis.T0 : null }, () => drawProp0(S, p, f, t, hx, hy, held));
}
function drawProp0(S, p, f, t, hx, hy, held) {
  const st = stateAt(p, t); st.age = t - S.sc.t0; st.T0 = st.T0 > -1e8 ? st.T0 : (p.states?.[0]?.T ?? 0);
  if (p.kind === 'zone') { const sv = (p.vis || [])[0]; st.draw = seg(t, sv ? sv.T : S.sc.t0, (sv ? sv.T : S.sc.t0) + 0.8); st.T0 = sv ? sv.T : S.sc.t0; }
  if (p.kind === 'hang') { const sv = (p.vis || [])[0]; st.k = seg(t, sv ? sv.T : S.sc.t0, (sv ? sv.T : S.sc.t0) + 0.5); }
  let scale = 1; const vis = f.vis; if (vis && vis.T0 > -1e8 && vis.v) scale = globalThis.THEME_HOOKS?.popScale ? globalThis.THEME_HOOKS.popScale(seg(t, vis.T0, vis.T0 + 0.3)) : outBack(seg(t, vis.T0, vis.T0 + 0.4), 1.2);   // theme hook popScale(p 0..1): own pop-in curve (sticker)
  for (const e of S.events) if (e.do === 'pulse' && e.target === p.id) scale *= 1 + 0.12 * win(t, e.T, e.T + e.dur, 0.25);
  const x = held ? hx : f.x, y = held ? hy : f.base;
  ctx.save(); if (scale !== 1) { const cy = held ? y : y - f.sz.h / 2; ctx.translate(x, cy); ctx.scale(scale, scale); ctx.translate(-x, -cy); }
  if (p.kind === 'machine' && f.kd) st.btn = win(t, ...(btnWindow(S, p) || [-9, -9]), 0.1);
  if (!(globalThis.THEME_HOOKS?.prop?.(p, x, y, t, st, S, f.sz, held))) f.kd.draw(p, x, y, t, st, S);   // theme hook prop(...) -> true when the theme drew the prop itself (sticker)
  ctx.restore();
}
function btnWindow(S, p) { const e = (p.states || [])[0]; return e ? [e.T - 0.2, e.T + 0.3] : null; }

function drawOverlays(S, t, af) {
  for (const e of S.events) {
    if (e.target == null && e.do !== 'count') continue;
    const a = e.target != null ? anchorOf(S, e.target, t) : null;
    if (e.do === 'tick' || e.do === 'cross') {
      if (!a || t < e.T) continue; const k = outBack(seg(t, e.T, e.T + 0.45), 1.8);
      if (e.do === 'tick') check(a.x + (a.person ? 0 : 0), a.top - 34, 30 * k, 1, C.green2);
      else { ctx.save(); circ(C.red, a.x, a.top - 34, 30 * k); stroke('#fff', 7); ctx.beginPath(); ctx.moveTo(a.x - 11 * k, a.top - 45 * k + 11 * (1 - k)); ctx.lineTo(a.x + 11 * k, a.top - 23 * k); ctx.moveTo(a.x + 11 * k, a.top - 45 * k + 11); ctx.lineTo(a.x - 11 * k, a.top - 23 * k); ctx.stroke(); ctx.restore(); }
    }
    if (e.do === 'label' && a) {
      const k = outBack(seg(t, e.T, e.T + 0.35), 1.3) * (1 - io(seg(t, e.T + e.dur - 0.3, e.T + e.dur)));
      if (k > 0.01 && t < e.T + e.dur) I.bubble(a.x + (e.dx || 0), a.top - 18 + (e.dy || 0), e.text || '', k, { size: e.size || 38, bg: e.color ? pcolor(e.color) : '#ffffff', fg: e.color ? '#fff' : C.ink, n: S.events.filter(q => q.do === 'label' && q.target != null).indexOf(e) + 1, ax: a.x, ay: a.top + 24 });
    }
    if (e.do === 'highlight' && a) {
      const k = win(t, e.T, e.T + e.dur, 0.3); if (k <= 0) continue;
      ctx.save(); ctx.globalAlpha = k; stroke(C.hivis, 8); const r = Math.max(a.w * 0.65, 60) + 8 * Math.sin(t * 6); ctx.beginPath(); ctx.arc(a.x, (a.top + a.bottom) / 2, r, 0, 7); ctx.stroke(); ctx.restore();
    }
    if (e.do === 'point' && e.arrow && a) { const k = win(t, e.T, e.T + e.dur, 0.3); if (k > 0) { ctx.save(); ctx.globalAlpha = k; I.arrow(a.x, a.top - 120 - 10 * Math.sin(t * 5), a.x, a.top - 30, C.green, 12); ctx.restore(); } }
  }
  // counter (lineup)
  const total = S.cast.filter(c => c.id !== (S.params.leader?.id || 'lead')).length;
  let n = null, Tn = 0; for (const e of S.events) if (e.do === 'count' && e.T <= t) { n = e.n ?? 0; Tn = e.T; }
  if (n !== null) { const k = outBack(seg(t, Tn, Tn + 0.35), 1.6); ctx.save(); ctx.translate(W / 2, 190); ctx.scale(k, k); pill(`${n} / ${S.params.total ?? total}`, 0, 0, 80, n >= (S.params.total ?? total) ? C.green : C.blue, '#ffffff', 56, 800, true, 3); ctx.restore(); }
}
const pcolor = c => COL[c] || c;

export function camera(S, t) {
  const E = S.events.filter(e => e.do === 'camera'); if (!E.length) return null;
  let z = 1, fx = 960, fy = 600;
  for (const e of E) { const k = io(seg(t, e.T, e.T + e.dur)); z = lerp(z, e.zoom ?? 1, k); fx = lerp(fx, (e.x ?? 0.5) * W, k); fy = lerp(fy, (e.y ?? 0.55) * H, k); }
  return { z, fx, fy };
}
export const stepPerson = { prepare: (p, env) => prepare(p, env, 'step-person'), draw, camera };
export const lineup = { prepare: (p, env) => prepare(p, env, 'lineup'), draw, camera };

// machine: one big appliance, states + labels (wrapper around the actor engine)
export const machine = {
  prepare: (p, env) => {
    const kind = p.appliance || 'machine', extra = !!(p.clock || p.door), dur = Math.max(2, (env.sc.t1 || 0) - (env.sc.t0 || 0)) || 8;
    const pr = { id: 'machine', kind, scale: p.scale ?? (kind === 'machine' ? 1.5 : 1.8), x: p.x ?? (extra ? 0.6 : 0.5), state: p.state || 'on', ...(p.machine || {}) };
    const props = [pr], events = (p.events || []).map(e => ({ target: 'machine', ...e }));
    if (p.clock) {   // wall clock with hands: "7:00" static, "7:00>8:00" sweeps over the scene
      const [a, b] = String(p.clock).split('>').map(x => { const m = /(\d{1,2})[:.](\d{2})/.exec(x); return m ? +m[1] * 60 + +m[2] : null; }), a0 = a ?? 600, span = b == null ? 0 : (b - a0 + 1440) % 1440;
      props.push({ id: 'clock', kind: 'clock', x: p.door ? 0.3 : 0.2, y: 330, r: 120, hour: Math.floor(a0 / 60) % 12, minute: a0 % 60, speed: span / dur });
    }
    if (p.door) props.push({ id: 'door', kind: 'door', x: 0.9, state: p.door === 'open' ? 'open' : 'closed' });
    if (p.timer) events.push({ at: 'scene', dt: 0.5, do: 'label', target: p.clock ? 'clock' : 'machine', text: String(p.timer), dur: 60, size: 56 });
    return prepare({ place: p.place || 'plain', decor: p.decor, cast: [], props, events }, env, 'step-person');
  }, draw, camera };
