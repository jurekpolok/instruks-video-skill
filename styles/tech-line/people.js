// Tech-line figures for the THEME_HOOKS.drawPerson hook (see library/people.js poseState): ink outlines, light tinted fills,
// two-dot face with a mouth line, no hairnet or cap, mitten hands attached at the wrist, anatomically plain arms (upper arm from the
// shoulder, forearm bent at the elbow, hand at the chest or ear when holding a phone), profile walking with a small step.
// Draws with the raw canvas prototype fill/stroke so the theme's context patch (auto outline + remap) does not touch the figure.
import { ik2 } from '/library/people.js';

const TECH = { ink: '#1b2a27', lw: 2.6, shadow: '#284a40', shadowA: .18 };
const mix = (c, k, to = 255) => { if (typeof c !== 'string' || c[0] !== '#' || c.length !== 7) return c; const n = parseInt(c.slice(1), 16), f = v => Math.round(v + (to - v) * k).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };

export function drawPerson(ctx, st) { return figure(ctx, st, TECH); }

// pal = { ink, lw, shadow, shadowA, colors(L) -> {shirt, shirtFar, skin, skinFar, hair, trousers, trFar, shoe, yel, mitt, white, mouth} }  (blueprint reuses this with an outline-only palette)
export function figure(ctx, st, pal) {
  const INK = pal.ink, LW = pal.lw;
  const P = Object.getPrototypeOf(ctx), rawFill = () => P.fill.call(ctx), rawStroke = () => P.stroke.call(ctx);
  const L = st.look, d = st.dir, f = st.face, prof = st.turn >= 0.6;
  const C = pal.colors ? pal.colors(L) : null;
  const shirt = C ? C.shirt : mix(L.shirt || '#2b4c9b', .72), shirtFar = C ? C.shirtFar : mix(L.shirt || '#2b4c9b', .6), skin = C ? C.skin : mix(L.skin || '#f0c6a2', .12), skinFar = C ? C.skinFar : (L.skin || '#f0c6a2');
  const hair = C ? C.hair : mix(L.hair || '#3a2a20', .3), trousers = C ? C.trousers : '#aeb8b5', trFar = C ? C.trFar : '#98a3a0', shoe = C ? C.shoe : '#44524f', yel = C ? C.yel : '#e9ee5a', mitt = C ? C.mitt : (L.gloves ? '#9bd5b5' : skin);
  const white = C ? C.white : '#fffdf6', mouthC = C ? C.mouth : '#8a3a34', band = C ? C.band : '#fffdf2';
  const X = prof ? (x => x * d) : (x => x);
  // ---- primitives ----
  const poly = (pts, fill, o = {}) => {
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); if (!o.open) ctx.closePath();
    if (fill && !o.open) { ctx.fillStyle = fill; rawFill(); }
    if (!o.nostroke) { ctx.strokeStyle = o.col || INK; ctx.lineWidth = o.lw || LW; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; rawStroke(); }
  };
  const arc = (cx, cy, rx, ry, a0 = 0, a1 = Math.PI * 2, n = 28, rot = 0) => { const o = [], cr = Math.cos(rot), sr = Math.sin(rot); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, x = Math.cos(a) * rx, y = Math.sin(a) * ry; o.push([cx + x * cr - y * sr, cy + x * sr + y * cr]); } return o; };
  const capsule = (a, b, w) => { const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), r = w / 2, o = []; for (let i = 0; i <= 8; i++) { const t = ang - Math.PI / 2 + Math.PI * i / 8; o.push([b[0] + r * Math.cos(t), b[1] + r * Math.sin(t)]); } for (let i = 0; i <= 8; i++) { const t = ang + Math.PI / 2 + Math.PI * i / 8; o.push([a[0] + r * Math.cos(t), a[1] + r * Math.sin(t)]); } return o; };
  const dot = (x, y, r, col = INK) => { poly(arc(x, y, r, r, 0, 6.3, 10), col, { nostroke: true }); };
  const rrect = (x, y, w, h, r) => { const o = [], c = (cx, cy, a0) => { for (let i = 0; i <= 5; i++) { const a = a0 + Math.PI / 2 * i / 5; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } }; c(x + w - r, y + r, -Math.PI / 2); c(x + w - r, y + h - r, 0); c(x + r, y + h - r, Math.PI / 2); c(x + r, y + r, Math.PI); return o; };

  ctx.save();
  if (!st.noShadow) { ctx.save(); if (pal.shadowA) { ctx.globalAlpha = pal.shadowA; poly(arc(prof ? 6 : 0, 3, prof ? 58 : 78, 8), pal.shadow, { nostroke: true }); } ctx.restore(); }

  // ---- legs (profile walking: small step) ----
  const legs = prof ? [...st.legs].sort((a, b) => (b.far ? 1 : 0) - (a.far ? 1 : 0)) : st.legs;
  for (const lg of legs) {
    let hip = [X(lg.hip[0]), lg.hip[1]], kn = [X(lg.knee[0]), lg.knee[1]], ft = [X(lg.foot[0]), lg.foot[1]];
    if (prof && st.amp > 0.02) { // shorter stride and lower lift, knee re-solved so it points forward
      const k = 0.58; ft = [hip[0] + (ft[0] - hip[0]) * k, ft[1] * 0.72];
      const a = ik2(hip[0], hip[1], ft[0], ft[1], 82, 80, 1), b = ik2(hip[0], hip[1], ft[0], ft[1], 82, 80, -1), s = a.ex > b.ex ? a : b; kn = [s.ex, s.ey];
    }
    const col = lg.far ? trFar : trousers, straight = !prof && st.sit < 0.05;
    if (straight) poly(capsule(hip, ft, 40), col); else { poly(capsule(hip, kn, 44), col); poly(capsule(kn, ft, 36), col); }
    if (prof) poly(arc(ft[0] + 12, ft[1] - 7, 32, 13, 0, 6.3, 20), shoe); else poly(arc(ft[0] + lg.sd * 4, ft[1] - 7, 27, 13, 0, 6.3, 20), shoe);
  }
  ctx.translate(0, st.upperDy);

  // ---- arms ----
  const hr = st.hands.r, hl = st.hands.l, cross = !prof && hr[0] < hl[0] - 10 && Math.max(Math.abs(hr[0]), Math.abs(hl[0])) > 110, act = cross ? (Math.abs(hr[0]) > Math.abs(hl[0]) ? 'r' : 'l') : null;
  const armGeom = sd => {
    const key = sd > 0 ? 'r' : 'l', a = st.arms[key]; let tg = [X(a.hx), a.hy], shd = sd;
    if (cross) { if (key === act) shd = Math.sign(tg[0]) || sd; else { shd = -Math.sign(st.hands[act][0]) || sd; tg = [-tg[0], tg[1]]; } }
    const sh = prof ? [X(st.torso.x) + 2, -298] : [shd * 62, -298];
    const s1 = ik2(sh[0], sh[1], tg[0], tg[1], 82, 80, 1), s2 = ik2(sh[0], sh[1], tg[0], tg[1], 82, 80, -1);
    const p = s1.ey > s2.ey + .5 ? s1 : s2.ey > s1.ey + .5 ? s2 : (Math.abs(s1.ex - sh[0]) < Math.abs(s2.ex - sh[0]) ? s1 : s2);
    return { sh, el: [p.ex, p.ey], hd: [p.hx, p.hy], far: a.far };
  };
  const drawArm = (g, far) => {
    const dx = g.hd[0] - g.el[0], dy = g.hd[1] - g.el[1], ln = Math.hypot(dx, dy) || 1, ux = dx / ln, uy = dy / ln, wr = [g.hd[0] - ux * 16, g.hd[1] - uy * 16];
    poly(capsule(g.sh, g.el, 36), far ? shirtFar : shirt);
    poly(capsule(g.el, wr, 28), far ? skinFar : skin);
    poly(arc(g.el[0], g.el[1], 11, 11, 0, 6.3, 12), far ? shirtFar : shirt, { nostroke: true });
    const rot = Math.atan2(uy, ux), tsd = (prof ? d : (g.sh[0] >= 0 ? 1 : -1));
    poly(arc(g.hd[0] - uy * tsd * -9 + ux * 2, g.hd[1] + ux * tsd * -9 + uy * 2, 11, 7, 0, 6.3, 12, rot + tsd * .5), L.gloves ? mitt : (far ? skinFar : skin), { lw: 2 });  // thumb
    poly(arc(g.hd[0], g.hd[1], 21, 15, 0, 6.3, 18, rot), L.gloves ? mitt : (far ? skinFar : skin));                                                                      // mitten
  };
  const gR = armGeom(1), gL = armGeom(-1);
  const farG = prof ? (st.arms.r.far ? gR : gL) : null, nearG = prof ? (farG === gR ? gL : gR) : null;
  if (prof) drawArm(farG, true);

  // ---- torso ----
  const h2 = prof ? 44 : 64, T = [[-h2, -318], [-h2 + 14, -334], [h2 - 14, -334], [h2, -318], [h2 - 4, -140], [-h2 + 4, -140]];
  poly(T, shirt);
  if (L.vest) {
    if (prof) { poly(T, yel); poly([[-h2, -258], [h2, -258], [h2, -244], [-h2, -244]], band); }
    else for (const s of [-1, 1]) { poly([[s * h2, -318], [s * (h2 - 14), -334], [s * 20, -334], [s * 9, -296], [s * 12, -140], [s * (h2 - 4), -140]], yel); poly([[s * 12, -258], [s * (h2 - 4), -258], [s * (h2 - 4), -244], [s * 12, -244]], band, { lw: 1.6 }); }
  }
  if (L.apron > 0.02) {
    const ap = Math.min(1, L.apron); ctx.save(); ctx.translate(0, -290); ctx.scale(1, ap); ctx.translate(0, 290); ctx.globalAlpha = Math.min(1, ap * 3);
    poly(prof ? [[2, -290], [42, -290], [48, -190], [50, -132], [-2, -132], [0, -190]] : [[-44, -290], [44, -290], [60, -190], [64, -132], [-64, -132], [-60, -190]], white);
    ctx.restore();
  }
  poly([[-14, -352], [14, -352], [14, -322], [-14, -322]], skin);
  if (st.holdBack) st.holdBack(st.hands);
  if (prof) drawArm(nearG, false); else { drawArm(gL, false); drawArm(gR, false); }
  if (st.holdFront) st.holdFront(st.hands);

  // ---- head (centre = origin) ----
  ctx.save(); ctx.translate(0, st.head.y); ctx.rotate(f.nod * 0.012 * d);
  const R = 50;
  if (prof) {
    if (L.hairStyle === 'long') poly([[-46, -34], [-52, 36], [-30, 54], [8, 48], [10, -34]], hair);
    poly(arc(-5, 8, 8, 12, 0, 6.3, 10), skin, { lw: 2 });
    poly(arc(2, 0, R * .94, R * 1.05, 0, 6.3, 32), skin);
    poly([[R * .92, -2], [R * 1.14, 20], [R * .93, 24]], null, { open: true, lw: 2.2 });                                   // nose
    if (L.beard) poly([...arc(2, 0, R * .94, R * 1.05, .26, 2.2, 12), ...arc(2 + 2, -4, R * .74, R * .7, 2.2, .52, 10)], hair, { lw: 1.8 });
    if (L.hairStyle !== 'bald') poly([...arc(2, 0, R * .98, R * 1.08, -.84, -3.8, 18), ...arc(2 + 16, -6, R * .74, R * .76, -3.8, -1.05, 12)], hair);
    dot(26, -4, 4.4 * f.blink + .6);
    poly([[24, 25], [32, 28], [40, 25]], null, { open: true, lw: 2.2 });
    if (f.mouthOpen > .15) poly(arc(33, 27, 6, 2 + 6 * f.mouthOpen, 0, 6.3, 12), mouthC, { lw: 1.8 });
    if (L.glasses) { poly(arc(27, -4, 14, 14, 0, 6.3, 20), null, { lw: 2.2 }); poly([[13, -5], [-8, -2]], null, { open: true, lw: 2 }); }
  } else {
    const lx = st.turn * d * 12 + f.lookX * 2.5;                                       // face features slide a little towards the facing side
    if (L.hairStyle === 'long') poly([[-60, -36], [-60, 36], [-44, 56], [44, 56], [60, 36], [60, -36]], hair);
    poly(arc(-R, 6, 8, 12, 0, 6.3, 10), skin, { lw: 2 }); poly(arc(R, 6, 8, 12, 0, 6.3, 10), skin, { lw: 2 });
    poly(arc(0, 0, R, R * 1.06, 0, 6.3, 36), skin);
    if (L.beard) poly([...arc(0, 0, R, R * 1.06, .17, 2.97, 18), ...arc(0, R * .38, R * .6, R * .26, 2.97, .17, 14)], hair, { lw: 1.8 });
    if (L.hairStyle !== 'bald') poly([...arc(0, 0, R * 1.04, R * 1.1, Math.PI * 1.01, Math.PI * 1.99, 22), ...arc(0, -R * .22, R * .9, R * .5, Math.PI * 1.99, Math.PI * 1.01, 16)], hair);
    for (const s of [-1, 1]) dot(s * 19 + lx, -2, 4.4 * f.blink + .6);
    if (f.mouthOpen > .12) poly(arc(lx, 24, 10, 3 + 9 * f.mouthOpen, 0, 6.3, 14), mouthC, { lw: 1.8 });
    else poly(arc(lx, 16, 13, 8, .4, 2.74, 10), null, { open: true, lw: 2.2 });
    if (L.glasses) { for (const s of [-1, 1]) poly(arc(s * 19 + lx, -2, 14, 14, 0, 6.3, 20), null, { lw: 2.2 }); poly([[lx - 5, -3], [lx + 5, -3]], null, { open: true, lw: 2.2 }); }
  }
  ctx.restore();
  ctx.restore();
}
