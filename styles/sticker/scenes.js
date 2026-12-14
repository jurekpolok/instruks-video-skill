// Sticker style: skill scene types -> the ORIGINAL's shots. Everything that is drawn comes from ./original.js (verbatim copy of the approved preview:
// people, props, word stickers, card(), place() pop-in, actor(), peel backdrops). This file only decides WHAT goes where, using the original shot
// layouts (style-previews-3 sticker-explainer-v2: beat1 desk + supervisor + word sticker, beat2 arrivals, beat3 line-up + clipboard + ticks) with the
// plan's data (people, props, labels, events) substituted in. No camera, objects pop in one after another and slide off before the next shot.
import * as O from './original.js';
const { P, place, actor, word, card, discs, spr, gshadow, memo, makeSticker, rr, circ, cl, lerp, eo3, eio, ramp, alt, BCC, NAVY, INK, RED, CREAM, STEEL } = O;
const g = () => O.getCtx();
const GROUND = 850, GREEN2 = '#14724b';
const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const WC = [[NAVY, '#fff'], [BCC.hivis, INK], [RED, '#fff'], [GREEN2, '#fff']];

// ------------------------------------------------------------------ word stickers (the original's word(), placed so they stay inside the frame / out of the chip)
function wordW(text, size, px = 36, b = 14) { const c = g(); c.save(); c.font = `800 ${size}px Cap`; const w = c.measureText(text).width + px * 2 + b * 2; c.restore(); return w; }
export function wordSz(text, size, maxW = 1560) { let s = size; while (s > 30 && wordW(text, s) > maxW) s -= 2; return s; }
function wordAt(Q, text, x, y, o = {}) {
  if (!text) return;
  const k = o.ci ?? 0, [bg, fg] = o.col || WC[k % WC.length];
  const size = wordSz(text, o.size ?? (text.length <= 7 ? 76 : text.length <= 14 ? 58 : text.length <= 22 ? 48 : 40));
  const w = wordW(text, size), px = size > 70 ? 40 : 34, py = Math.round(size * .26);
  x = cl(x, w / 2 + 30, 1920 - w / 2 - 30); if (y < 196 && x - w / 2 < 450) x = 450 + w / 2;
  P({ x, y, in: o.in ?? Q.B + .7, dur: .3, fy: o.fy ?? -30, rot: (hash(text) - .5) * .07, wob: .004, ph: k, out: o.out ?? Q.out, od: .3, oy: -400, ox: 0, orot: 0 }, () => word(text, { size, fg, bg, px, py, r: Math.round(size * .36) }));
}
const sparkleAt = (Q, x, y, t0, sc = .4) => P({ x, y, in: t0, dur: .3, sc, spin: .3, wob: 0, out: Q.out, od: .3, oy: -300, ox: 0 }, () => spr(O.sparkle()));
const tickAt = (Q, x, y, t0, sc = .46) => P({ x, y, in: t0, dur: .28, sc, spin: 0, wob: 0, out: Q.out, od: .3 }, () => spr(O.tick()));


// idle life: the original's actors bob 3 px; on top of that people (and the appliance) breathe by +-2 % about the feet, so a held shot is never a still image.
// The invisible bbox below only tells scripts/check.mjs (which records path/text calls, not bitmaps) that a sprite is there and moves.
const breathe = (ph, amp = .02) => 1 + amp * Math.sin(O.T_() * 1.95 + ph);
function track(x, y, w, h, o = {}) { if (O.T_() < (o.in ?? 0)) return; const c = g(); c.save(); c.globalAlpha = o.alpha ?? 1; c.fillStyle = 'rgba(0,0,0,0)'; c.beginPath(); c.rect(x - w / 2, y - h, w, h); c.fill(); c.restore(); }
function A(id, o) { const b = breathe(o.ph || 0); actor(id, { ...o, sc: o.sc * b }); const hh = 800 * o.sc * b; track(o.x, o.y - hh * .55, 190 * o.sc, hh * .45, o); track(o.x, o.y - hh * .3, 190 * o.sc, hh * .4, o); track(o.x, o.y, 190 * o.sc, hh, o); }

// ------------------------------------------------------------------ people
const SCALE = { solo: .74, pair: .7, leader: .66, vol: .62, dev: .78 };
function pickIds(cast) {
  const used = new Set(), out = [], free = ['C', 'A', 'B', 'D'];
  const want = c => {
    const l = c.look || {};
    if (c.role === 'supervisor') return 'S';
    if (l.beard) return 'B'; if (l.hairStyle === 'long') return 'D'; if (l.glasses) return 'A';
    return null;
  };
  for (const c of cast) { let id = want(c); if (!id || used.has(id)) id = free.find(f => !used.has(f)) || 'C'; used.add(id); out.push(id); }
  return out;
}
const MAXCAST = 2;
// kitchen people wear the original's hairnet (net colour from previews-2's supervisor): PEOPLE entries X -> Xn
for (const k of ['A', 'B', 'C', 'D', 'S']) O.PEOPLE[k + 'n'] = { ...O.PEOPLE[k], net: '#98a2a6' };
const net = (id, on) => (on ? id + 'n' : id);
function chooseCast(p) {
  const all = p.cast || [], sup = all.find(c => c.role === 'supervisor');
  let ch = all.filter(c => !c.hidden);
  if (ch.length > MAXCAST) { const first = ch.find(c => c !== sup) || ch[0]; ch = sup && sup !== first ? [first, sup] : ch.slice(0, MAXCAST); ch = all.filter(c => ch.includes(c)); }
  return ch;
}
const carryFor = kind => (kind === 'crate' || kind === 'box' || kind === 'pallet' ? 'carryCC' : kind === 'plates' || kind === 'cutlery' ? 'dry' : kind === 'aid-kit' ? 'kit' : kind === 'clipboard' ? 'cardsR' : kind === 'phone' ? 'phoneR' : 'carryCC');

// state of one cast member at time t: position (walk-to events), pose (point / carry / work), bump list (talk / nod)
function personAt(Q, c, i, t) {
  const evs = Q.ev.filter(e => e.who === c.id), walks = evs.filter(e => e.do === 'walk-to');
  let x = c.x, walking = false, w0 = 0;
  for (const e of walks) {
    const x1 = cl(c.x + ((e.x ?? .5) * 1920 - c.x0) * .7, 200, 1720), a = e.T, b = e.T + (e.dur ?? 1.2);
    if (t >= b) { x = x1; continue; }
    if (t > a) { x = lerp(x, x1, eio(ramp(t, a, b))); walking = true; w0 = a; }
    break;
  }
  let pose = c.face === 'left' ? 'idleL' : c.face === 'front' ? 'idle' : 'idleR';
  const holdKind = (() => { let k = null; for (const e of evs) { if (e.T + .4 > t) break; if (e.do === 'pick-up') k = Q.propKind(e.target); if (e.do === 'put-down' || e.do === 'release' || e.do === 'hand-over') k = null; if (e.do === 'hold') k = e.item || 'phone'; } return k; })();
  if (holdKind) pose = carryFor(holdKind);
  for (const e of evs) {
    if (t < e.T || t > e.T + (e.dur || 1)) continue;
    if (e.do === 'point') pose = (Q.xOf(e.target) ?? x + 1) >= x ? 'pointR' : 'pointL';
    else if (e.do === 'work') pose = 'wipeR';
    else if (e.do === 'wave' || e.do === 'thumbs') pose = 'greetCards';
  }
  if (walking) pose = 'walk';
  return { x, pose, walking, w0, legs: walking ? alt(t + i * .1, w0, .3) : 'S', bump: evs.filter(e => e.do === 'talk' || e.do === 'nod' || e.do === 'thumbs' || e.do === 'wave').map(e => e.T) };
}

// ------------------------------------------------------------------ props -> the original's stickers
// ground: sits on the floor line (anchor bottom centre), c: centred sticker, w/h native size
const GP = {
  machine: { w: 460, h: 590, y: 872, sc: .92, ground: 1, draw: (Q, pr, t) => { gshadow(240); spr(O.dishwasher()); O.dwLive(dwState(Q, pr, t)); } },
  desk: { w: 560, h: 300, y: GROUND, sc: .86, ground: 1, draw: () => { gshadow(300); spr(O.deskSt()); } },
  table: { w: 360, h: 330, y: GROUND, sc: 1.1, ground: 1, draw: () => { gshadow(220); spr(O.table()); } },
  door: { w: 340, h: 560, y: 880, sc: .95, ground: 1, draw: (Q, pr, t) => spr(O.door(stateOf(Q, pr, t) === 'open')) },
  crate: { w: 280, h: 190, y: GROUND + 30, sc: 1.05, ground: 1, draw: (Q, pr) => spr(O.crate(pr.load === 'dirty' || pr.dirty)) },
  whiteboard: { w: 330, h: 440, cy: 520, sc: 1.15, center: 1, draw: () => spr(O.clipSt()) },
  clipboard: { w: 330, h: 440, cy: 540, sc: .85, center: 1, draw: () => spr(O.clipSt()) },
  'aid-kit': { w: 240, h: 190, cy: 640, sc: 1.3, center: 1, draw: () => spr(O.kitSt()) },
  alarm: { w: 300, h: 320, cy: 420, sc: .9, center: 1, draw: (Q, pr, t) => { const on = /ring|on/.test(stateOf(Q, pr, t) || ''); if (on) g().rotate(Math.sin(O.T_() * 9) * .09); spr(O.bellSt()); } },
  plates: { w: 260, h: 124, cy: 760, sc: 1.2, center: 1, draw: () => spr(O.plateSt()) },
  clock: { w: 184, h: 184, cy: 300, sc: .85, center: 1, draw: (Q) => O.clockDraw(O.T_() - Q.B) },
  'exit-sign': { w: 520, h: 130, cy: 215, sc: .9, center: 1, wall: 1, draw: () => spr(O.exitSign()) },
  icon: { w: 130, h: 130, cy: 300, sc: .5, center: 1, wall: 1, draw: (Q, pr) => iconSprite(pr.icon) },
  board: { w: 130, h: 130, cy: 300, sc: .5, center: 1, wall: 1, draw: (Q, pr) => iconSprite(pr.icon) },
  zone: { w: 660, h: 150, cy: 832, sc: 1, center: 1, floor: 1, draw: (Q, pr) => spr(O.matSt(/red/i.test(pr.color || '') ? RED : BCC.green, /red/i.test(pr.color || '') ? 'r' : 'g')) },
};
GP.coffee = { ...GP.machine, sc: .62 }; GP.printer = { ...GP.desk, sc: .62 }; GP.box = GP.crate; GP.pallet = GP.crate; GP.laptop = null;
function iconSprite(icon) {
  const K = { warning: 3.4, stop: 3.4, fire: 1.35, firstaid: .88, info: 1.6, check: 3.6, user: 1.9, phone: 3.2, clock: 2.2, lock: 1.6, key: 3.2, mail: 2.9, photo: 3.2, gear: 3.2, run: 3.4 };
  const m = { warning: () => spr(O.warnSt()), stop: () => spr(O.warnSt()), fire: () => spr(O.bellSt()), firstaid: () => spr(O.crossSt()), info: () => spr(O.shieldSt()), check: () => spr(O.tick()), user: () => spr(O.head('C')), phone: () => spr(O.badge('crate')), clock: () => O.clockDraw(0), lock: () => spr(O.shieldSt()), key: () => spr(O.badge('shelf')), mail: () => spr(O.planeSt()), photo: () => spr(O.badge('crate')), gear: () => spr(O.badge('shelf')), run: () => spr(O.warnSt()) };
  const c = g(); c.save(); const k = K[icon] || 3.6; c.scale(k, k); (m[icon] || (() => spr(O.tick())))(); c.restore();
}
function stateOf(Q, pr, t) { let s = pr.state || null; for (const e of Q.ev) if (e.do === 'state' && (e.target === pr.id || (Q.isMachine && e.target === 'machine')) && e.T <= t) s = e.to; return s; }
function dwState(Q, pr, t) {
  const s = stateOf(Q, pr, t) || 'on', T0 = Q.ev.filter(e => e.do === 'state' && e.T <= t).map(e => e.T).pop() ?? Q.B, nb = Q.lang === 'nb' ? 'PÅ' : 'ON', m = pr.machine || Q.p.machine || {};
  if (s === 'error') return { disp: m.code || 'E04', col: '#ff6a55', load: 1 };
  if (s === 'off') return { disp: '', load: 1 };
  if (s === 'running') { const k = ramp(t, T0, T0 + 3); return { disp: m.text || nb, water: k * (m.water ?? 1), load: k > .5 ? 0 : 1 }; }
  return { disp: m.text || nb, load: 1, water: 0 };
}
function steam(Q, t, x, y) {
  const c = g();
  for (let i = 0; i < 4; i++) { const ph = ((t - Q.B) * .42 + i / 4) % 1; c.save(); c.translate(x + (i % 3) * 40 + Math.sin(ph * 6 + i * 2) * 14, y - ph * 110); const s = .3 + ph * .35; c.scale(s, s); c.globalAlpha = Math.min(1, ph * 10) * (1 - ph * ph * ph); spr(O.cloud()); c.restore(); }
}

// ------------------------------------------------------------------ the original's shots
// step-person = beat1/beat2: hero prop on the floor line + 1-2 people (+ small side prop) + word stickers. Cap: 2 people, hero + 1 side prop, 1 wall prop.
function stepPerson(Q) {
  const { p, t, B, out } = Q, cast = chooseCast(p), n = cast.length, ids = pickIds(cast);
  const place_ = p.place || '', kitchen = place_ === 'kitchen';
  // props: drop the decorative ones, keep hero + side + wall
  const props = (p.props || []).filter(pr => GP[pr.kind] && !pr.hidden);
  const targeted = new Set(Q.ev.flatMap(e => [e.target, e.item].filter(Boolean)));
  const ground = props.filter(pr => GP[pr.kind].ground && !pr.on), others = props.filter(pr => !GP[pr.kind].ground && !pr.on && GP[pr.kind].center);
  const pri = ['machine', 'desk', 'table', 'door', 'coffee', 'printer', 'crate', 'box', 'pallet'];
  ground.sort((a, b) => pri.indexOf(a.kind) - pri.indexOf(b.kind));
  let hero = ground[0] || others.find(o => o.kind === 'whiteboard' || o.kind === 'clipboard') || null;
  let second = ground.find(pr => pr !== hero && (targeted.has(pr.id) || pr.kind !== 'door' || !hero));
  if (n >= 2 && second && !targeted.has(second.id)) second = null;
  const wallP = others.find(o => o !== hero && (GP[o.kind].wall || o.kind === 'clock' || o.kind === 'alarm' || o.kind === 'aid-kit' || o.kind === 'plates'));
  const solo = n <= 1, left = (cast[0]?.x ?? .3) < .5;
  const px = n >= 2 ? [380, 1540] : left ? [430] : [1490];
  const hx = n >= 2 ? 960 : left ? 1130 : 790, sx = n >= 2 ? null : left ? 1650 : 270, wx = n >= 2 ? 960 : left ? 1640 : 280;
  const pos = new Map();
  const drawProp = (pr, x, delay, scMul = 1, fy = 220) => {
    const d = GP[pr.kind]; pos.set(pr.id, x);
    const sc = (pr.scale && !d.center ? Math.min(pr.scale, 1.2) : 1) * d.sc * scMul;
    const hidden = Q.ev.filter(e => (e.do === 'pick-up' && e.target === pr.id)).map(e => e.T + .4)[0];
    const y = d.center ? d.cy : d.y;
    P({ x, y, in: B + delay, dur: .35, fy: d.center ? 40 : fy, sc, wob: 0, spin: d.center ? -.12 : 0, out: hidden != null ? Math.min(out, hidden) : out, od: hidden != null ? .01 : .3, rot: d.center ? -.012 : 0 }, () => d.draw(Q, pr, O.T_()));
    return { x, top: y - (d.center ? d.h * sc / 2 : d.h * sc), w: d.w * sc };
  };
  const hb = hero ? drawProp(hero, hero.kind === 'whiteboard' || hero.kind === 'clipboard' ? (n >= 2 ? 960 : hx) : hx, .1, solo ? 1 : (hero.kind === 'machine' ? .95 : 1)) : null;
  if (second) drawProp(second, sx ?? 1650, .45, .85);
  let wb = null; if (wallP) { wb = drawProp(wallP, wx, .6, 1, -60); }
  // door + exit-sign pairing like the original (s08): an exit-sign prop sits above the door
  // people
  const prs = cast.map((c, i) => {
    const x0 = px[i] ?? 960, face = c.face || (i === 0 ? 'right' : 'left');
    return { c: { ...c, x: x0, x0: (c.x ?? .5) * 1920, face: n >= 2 ? (i === 0 ? 'right' : 'left') : (left ? 'right' : 'left') }, i };
  });
  Q.xOf = id => pos.get(id) ?? (prs.find(q => q.c.id === id) ? personAt(Q, prs.find(q => q.c.id === id).c, 0, t).x : null);
  prs.forEach(({ c, i }) => {
    const s = personAt(Q, c, i, t), role = c.role, kit = kitchen || c.apron;
    A(net(ids[i], kitchen || c.apron), { x: s.x, y: GROUND, sc: solo ? SCALE.solo : SCALE.pair, pose: s.pose, legs: s.legs, apron: !!(c.apron || kitchen), glove: !!(c.gloves || (kitchen && role !== 'supervisor' && role !== 'office')), bump: s.bump, in: B + .25 + .15 * i, out, od: .3, fy: 300, ph: i * 1.3, still: s.walking });
  });
  words(Q, { prs, ids, hb, wb, pos, solo });
}

// label events, prop texts, tick / highlight markers
function words(Q, { prs, hb, wb, pos, solo }) {
  const { p, t, B, out } = Q; let ci = 0;
  const head = id => { const q = prs.find(q => q.c.id === id); if (!q) return null; const s = personAt(Q, q.c, q.i, t); return { x: s.x, y: GROUND - 817 * (solo ? SCALE.solo : SCALE.pair) - 40 }; };
  const topOf = id => { const x = pos.get(id); if (x == null) return null; const pr = (p.props || []).find(q => q.id === id), d = GP[pr.kind]; const sc = d.sc; return { x, y: (d.center ? d.cy - d.h * sc / 2 : d.y - d.h * sc) - 44 }; };
  const hero = hb ? { x: hb.x, y: hb.top - 46 } : { x: 960, y: 250 };
  // static texts from the plan: sign / hang / board / box text
  (p.props || []).filter(pr => pr.text && ['sign', 'hang', 'board', 'box', 'icon', 'zone'].includes(pr.kind)).slice(0, 2).forEach((pr, i, a) => {
    const x = a.length === 2 ? (i ? 1330 : 590) : (hb ? hb.x : 960), y = pr.kind === 'sign' || pr.kind === 'hang' ? (solo ? Math.max(215, (hb ? hb.top : 330) - 60) : 230) : (hb ? hb.top - 46 : 260);
    wordAt(Q, pr.text, x, y, { ci: ci++, in: B + .9 + .3 * i, col: pr.color === 'red' ? [RED, '#fff'] : pr.color === 'yellow' ? [BCC.hivis, INK] : undefined });
  });
  for (const e of Q.ev) {
    if (e.do === 'label' && e.text) {
      const at = (e.target && (topOf(e.target) || head(e.target))) || hero;
      wordAt(Q, e.text, at.x, Math.max(at.y, 215), { ci: ci++, in: e.T, out: e.dur >= 30 ? out : Math.min(out, e.T + Math.max(1.2, e.dur)), size: e.size });
    }
    if (e.do === 'tick') { const a = head(e.target) ; const b = pos.get(e.target); const tp = topOf(e.target); if (a) tickAt(Q, a.x, a.y - 30, e.T); else if (tp) tickAt(Q, tp.x + 120, tp.y + 20, e.T, .5); }
    if (e.do === 'highlight' || e.do === 'pulse') { const tp = topOf(e.target) || head(e.target); if (tp && e.do === 'highlight') sparkleAt(Q, tp.x + 150, tp.y + 20, e.T, .36); }
  }
}

// machine = s09/s10: one big appliance on the floor line, state on the display, optional clock + word sticker, door
function machine(Q) {
  const { p, t, B, out } = Q, pr = { id: 'machine', kind: 'machine', machine: p.machine, state: p.state || 'on' }; Q.isMachine = true;
  const clock = !!p.clock, mx = clock ? 1180 : 960, sc = clock ? .86 : 1.0;
  P({ x: mx, y: 872, in: B + .08, fy: 200, sc: sc * breathe(0, .012), wob: 0, out, od: .3 }, () => { GP.machine.draw(Q, pr, O.T_()); });
  const st = stateOf(Q, pr, t); if (st === 'running') steam(Q, t, mx - 40 * sc, 872 - 540 * sc);
  if (p.door) P({ x: 1700, y: 880, in: B + .4, fy: 100, sc: .8, wob: 0, out, od: .3 }, () => spr(O.door(p.door === 'open')));
  if (clock) {
    const [a, b] = String(p.clock).split('>').map(x => { const m = /(\d{1,2})[:.](\d{2})/.exec(x); return m ? +m[1] * 60 + +m[2] : null; }), a0 = a ?? 600, span = b == null ? 0 : (b - a0 + 1440) % 1440, k = eio(ramp(t, B, Q.sc.t1));
    P({ x: 500, y: 520, in: B + .3, fy: 100, out, od: .3, rot: -.03, wob: 0, sc: 1.0 }, () => {
      O.discs(190, '#fff', 16); const c = g(); c.strokeStyle = INK; c.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; c.lineWidth = i % 3 ? 5 : 9; c.beginPath(); c.moveTo(Math.cos(an) * 148, Math.sin(an) * 148); c.lineTo(Math.cos(an) * 166, Math.sin(an) * 166); c.stroke(); }
      const mins = a0 + span * k, hh = (mins / 60) % 12, mm = mins % 60;
      c.lineWidth = 12; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(hh / 12 * 6.2832) * 90, -Math.cos(hh / 12 * 6.2832) * 90); c.stroke();
      c.lineWidth = 8; c.strokeStyle = RED; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(mm / 60 * 6.2832) * 140, -Math.cos(mm / 60 * 6.2832) * 140); c.stroke(); circ(c, 0, 0, 14, INK);
    });
    if (p.timer) wordAt(Q, String(p.timer), 500, 790, { ci: 1, in: B + .6, size: 96, col: [BCC.hivis, INK] });
  }
  let ci = 0;
  for (const e of Q.ev) {
    if (e.do === 'label' && e.text) wordAt(Q, e.text, mx, Math.max(215, 872 - 560 * sc - 40), { ci: ci++, in: e.T, out: e.dur >= 30 ? out : Math.min(out, e.T + Math.max(1.5, e.dur)) });
    if (e.do === 'tick') tickAt(Q, mx + 190 * sc, 872 - 560 * sc + 60, e.T, .6);
    if (e.do === 'highlight') sparkleAt(Q, mx + 210 * sc, 872 - 500 * sc, e.T, .5);
  }
}

// lineup = beat3: backdrop prop, the people in a row (leader on the right with the clipboard like the original), ticks above heads. Cap: leader + 3.
function lineup(Q) {
  const { p, t, B, out } = Q, lead = p.leader, ppl = (p.people || [{}, {}, {}, {}]).slice(0, lead ? 3 : 4);
  const n = ppl.length, kind = { kitchen: 'dw', 'changing-room': 'shelf' }[p.place] || 'bldg', px = lead ? 1090 : 1500;
  if (kind === 'bldg') P({ x: px, y: 830, in: B + .1, fy: 200, sc: .8, wob: 0, out, od: .3 }, () => { gshadow(320); spr(O.buildingSt()); });
  else if (kind === 'dw') P({ x: px, y: 872, in: B + .1, fy: 200, sc: .82, wob: 0, out, od: .3 }, () => { gshadow(240); spr(O.dishwasher()); O.dwLive({ disp: Q.lang === 'nb' ? 'PÅ' : 'ON', load: 1 }); });
  else P({ x: px, y: 884, in: B + .1, fy: 200, sc: .95, wob: 0, out, od: .3 }, () => spr(O.shelfUnit()));
  const slots = ppl.map((q, i) => lead ? 235 + 265 * i : 240 + 287 * i);
  const vs = .62, lx = 1500, ids = pickIds(ppl.map((q, i) => ({ ...q, look: q.look || {} }))).map(id => id === 'S' ? 'C' : id);
  const xs = ppl.map((q, i) => slots[i]);
  ppl.forEach((q, i) => {
    const id = q.id || 'p' + (i + 1), evs = Q.ev.filter(e => e.who === id);
    A(net(ids[i], !!(q.apron || p.place === 'kitchen')), { x: xs[i], y: 850, sc: vs, pose: i % 2 ? 'idleL' : 'idle', in: B + .3 + .12 * i, fy: 300, ph: i * 1.4, out, od: .3, bump: evs.filter(e => e.do === 'nod' || e.do === 'talk').map(e => e.T), apron: !!(q.apron || p.place === 'kitchen'), glove: !!(q.gloves || p.place === 'kitchen') });
    for (const e of Q.ev) if (e.do === 'tick' && e.target === id) tickAt(Q, xs[i], 850 - 817 * vs - 56, e.T);
  });
  if (lead) {
    const lid = lead.id || 'lead', talk = Q.ev.filter(e => e.who === lid && e.do === 'talk');
    const ticking = Q.ev.some(e => e.do === 'tick');
    A(net('S', p.place === 'kitchen'), { x: lx, y: 850, sc: SCALE.leader, pose: ticking ? 'checkL' : 'cardsRL', in: B + .2, fy: 300, ph: 2, out, od: .3, bump: talk.map(e => e.T), apron: p.place === 'kitchen' });
  }
  // clipboard with ticks (original beat3), top right
  const cbx = 1740, cby = 560, ticks = Q.ev.filter(e => e.do === 'tick');
  P({ x: cbx, y: cby, in: B + .5, dur: .4, rot: .03, fx: 200, sc: .58, out, wob: .004 }, () => spr(O.clipSt()));
  ticks.slice(0, 4).forEach((e, i) => P({ x: cbx - 60 + 8, y: cby - 80 + i * 52 - 2, in: e.T, dur: .28, sc: .42, spin: 0, wob: 0, out }, () => spr(O.tick())));
  const cnt = Q.ev.filter(e => e.do === 'count').pop();
  if (cnt) wordAt(Q, `${cnt.n} / ${p.total ?? cnt.n}`, 960, 230, { ci: 1, in: cnt.T, size: 110, col: [BCC.hivis, INK] });
  const done = ticks.length >= n && n > 0; if (done) sparkleAt(Q, cbx - 80, cby - 140, Math.max(...ticks.map(e => e.T)) + .1, .4);
  let ci = 0; for (const e of Q.ev) if (e.do === 'label' && e.text) wordAt(Q, e.text, 750, 235, { ci: ci++, in: e.T, out: Math.min(out, e.T + Math.max(1.5, e.dur)) });
}

// ------------------------------------------------------------------ screens: the original's phone (s11 beat A) in rows / checklist / message / form / image variants
function rowOf(it, i) { return typeof it === 'string' ? { text: it } : it; }
const hitT = (e, it, i) => e.target !== undefined && [it.id, i + 1, 'row' + (i + 1), 'r' + (i + 1), 'item' + (i + 1)].includes(e.target);
function wrapText(c, s, maxW) { const out = []; let cur = ''; for (const w of String(s).split(' ')) { const t2 = cur ? cur + ' ' + w : w; if (c.measureText(t2).width > maxW && cur) { out.push(cur); cur = w; } else cur = t2; } if (cur) out.push(cur); return out; }
// screen content in local coordinates (0,0 = top-left of the screen, w x h), clipped by the caller
function screenContent(Q, S, w, h, fs) {
  const c = g(), t = O.T_(), sp = S.screen || { kind: 'checklist' }, kind = sp.kind || 'checklist', items = (sp.items || sp.rows || []).map(rowOf);
  c.fillStyle = '#f6f8f8'; c.fillRect(0, 0, w, h);
  const bar = Math.round(h * .115);
  c.fillStyle = BCC.green; c.fillRect(0, 0, w, bar);
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle';
  const title = sp.title || '', sub = sp.subtitle || '';
  if (title) { let s = fs * 1.05; c.font = `800 ${s}px Cap`; while (c.measureText(title).width > w - 56 && s > 16) { s -= 2; c.font = `800 ${s}px Cap`; } c.fillText(title, 26, sub ? bar * .38 : bar / 2); }
  else { c.fillStyle = '#fff'; rr(c, 26, bar / 2 - 8, w * .4, 16, 8); c.fill(); }
  if (sub) { c.globalAlpha = .75; c.font = `700 ${fs * .72}px Cap`; c.fillText(sub, 26, bar * .72); c.globalAlpha = 1; }
  const btn = sp.button ? Math.round(h * .115) : 0, top = bar + 14, avail = h - top - btn - (btn ? 30 : 14);
  if (kind === 'message') {
    const msgs = sp.messages || []; let y = top; c.font = `700 ${fs}px Cap`;
    const ghost = (me, i) => { const bw = w * (.5 + .1 * (i % 2)); c.fillStyle = me ? '#cfe9dc' : '#e3e9e9'; rr(c, me ? w - 24 - bw : 24, y, bw, fs * 2.1, fs); c.fill(); y += fs * 2.1 + 18; };
    msgs.forEach((m, i) => {
      const me = m.from === 'me', maxW = w * .72 - 40; c.font = `700 ${fs}px Cap`; const lines = wrapText(c, m.text || '', maxW).slice(0, 4), bw = Math.min(maxW + 40, Math.max(...lines.map(l => c.measureText(l).width)) + 40), bh = lines.length * fs * 1.25 + (m.name && !me ? fs * .9 : 0) + 26;
      const T = (Q.ev.find(e => e.do === 'reveal' && hitT(e, m, i)) || {}).T, k = T == null ? 1 : eo3(ramp(t, T, T + .3)); if (k <= 0) return;
      c.save(); c.globalAlpha = k; c.fillStyle = me ? BCC.green : '#fff'; c.strokeStyle = '#d2dcdc'; c.lineWidth = 3; rr(c, me ? w - 24 - bw : 24, y, bw, bh, 26); c.fill(); if (!me) c.stroke();
      let ty = y + 18; if (m.name && !me) { c.fillStyle = BCC.green; c.font = `800 ${fs * .72}px Cap`; c.fillText(m.name, (me ? w - 24 - bw : 24) + 20, ty + 6); ty += fs * .9; }
      c.fillStyle = me ? '#fff' : INK; c.font = `700 ${fs}px Cap`; lines.forEach((l, j) => c.fillText(l, (me ? w - 24 - bw : 24) + 20, ty + fs * .62 + j * fs * 1.25)); c.restore(); y += bh + 16;
    });
    for (let i = 0; y < top + avail - fs * 2 && i < 4; i++) ghost(i % 2 === 1, i);
    return { rows: [] };
  }
  const fields = kind === 'form' ? (sp.fields || []) : [], list = kind === 'form' ? fields.map(f => ({ id: f.id, text: f.label, sub: f.value })) : items;
  if (kind === 'image') { c.fillStyle = '#e4eee8'; c.fillRect(24, top, w - 48, avail); const im = S.env?.images?.[sp.image]; if (im) c.drawImage(im, 24, top, w - 48, avail); return { rows: [] }; }
  const minRows = h > 560 ? 4 : 3, nRows = Math.max(list.length, minRows), rowH = Math.min(fs * 3.4, avail / nRows), rows = [];
  for (let i = 0; i < nRows; i++) {
    const y = top + i * rowH, it = list[i], bh = rowH - 12;
    if (!it) { c.fillStyle = '#fff'; c.globalAlpha = .6; rr(c, 24, y, w - 48, bh, 18); c.fill(); c.globalAlpha = 1; c.fillStyle = '#e3eaea'; rr(c, 24 + bh + 10, y + bh * .3, (w - 48 - bh) * .5, bh * .14, 8); c.fill(); rr(c, 24 + bh + 10, y + bh * .56, (w - 48 - bh) * .32, bh * .12, 6); c.fill(); continue; }
    const tk = (() => { const e = Q.ev.find(e => e.do === 'tick' && hitT(e, it, i)); return e ? eo3(ramp(t, e.T, e.T + .3)) : 0; })();
    const tap = Q.ev.find(e => (e.do === 'tap') && hitT(e, it, i)), hl = Q.ev.find(e => e.do === 'highlight' && hitT(e, it, i)), hv = hl ? Math.min(ramp(t, hl.T, hl.T + .2), 1 - ramp(t, hl.T + hl.dur - .2, hl.T + hl.dur)) : 0;
    const rv = Q.ev.find(e => e.do === 'reveal' && hitT(e, it, i)), rk = rv ? eo3(ramp(t, rv.T, rv.T + .3)) : 1; if (rk <= 0) continue;
    const tapped = tap && t > tap.T + .15;
    c.save(); c.globalAlpha = rk; c.fillStyle = tk > 0 || tapped ? '#e3f4ec' : hv > .1 ? '#fff6c2' : '#fff'; c.strokeStyle = '#d2dcdc'; c.lineWidth = 3; rr(c, 24, y, w - 48, bh, 18); c.fill(); c.stroke();
    const bs = bh * .62; c.fillStyle = tk > 0 ? BCC.green : '#eef2f2'; c.strokeStyle = tk > 0 ? BCC.green : '#b6c4c4'; c.lineWidth = 5; rr(c, 24 + 20, y + (bh - bs) / 2, bs, bs, 12); c.fill(); c.stroke();
    if (tk > 0) { c.save(); c.translate(24 + 20 + bs / 2, y + bh / 2 + 1); c.scale(tk, tk); c.strokeStyle = '#fff'; c.lineWidth = bs * .15; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-bs * .24, bs * .03); c.lineTo(-bs * .05, bs * .22); c.lineTo(bs * .28, bs * -.2); c.stroke(); c.restore(); }
    c.fillStyle = INK; let s = fs; c.font = `700 ${s}px Cap`; const tx = 24 + 20 + bs + 22, mw = w - tx - 34; while (c.measureText(it.text || '').width > mw && s > 14) { s -= 2; c.font = `700 ${s}px Cap`; }
    if (kind === 'form') { c.fillStyle = '#7a8a88'; c.font = `700 ${fs * .7}px Cap`; c.fillText(it.text || '', tx, y + bh * .3); c.fillStyle = INK; c.font = `800 ${fs}px Cap`; c.fillText(it.sub || '', tx, y + bh * .66); }
    else c.fillText(it.text || '', tx, y + bh / 2 + 2);
    c.restore(); rows.push({ y: y + bh / 2, i });
  }
  if (sp.button) { const e = Q.ev.find(e => e.do === 'press' && (e.target === 'button' || e.target === undefined)), pr = e ? ramp(t, e.T, e.T + .1) : 0, by = h - btn - 16;
    c.fillStyle = pr > 0 ? GREEN2 : BCC.green; rr(c, 24, by, w - 48, btn, 22); c.fill(); c.fillStyle = '#fff'; c.font = `800 ${fs * 1.02}px Cap`; c.textAlign = 'center'; c.fillText(sp.button, w / 2, by + btn / 2 + 2); c.textAlign = 'left';
    if (e && t > e.T && t < e.T + .8) { const k = ramp(t, e.T, e.T + .8); c.strokeStyle = `rgba(232,240,58,${1 - k})`; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, by + btn / 2, 30 + k * 120, 0, 7); c.stroke(); } }
  // tap ring on a row
  for (const e of Q.ev) if (e.do === 'tap' && t > e.T && t < e.T + .7) {
    const i = list.findIndex((it, i) => hitT(e, it, i)); if (i < 0) continue; const k = ramp(t, e.T, e.T + .7), y = top + i * rowH + (rowH - 12) / 2;
    c.strokeStyle = `rgba(232,240,58,${1 - k})`; c.lineWidth = 10; c.beginPath(); c.arc(w * .75, y, 24 + k * 90, 0, 7); c.stroke();
  }
  return { rows };
}
function deviceScreen(Q) {
  const { p, t, B, out } = Q, dev = p.device || 'phone', S = { screen: p.screen, env: Q.env };
  if (dev === 'phone') {
    const sc = Math.min(p.scale ?? 1, 1) * .95, cx = p.x != null ? p.x * 1920 : 780;
    P({ x: cx, y: 545, in: B + .1, fy: 120, rot: -.02, sc, wob: 0, out, od: .3 }, () => {
      card(460, 740, 54, '#16202b', 16); const c = g(); c.save(); rr(c, -214, -346, 428, 692, 38); c.clip(); c.translate(-214, -346); screenContent(Q, S, 428, 692, 31); c.restore();
    });
    // the supervisor of the original (s11) stands right of the phone, with the phone-in-hand pose
    P({ x: 1460, y: 170, in: 99999, out }, () => { });
    A('S', { x: 1420, y: GROUND, sc: SCALE.dev, pose: Q.ev.some(e => e.do === 'tap' || e.do === 'press') ? 'pointL' : 'phoneUp', apron: false, in: B + .3, fy: 300, ph: 0, out, od: .3, bump: Q.ev.filter(e => e.do === 'tap' || e.do === 'press').map(e => e.T) });
  } else {
    const lap = dev === 'laptop', W_ = lap ? 1000 : 920, H_ = lap ? 600 : 680, sc = (p.scale ?? 1) * (lap ? .98 : .98), cx = p.x != null ? p.x * 1920 : 960;
    P({ x: cx, y: 520, in: B + .1, fy: 120, rot: -.015, sc, wob: 0, out, od: .3 }, () => {
      card(W_, H_, 40, '#16202b', 16); const c = g(); c.save(); rr(c, -W_ / 2 + 22, -H_ / 2 + 22, W_ - 44, H_ - 44, 22); c.clip(); c.translate(-W_ / 2 + 22, -H_ / 2 + 22); screenContent(Q, S, W_ - 44, H_ - 44, 30); c.restore();
      if (lap) { c.fillStyle = '#c3ccd0'; rr(c, -W_ / 2 - 60, H_ / 2 + 4, W_ + 120, 30, [0, 0, 18, 18]); c.fill(); }
    });
  }
  if (dev === 'phone' && p.screen?.kind === 'message') [[-92, -92, 'A'], [92, -92, 'B'], [-92, 92, 'C'], [92, 92, 'D']].forEach(([dx, dy, id], i) => P({ x: 1700 + dx * .66, y: 330 + dy * .66, in: B + .5 + i * .12, dur: .3, sc: .66, out, od: .3, oy: -500, ox: 0, orot: 0, rot: (i - 1.5) * .04 }, () => spr(O.head(id))));
  let ci = 0;
  for (const e of Q.ev) if (e.do === 'label' && e.text) wordAt(Q, e.text, dev === 'phone' ? 1420 : 960, dev === 'phone' ? 235 : 190, { ci: ci++, in: e.T, out: e.dur >= 30 ? out : Math.min(out, e.T + Math.max(1.5, e.dur)) });
  const ticks = Q.ev.filter(e => e.do === 'tick');
  if (ticks.length && dev === 'phone') { const dn = Math.max(...ticks.map(e => e.T)); if (t > dn) sparkleAt(Q, 1060, 230, dn + .3, .4); }
}

// checklist = big rows in the language of the original's phone rows / clipboard (each row its own sticker, ticks pop in)
function rowStickers(Q, rows, o = {}) {
  const { B, out, t } = Q, n = rows.length, cols = n > 5 ? 2 : 1, per = Math.ceil(n / cols), rowH = Math.min(o.rowH ?? 128, 640 / per), cw = cols === 1 ? 1100 : 860, y0 = o.top ?? 330;
  rows.forEach((r, i) => {
    const col = Math.floor(i / per), row = i % per, x = cols === 1 ? 960 : 960 + (col ? 450 : -450), y = y0 + row * (rowH + 8) + rowH / 2, inT = r.inT ?? B + .3 + i * .15;
    P({ x, y, in: inT, dur: .3, fy: 60, rot: (i % 2 ? .006 : -.006), wob: 0, spin: 0, out, od: .3 }, () => {
      const c = g(); card(cw, rowH, 26, '#f6f8f8', 12); const bs = rowH * .56, bx = -cw / 2 + 26 + bs / 2, tk = r.tk ?? 0, hv = r.hv ?? 0;
      if (hv > .1) { c.fillStyle = '#fff6c2'; rr(c, -cw / 2, -rowH / 2, cw, rowH, 26); c.fill(); }
      if (o.steps) { circ(c, bx, 0, bs / 2 + 2, BCC.green); c.fillStyle = '#fff'; c.font = `800 ${bs * .7}px Cap`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), bx, 3); }
      else {
        c.fillStyle = tk > 0 ? BCC.green : '#eef2f2'; c.strokeStyle = tk > 0 ? BCC.green : '#b6c4c4'; c.lineWidth = 6; rr(c, bx - bs / 2, -bs / 2, bs, bs, 14); c.fill(); c.stroke();
        if (tk > 0 || o.ticked) { const k = o.ticked ? 1 : tk; c.save(); c.translate(bx, 2); c.scale(k, k); c.strokeStyle = '#fff'; c.lineWidth = bs * .16; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-bs * .24, bs * .03); c.lineTo(-bs * .05, bs * .22); c.lineTo(bs * .28, bs * -.2); c.stroke(); c.restore(); if (o.ticked) { c.fillStyle = BCC.green; rr(c, bx - bs / 2, -bs / 2, bs, bs, 14); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = bs * .16; c.beginPath(); c.moveTo(bx - bs * .24, bs * .03); c.lineTo(bx - bs * .05, bs * .22); c.lineTo(bx + bs * .28, bs * -.2); c.stroke(); } }
      }
      c.fillStyle = INK; let s = Math.min(60, rowH * .42); c.font = `700 ${s}px Cap`; c.textAlign = 'left'; c.textBaseline = 'middle'; const tx = bx + bs / 2 + 28, mw = cw / 2 - tx - 30; while (c.measureText(r.text).width > mw && s > 20) { s -= 2; c.font = `700 ${s}px Cap`; }
      c.fillText(r.text, tx, 3);
    });
  });
}
const tickOf = (Q, it, i) => { const e = Q.ev.find(e => e.do === 'tick' && hitT(e, it, i)); return e ? eo3(ramp(Q.t, e.T, e.T + .3)) : 0; };
const hiOf = (Q, it, i) => { const e = Q.ev.find(e => e.do === 'highlight' && hitT(e, it, i)); return e ? Math.min(ramp(Q.t, e.T, e.T + .15), 1 - ramp(Q.t, e.T + e.dur - .15, e.T + e.dur)) : 0; };
function checklist(Q) {
  const { p, B, out, t } = Q, items = (p.items || []).map(rowOf), rows = items.map((it, i) => {
    const rv = Q.ev.find(e => e.do === 'reveal' && hitT(e, it, i));
    return { text: it.text, tk: tickOf(Q, it, i), hv: hiOf(Q, it, i), inT: rv ? rv.T : undefined };
  });
  const n = rows.length, rowH = Math.min(n <= 4 ? 150 : 128, 640 / (n > 5 ? Math.ceil(n / 2) : n)), h = (n > 5 ? Math.ceil(n / 2) : n) * (rowH + 8);
  const top = Math.max(300, 560 - h / 2 + 60);
  if (p.title) wordAt(Q, p.title, 960, top - 78, { ci: 0, in: B + .1, size: 76 });
  rowStickers(Q, rows, { top, rowH });
  const allDone = rows.length && rows.every(r => r.tk > .99); if (allDone) sparkleAt(Q, 1560, top - 40, Q.t, .5);
}
function stepsOrSummary(Q, steps) {
  const { p, B } = Q, items = (steps ? p.steps : p.points || []).map(rowOf);
  const rows = items.map((it, i) => { const rv = Q.ev.find(e => (e.do === 'reveal' || e.do === 'highlight') && hitT(e, it, i)); return { text: it.text, inT: rv ? rv.T : undefined, hv: hiOf(Q, it, i) }; });
  const n = rows.length, rowH = Math.min(128, 640 / (n > 5 ? Math.ceil(n / 2) : n)), h = (n > 5 ? Math.ceil(n / 2) : n) * (rowH + 8), top = Math.max(300, 560 - h / 2 + 60);
  if (p.title) wordAt(Q, p.title, 960, top - 78, { ci: steps ? 0 : 3, in: B + .1, size: 76 });
  rowStickers(Q, rows, { top, rowH, steps, ticked: !steps });
}

// sign-label / warning: the original's word stickers and icon stickers
const SCOL = { green: [GREEN2, '#fff'], red: [RED, '#fff'], yellow: [BCC.hivis, INK], blue: [NAVY, '#fff'], orange: ['#e8a21f', INK] };
const colOf = (c, d) => SCOL[c] || (/^#/.test(c || '') ? [c, '#fff'] : SCOL[d]);
function signLabel(Q) {
  const { p, t, B, out } = Q, col = colOf(p.color, 'green'); let pulse = 0, shake = 0;
  for (const e of Q.ev) { if (e.do === 'pulse') pulse += Math.max(0, Math.sin(ramp(t, e.T, e.T + e.dur) * Math.PI)); if (e.do === 'shake') shake += Math.sin((t - e.T) * 40) * .04 * (t > e.T && t < e.T + e.dur ? 1 : 0); }
  const text = p.text || '', size = wordSz(text, p.size ? Math.min(p.size * 1.6, 200) : text.length <= 8 ? 200 : text.length <= 14 ? 150 : 110, 1560), hasIcon = !!p.icon;
  P({ x: 960, y: hasIcon ? 600 : 520, in: B + .15, dur: .35, fy: -60, sc: 1 + .06 * pulse, rot: (hash(text) - .5) * .04 + shake, wob: .004, out, od: .3, oy: -400, ox: 0, orot: 0 }, () => word(text, { size, fg: col[1], bg: col[0], px: 56, py: Math.round(size * .24), r: Math.round(size * .36), b: 18 }));
  if (hasIcon) P({ x: 960, y: 320, in: B + .45, dur: .35, fy: -80, sc: .9, wob: 0, spin: .3, out, od: .3, oy: -400, ox: 0, orot: 0 }, () => iconSprite(p.icon));
  if (p.sub) { const e = Q.ev.find(e => e.do === 'sub' || e.do === 'reveal'); wordAt(Q, p.sub, 960, hasIcon ? 790 : 730, { ci: 1, in: e ? e.T : B + 1.0, size: 62, col: [BCC.hivis, INK] }); }
  for (const e of Q.ev) if (e.do === 'tick') tickAt(Q, 1660, hasIcon ? 600 : 520, e.T, .9);
}
function warning(Q) {
  const { p, t, B, out } = Q, sev = { danger: [RED, '#fff'], caution: [BCC.hivis, INK], info: [NAVY, '#fff'], ok: [GREEN2, '#fff'] }[p.severity || 'danger'];
  let pulse = 0, shake = 0; for (const e of Q.ev) { if (e.do === 'pulse') pulse += Math.max(0, Math.sin(ramp(t, e.T, e.T + e.dur) * Math.PI)); if (e.do === 'shake') shake += Math.sin((t - e.T) * 40) * .05 * (t > e.T && t < e.T + e.dur ? 1 : 0); }
  // the original's safety beat: supervisor in the 'stop' pose on the left, the big icon sticker beside him, title + text as stickers
  A('S', { x: 430, y: GROUND, sc: .8, pose: (p.severity || 'danger') === 'danger' ? 'stop' : 'chin', in: B + .25, fy: 300, out, od: .3, ph: 0, bump: Q.ev.filter(e => e.do === 'pulse' || e.do === 'shake').map(e => e.T) });
  P({ x: 1320, y: 520, in: B + .1, dur: .4, fy: 60, sc: 1.0 + .06 * pulse, rot: shake, wob: .006, out, od: .3, ox: 1500 }, () => iconSprite(p.icon || 'warning'));
  const title = p.title || '', ts = wordSz(title, 80, 900);
  P({ x: 1320, y: 235, in: B + .5, dur: .35, fy: -40, rot: -.03, wob: .004, out, od: .3, oy: -500, ox: 0, orot: 0 }, () => word(title, { size: ts, fg: sev[1], bg: sev[0], px: 44, py: Math.round(ts * .24), r: Math.round(ts * .36), b: 16 }));
  if (p.text) {
    const rv = Q.ev.find(e => e.do === 'reveal'), T = rv ? rv.T : B + .9, c0 = g();
    const lines = (() => { c0.save(); c0.font = '700 42px Cap'; const l = wrapText(c0, p.text, 760).slice(0, 3); c0.restore(); return l; })(), bh = lines.length * 56 + 48;
    P({ x: 1320, y: 810 - bh / 2 + 30, in: T, dur: .35, fy: 80, rot: .015, wob: 0, out, od: .3, oy: 500, ox: 0, orot: 0 }, () => { card(840, bh, 30, '#fff', 14); const c = g(); c.fillStyle = INK; c.font = '700 42px Cap'; c.textAlign = 'left'; c.textBaseline = 'middle'; lines.forEach((l, i) => c.fillText(l, -390, -bh / 2 + 24 + 28 + i * 56)); });
  }
}
function titleCard(Q) {
  const { p, B, out } = Q, e = Q.ev.find(e => e.do === 'reveal' || e.do === 'sub');
  if (p.kicker) wordAt(Q, p.kicker, 960, 335, { in: B + .15, size: 40, col: [CREAM, BCC.green] });
  const title = p.title || '', ts = wordSz(title, 190, 1500);
  P({ x: 960, y: 520, rot: .015, in: B + .3, out, oy: 0, ox: 0, dur: .4, orot: 0, sc: 1, fx: -200 }, () => word(title, { size: ts, fg: BCC.green, bg: '#fff', px: 70, py: Math.round(ts * .18), r: Math.round(ts * .27), b: 18 }));
  P({ x: 960, y: 520 + ts * .8, in: B + .6, out, dur: .3, ox: 0, oy: 500, orot: 0 }, () => card(300, 26, 13, '#fff', 8));
  if (p.sub) wordAt(Q, p.sub, 960, 520 + ts * .8 + 110, { ci: 1, in: e ? e.T : B + 1.0, size: 54, col: [BCC.hivis, INK] });
}
function pictureInsert(Q) {
  const { p, t, B, out } = Q, im = Q.env?.images?.[p.image], fw = 1040, ar = im ? im.height / im.width : (p.ratio || .62), fh = Math.min(fw * ar, 620), iw = fh / ar > fw ? fw : fh / ar, cx = (p.x ?? .5) * 1920, cy = 520;
  P({ x: cx, y: cy, in: B + .1, fy: 120, rot: -.02, out, od: .3, wob: 0 }, () => {
    const c = g(); card(iw, fh, 22, '#fff', 16); c.save(); rr(c, -iw / 2, -fh / 2, iw, fh, 22); c.clip();
    let z = 1, zx = .5, zy = .5; for (const e of Q.ev) if (e.do === 'zoom') { const k = eio(ramp(t, e.T, e.T + 1.1)); z = lerp(z, e.zoom ?? 1.5, k); zx = lerp(zx, e.x ?? .5, k); zy = lerp(zy, e.y ?? .5, k); }
    c.translate(iw * (zx - .5) * 0 , 0); c.translate(0, 0); c.save(); c.translate(-iw / 2 + iw * zx, -fh / 2 + fh * zy); c.scale(z, z); c.translate(-iw * zx, -fh * zy);
    if (im) c.drawImage(im, 0, 0, iw, fh); else { c.fillStyle = '#e4eee8'; c.fillRect(0, 0, iw, fh); c.fillStyle = '#cbd8d0'; c.fillRect(0, fh * .75, iw, fh * .25); }
    for (const e of Q.ev) if (e.do === 'highlight' && e.box) { const k = Math.min(ramp(t, e.T, e.T + .25), 1 - ramp(t, e.T + e.dur - .25, e.T + e.dur)); if (k > 0) { c.globalAlpha = k; c.strokeStyle = BCC.hivis; c.lineWidth = 12 / z; c.setLineDash([28, 16]); const [bx, by, bw, bh] = e.box; c.beginPath(); c.roundRect(bx * iw, by * fh, bw * iw, bh * fh, 16); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; } }
    c.restore(); c.restore();
  });
  (p.callouts || []).forEach((cl_, i) => {
    const ev = Q.ev.find(e => (e.do === 'callout' || e.do === 'reveal') && (e.target === cl_.id || e.target === i + 1)); if (!ev) return;
    const side = cl_.side || (cl_.x > .5 ? 'right' : 'left'), px = cx - iw / 2 + cl_.x * iw, py = cy - fh / 2 + cl_.y * fh;
    P({ x: px, y: py, in: ev.T, dur: .25, sc: .5, spin: 0, wob: 0, out, od: .3 }, () => { circ(g(), 0, 0, 22, '#fff'); circ(g(), 0, 0, 13, BCC.hivis); });
    const size = wordSz(cl_.text, 54, 700), w = wordW(cl_.text, size);
    wordAt(Q, cl_.text, side === 'right' ? Math.min(1920 - w / 2 - 40, cx + iw / 2 + 40 - w * .2) : Math.max(w / 2 + 40, cx - iw / 2 - 40 + w * .2), cl_.y > .5 ? Math.min(py + 70, 880) : Math.max(py - 70, 215), { ci: i, in: ev.T + .05, size });
  });
  if (p.caption) wordAt(Q, p.caption, 960, 215, { ci: 3, in: B + .6, size: 50 });
}

export const SCENES = { 'step-person': stepPerson, lineup, machine, checklist, 'device-screen': deviceScreen, 'picture-insert': pictureInsert, 'sign-label': signLabel, warning, 'steps-overview': q => stepsOrSummary(q, true), summary: q => stepsOrSummary(q, false), 'title-card': titleCard };

// chapter card = the original's chapter(): kicker word, big title word, underline, plate + cutlery stickers sliding in; slides off before the first backdrop peels in
export function chapter(Q, ch) {
  const o = Q.end - .35, B = { out: o };
  if (ch.kicker) P({ x: 960, y: 335, rot: -.02, in: .15, out: o, oy: -500, ox: 0, orot: .05 }, () => word(ch.kicker, { size: wordSz(ch.kicker, 40, 1500), fg: BCC.green, bg: CREAM, px: 40, py: 20, r: 36 }));
  let lines = [ch.title || ''], size = 200; const cc = g();
  if (wordW(lines[0], size) > 1500) { const words = lines[0].split(' ');
    if (words.length > 1) { let best = 1, bd = 1e9; for (let i = 1; i < words.length; i++) { const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < bd) { bd = d; best = i; } } lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')]; } }
  size = Math.min(lines.length > 1 ? 150 : 200, Math.min(...lines.map(l => wordSz(l, lines.length > 1 ? 150 : 200, 1500))));
  lines.forEach((l, i) => { const y = lines.length > 1 ? 500 + (i - .5) * size * 1.5 + 40 : 520; P({ x: 960, y, rot: (i ? -.012 : .015), in: .3 + .12 * i, out: o + .04, ox: 0, oy: 0, dur: .4, orot: 0, sc: 1.0, fx: -200 }, () => word(l, { size, fg: BCC.green, bg: '#fff', px: 70, py: Math.round(size * .18), r: Math.round(size * .27), b: 18 })); });
  const yl = lines.length > 1 ? 500 + size * 1.5 * .5 + size * .85 + 20 : 735;
  P({ x: 960, y: Math.min(yl, 800), in: .6, out: o + .08, dur: .3, ox: 0, oy: 500, orot: 0 }, () => { card(300, 26, 13, '#fff', 8); });
  P({ x: 1620, y: 830, rot: .22, in: .7, out: o + .1, ox: 900, oy: 300, orot: .5, sc: 1.1 }, () => spr(O.plateSt()));
  P({ x: 300, y: 790, rot: -.2, in: .8, out: o + .12, ox: -800, oy: 300, orot: -.5, sc: .72 }, () => spr(O.cutlerySt()));
}
