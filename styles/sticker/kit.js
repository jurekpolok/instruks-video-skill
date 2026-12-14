// Sticker kit: canvas port of "51 Sticker explainer" (MIT, deenukhan/animation-styles, src/styles/info/info.tsx), adapted to 1920x1080.
// Vocabulary taken 1:1 from the original: every object is a die-cut sticker = white outline stroke (46 on a 1080 wide design -> DIE here) round-joined under a
// dark ink outline (10 -> IW) over flat bright fills; a white curved highlight streak on rounded forms; drop shadow (dx5 dy9 blur 10, #0a1660 .55) under each sticker;
// word stickers = Lilita One, white stroke 0.3*size, ink stroke 0.09*size, slight tilt; "slap" entrance (scale 1.9>.9>1.06>1, rot 12>-5>2>0 over 8 frames @30fps);
// stop-motion: animation sampled every 2 frames, tiny jitter every 4 frames, motion in 4-frame hops.
const W = 1920, H = 1080;
export const INK = '#231613', DIE = 40, IW = 9;
export const Y = '#FFD23F', T1 = '#5BE0BD', T2 = '#3CC9A5', PK = '#FF4F7B', PK2 = '#FF9EC2', OR = '#E8743B', OR2 = '#C4532A', PEACH = '#F7B38A', BR = '#92480F', SKY = '#BDE7FF', CREAM = '#FFF3B0', RED = '#FF3B5C', BLUE = '#2342E2', SHIRT = '#3D6BFF';
export const BCC = { green: T2, green2: T1, ink: INK, white: '#fff', hivis: Y, shirt: SHIRT };
export const NAVY = BLUE, STEEL = SKY;
let ctx = null; export const setCtx = c => { ctx = c; }; export const getCtx = () => ctx;
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const eo3 = x => 1 - Math.pow(1 - cl(x), 3);
export const eio = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const ramp = (t, a, b) => cl((t - a) / (b - a));
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// ctx-style helpers (cards / screens in scenes.js)
export const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export const circ = (g, x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); };
// time: T = 2-frame sampled (30 fps), T4 = 4-frame hops
let T = 0, T4 = 0, F = 0;
export const setT = t => { F = Math.floor(t * 30 + 1e-6); T = Math.floor(F / 2) * 2 / 30; T4 = Math.floor(F / 4) * 4 / 30; };
export const T_ = () => T; export const T4_ = () => T4;
// shadow colour follows the backdrop
let SHC = 'rgba(10,22,96,.55)';
const SHON = () => { ctx.shadowColor = SHC; ctx.shadowBlur = 10; ctx.shadowOffsetX = 5; ctx.shadowOffsetY = 9; };
const SHOFF = () => { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; };

// ---- path helpers (Path2D, SVG path strings work too)
const P2 = d => new Path2D(d);
const pr = (x, y, w, h, r = 0) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
const pc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, Math.max(0, r), 0, Math.PI * 2); return p; };
const pe = (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); return p; };
const pp = (pts, close = true) => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); if (close) p.closePath(); return p; };
const pl = (...v) => { const p = new Path2D(); for (let i = 0; i < v.length; i += 2) i ? p.lineTo(v[i], v[i + 1]) : p.moveTo(v[i], v[i + 1]); return p; };
const at = (p, x = 0, y = 0, rot = 0, s = 1) => { const q = new Path2D(); q.addPath(p, new DOMMatrix().translate(x, y).rotate(rot * 180 / Math.PI).scale(s)); return q; };
const burstD = (r0, r1, n) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, r = i % 2 ? r0 : r1; d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)} `; } return d + 'Z'; };
const star4 = r => { const k = r * .2; return P2(`M0,${-r} Q${k},${-k} ${r},0 Q${k},${k} 0,${r} Q${-k},${k} ${-r},0 Q${-k},${-k} 0,${-r} Z`); };

// ---- die-cut sticker builder: items are recorded once (Path2D), drawn every frame.
// die pass: all die items stroked white (DIE wide, round joins) with ONE drop shadow, then filled white; ink pass: fills with ink outlines, tubes, highlights, details.
class K {
  constructor(ax = 0, ay = 0) { this.ax = ax; this.ay = ay; this.d = []; this.o = []; }
  s(p, fill, o = {}) { if (o.die !== false) this.d.push([p, o.dw ?? DIE, 1]); this.o.push(['s', p, fill, o.ink ?? IW]); return this; }
  t(p, w, fill, o = {}) { const iw = w + 2 * (o.ink ?? IW); if (o.die !== false) this.d.push([p, iw + 30, 0]); this.o.push(['t', p, w, fill, iw]); return this; }
  h(p, w = 14) { this.o.push(['l', p, '#fff', w]); return this; }
  l(p, col, w) { this.o.push(['l', p, col, w]); return this; }
  f(p, fill) { this.o.push(['f', p, fill]); return this; }
  x(fn) { this.o.push(['x', fn]); return this; }
  draw() {
    const c = ctx; c.save(); c.translate(-this.ax, -this.ay); c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = '#fff'; SHON(); for (const [p, w] of this.d) { c.lineWidth = w; c.stroke(p); } SHOFF();
    c.fillStyle = '#fff'; for (const [p, , f] of this.d) if (f) c.fill(p);
    for (const o of this.o) {
      if (o[0] === 's') { c.fillStyle = o[2]; c.fill(o[1]); if (o[3]) { c.lineWidth = o[3]; c.strokeStyle = INK; c.stroke(o[1]); } }
      else if (o[0] === 't') { c.lineWidth = o[4]; c.strokeStyle = INK; c.stroke(o[1]); c.lineWidth = o[2]; c.strokeStyle = o[3]; c.stroke(o[1]); }
      else if (o[0] === 'l') { c.lineWidth = o[3]; c.strokeStyle = o[2]; c.stroke(o[1]); }
      else if (o[0] === 'f') { c.fillStyle = o[2]; c.fill(o[1]); }
      else o[1](c);
    }
    c.restore(); return this;
  }
}
const cache = new Map();
export const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export const spr = st => st.draw();
export const gshadow = () => { };   // the original has no ground shadow, only the sticker drop shadow
const white = '#fff';

// ---- entrance = slap, exits = hops, stop-motion jitter every 4 frames
const SL = [[0, 1.9, 12], [2, .9, -5], [4, 1.06, 2], [8, 1, 0]];
export function slap(t0) {
  const p = (T - t0) * 30; if (p < -1e-6) return null;
  if (p >= 8) return { s: 1, r: 0 };
  for (let i = 0; i < SL.length - 1; i++) if (p <= SL[i + 1][0]) { const k = (p - SL[i][0]) / (SL[i + 1][0] - SL[i][0]); return { s: lerp(SL[i][1], SL[i + 1][1], k), r: lerp(SL[i][2], SL[i + 1][2], k) * Math.PI / 180 }; }
  return { s: 1, r: 0 };
}
export function place(t, o, fn) {
  const a0 = o.in ?? 0; if (T + 1e-6 < a0) return;
  const sl = slap(a0); if (!sl) return;
  const a = Math.floor(o.x * .13 + o.y * .07), jit = i => (rnd(Math.floor(F / 4) + a + i) - .5) * 2.4;
  let x = o.x + jit(1) * .8, y = o.y + jit(2) * .8, rot = (o.rot ?? 0) + sl.r + jit(3) * .4 * Math.PI / 180, sc = (o.sc ?? 1) * sl.s;
  if (o.out != null && T4 > o.out) {
    const q = cl((T4 - o.out) / (o.od ?? .4)); if (q >= 1) return;
    const ei = q * q * q, dir = o.x < 960 ? -1 : 1;
    x += (o.ox ?? dir * 1500) * ei; y += (o.oy ?? 0) * ei; rot += (o.orot ?? dir * .3) * ei;
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc); fn(); ctx.restore();
}
export const P = (o, fn) => place(T, o, fn);

// ---- word sticker (original WordSticker): Lilita One, white stroke .3*size, ink stroke .09*size, bright fill
const FONT = s => `400 ${s}px Lilita, Cap, sans-serif`;
export function wordW(text, size) { const c = ctx; c.save(); c.font = FONT(size); const w = c.measureText(text).width + size * .3 + 16; c.restore(); return w; }
export function word(text, { size = 100, bg = Y, fg } = {}) {
  const c = ctx; c.save(); c.font = FONT(size); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  const y = size * .34;
  c.strokeStyle = white; c.lineWidth = size * .3; SHON(); c.strokeText(text, 0, y); SHOFF(); c.fillStyle = white; c.fillText(text, 0, y);
  c.strokeStyle = INK; c.lineWidth = size * .09; c.strokeText(text, 0, y); c.fillStyle = fill(bg); c.fillText(text, 0, y);
  c.restore();
}
let CUR = BLUE; const fill = f => (f === CUR || (CUR === T2 && f === T1) ? (CUR === Y ? T1 : CUR === T2 || CUR === T1 ? Y : Y) : f);   // a word never has the backdrop colour
// burst sticker (12 points, radii 92/134 in the original): text in Lilita, cream fill with ink stroke
export function burst(text, r = 134, col = RED, tsz) {
  const k = r / 134, c = ctx, d = P2(burstD(92 * k, 134 * k, 12)), size = tsz ?? 84 * k;
  c.save(); c.lineJoin = 'round'; c.strokeStyle = white; c.lineWidth = 34 * k + 6; SHON(); c.stroke(d); SHOFF(); c.fillStyle = white; c.fill(d);
  c.fillStyle = col; c.fill(d); c.strokeStyle = INK; c.lineWidth = 9 * k + 1; c.stroke(d);
  if (text) { c.font = FONT(size); c.textAlign = 'center'; c.fillStyle = CREAM; c.strokeStyle = INK; c.lineWidth = size * .09; c.lineJoin = 'round'; c.strokeText(text, 0, size * .36); c.fillText(text, 0, size * .36); }
  c.restore();
}
export const burstW = r => r;
// die-cut rounded card centred at the origin (content is drawn by the caller on top)
export function card(w, h, r, fillc, b) {
  const c = ctx, p = pr(-w / 2, -h / 2, w, h, r); c.save(); c.lineJoin = 'round';
  c.strokeStyle = white; c.lineWidth = DIE; SHON(); c.stroke(p); SHOFF(); c.fillStyle = white; c.fill(p);
  c.fillStyle = fillc; c.fill(p); c.lineWidth = IW; c.strokeStyle = INK; c.stroke(p); c.restore();
}
export function discs(r, fillc) { new K().s(pc(0, 0, r), fillc).draw(); }

// ---- backdrops: blue stage with faint white shapes + paper texture; other saturated flat colours of the same family
const BGS = [[0, BLUE, 'rgba(10,22,96,.55)']];
let bgc = null, paper = null;
function paperTile() {
  if (paper) return paper; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), id = g.createImageData(256, 256); let s = 7;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < id.data.length; i += 4) { const n = (r() + r() + r()) / 3, a = cl(.9 * n - .32 + .06) * 255 * 1.6; id.data[i] = 64; id.data[i + 1] = 51; id.data[i + 2] = 38; id.data[i + 3] = Math.min(255, a); }
  g.putImageData(id, 0, 0); return paper = c;
}
export function buildBg() {
  bgc = BGS.map(([, col]) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.globalAlpha = .06;
    const shape = (x, y, w, h, r, rot) => { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot * Math.PI / 180); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill(); g.restore(); };
    shape(90, 110, 400, 230, 44, -12); shape(60, 880, 400, 210, 105, 8); shape(1400, 80, 330, 190, 44, 10); shape(1010, 940, 360, 190, 95, -6);
    g.beginPath(); g.arc(1640, 1000, 190, 0, 7); g.fill(); g.beginPath(); g.arc(880, 1110, 140, 0, 7); g.fill();
    g.globalAlpha = .1; g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round';
    for (const [a, b, c2, d] of [[160, 560, 440, 520], [1100, 120, 1400, 165], [1250, 880, 1520, 810], [640, 1000, 860, 950], [1720, 420, 1850, 400]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); }
    g.globalAlpha = .28; g.fillStyle = g.createPattern(paperTile(), 'repeat'); g.fillRect(0, 0, W, H); g.globalAlpha = 1; return c;
  });
}
export function drawBg(t) {
  let cur = 0; for (let k = 1; k < BGS.length; k++) if (t >= BGS[k][0] + .2) cur = k; CUR = BGS[cur][1]; SHC = BGS[cur][2];
  ctx.drawImage(bgc[0], 0, 0);
  for (let k = 1; k < BGS.length; k++) {
    const p = cl((t - BGS[k][0]) / .45); if (p <= 0) continue; if (p >= 1) { ctx.drawImage(bgc[k], 0, 0); continue; }
    const xe = W + 260 - eio(p) * (W + 520);
    ctx.save(); ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.moveTo(xe - DIE, 0); ctx.lineTo(W + 400, 0); ctx.lineTo(W + 400, H); ctx.lineTo(xe - 200 - DIE, H); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.moveTo(xe, 0); ctx.lineTo(W + 400, 0); ctx.lineTo(W + 400, H); ctx.lineTo(xe - 200, H); ctx.closePath(); ctx.clip(); ctx.drawImage(bgc[k], 0, 0); ctx.restore();
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = IW; ctx.beginPath(); ctx.moveTo(xe, 0); ctx.lineTo(xe - 200, H); ctx.stroke(); ctx.restore();
  }
}
export { BGS };

// ---- steam: pastel wavy sticker strokes (original steamPath)
export function steam(x, y, p, t0, i, scale = 1) {
  const n = 28, bx = [-34, 0, 34][i % 3], d = []; let pts = [];
  for (let k = 0; k <= n; k++) { const tt = k / n * p; pts.push([bx + Math.sin(tt * Math.PI * 2.6 + t0 + i * 1.7) * (14 + 30 * tt), -(300 * tt)]); }
  const path = pp(pts, false);
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  new K().t(path, 22, ['#BDE7FF', '#FFD3E8', '#FFF2B0'][i % 3]).draw(); ctx.restore();
}

// ---- props -------------------------------------------------------------------------------------------------------
export const sparkle = () => memo('sparkle', () => new K().s(star4(56), Y, { ink: 8 }).h(P2('M-26,-14 Q-14,-26 -4,-30'), 7));
export const tick = () => memo('tick', () => new K().s(pc(0, 0, 52), T2).t(pl(-24, 2, -6, 22, 26, -20), 14, white, { die: false, ink: 6 }));
export const plateSt = () => memo('plate', () => new K(130, 62).s(pe(130, 76, 120, 46), SKY).s(pe(130, 62, 120, 46), white).s(pe(130, 62, 74, 27), CREAM, { die: false, ink: 6 }).h(P2('M52,52 Q70,36 98,34'), 9));
export const cutlerySt = () => memo('cut', () => {
  const k = new K(150, 150), knife = new Path2D(), fork = new Path2D(); knife.roundRect(-14, -20, 28, 150, 12); knife.ellipse(0, -80, 38, 62, 0, 0, 7);
  fork.roundRect(-14, -10, 28, 140, 12); fork.roundRect(-40, -120, 80, 80, 14); for (let i = -1; i <= 1; i++) fork.roundRect(i * 26 - 9, -142, 18, 70, 9);
  return k.s(at(knife, 150, 150, .6), SKY).s(at(fork, 150, 150, -.6), SKY);
});
export const cloud = () => memo('cloud', () => { const p = new Path2D(); for (const [x, y, r] of [[70, 82, 52], [120, 64, 60], [162, 90, 44], [104, 96, 50]]) p.addPath(pc(x, y, r)); return new K(110, 70).s(p, white, { ink: 0 }); });
const cross = (k, cx, cy, s, fillc = white, ink = 7) => { k.s(pr(cx - s * .16, cy - s * .5, s * .32, s, s * .08), fillc, { die: false, ink }).s(pr(cx - s * .5, cy - s * .16, s, s * .32, s * .08), fillc, { die: false, ink }); k.s(pr(cx - s * .16 + 2, cy - s * .16 + 2, s * .32 - 4, s * .32 - 4, 0), fillc, { die: false, ink: 0 }); };
export const crossSt = () => memo('cross', () => { const k = new K(240, 240).s(pr(0, 0, 480, 480, 86), T2).h(P2('M60,170 Q56,110 100,70'), 20); cross(k, 240, 240, 300); return k; });
export const warnSt = () => memo('warn', () => new K(65, 60).s(P2('M65,10 L122,108 L8,108 Z'), Y, { ink: 8 }).l(pl(65, 44, 65, 74), INK, 12).f(pc(65, 92, 7), INK));
export const bellSt = () => memo('bell', () => new K(150, 160).s(pr(120, 24, 60, 34, 14), OR).s(P2('M40,230 Q50,80 150,50 Q250,80 260,230 L285,255 L15,255 Z'), Y).s(pc(150, 274, 28), OR).h(P2('M84,215 Q88,125 130,86'), 16));
export const shieldSt = () => memo('shield', () => { const k = new K(110, 130).s(P2('M110,0 L220,40 Q220,190 110,260 Q0,190 0,40 Z'), SKY).h(P2('M30,70 Q32,120 56,170'), 14); cross(k, 110, 128, 110, PK); return k; });
export const planeSt = () => memo('plane', () => new K(70, 55).s(pp([[0, 50], [140, 0], [96, 110], [66, 70]]), white).s(pp([[66, 70], [140, 0], [72, 96]]), SKY, { die: false, ink: 6 }));
export const kitSt = () => memo('kit', () => { const k = new K(120, 95).t(P2('M70,44 L70,18 Q120,-6 170,18 L170,44'), 12, Y).s(pr(0, 40, 240, 150, 26), PK).h(P2('M24,76 Q22,110 34,140'), 14); cross(k, 120, 118, 100); return k; });
export const clipSt = () => memo('clip', () => {
  const k = new K(165, 220).s(pr(0, 0, 330, 440, 28), OR).s(pr(24, 44, 282, 372, 12), white, { die: false, ink: 7 }).s(pr(105, 12, 120, 54, 18), Y);
  for (let i = 0; i < 4; i++) { const y = 96 + i * 78; k.s(pr(44, y, 52, 52, 12), white, { die: false, ink: 7 }).f(pr(114, y + 8, 170, 16, 8), [T1, PK2, SKY, CREAM][i]).f(pr(114, y + 32, 112, 12, 6), '#e3e8f0'); }
  return k.h(P2('M14,60 Q10,150 16,220'), 12);
});
export const table = () => memo('table', () => {
  const k = new K(180, 330);
  k.s(pr(20, 130, 22, 200, 8), T2).s(pr(318, 130, 22, 200, 8), T2).s(pr(20, 250, 320, 18, 8), T2, { die: false, ink: 7 });
  k.s(pr(36, 24, 150, 24, 11), white).s(pr(36, 46, 150, 24, 11), CREAM).s(pr(36, 68, 150, 24, 11), white);
  k.s(pr(216, 22, 112, 70, 16), PK).s(pr(0, 90, 360, 48, 18), T1).h(P2('M26,106 L190,106'), 11);
  return k;
});
export const deskSt = () => memo('desk', () => new K(280, 300)
  .s(pr(12, 30, 536, 270, 24), OR).s(pr(44, 84, 472, 176, 16), OR2, { die: false, ink: 7 }).s(pr(12, 268, 536, 24, 8), Y, { die: false, ink: 6 })
  .s(pr(0, 0, 560, 52, 20), PEACH).s(P2('M444,2 A26,26 0 0 1 496,2 Z'), Y, { ink: 7 }).s(pr(430, 0, 80, 12, 6), OR2, { ink: 6 }).f(pc(470, -34, 6), INK).h(P2('M28,18 L170,18'), 10).h(P2('M30,110 L30,230'), 10));
export const door = open => memo('door' + open, () => {
  const k = new K(170, 560).s(pr(0, 0, 340, 560, 26), BR);
  if (open) k.s(pr(22, 22, 296, 538, 10), SKY, { die: false, ink: 7 }).s(pc(220, 320, 76), T2, { die: false, ink: 7 }).s(pr(18, 430, 304, 130, 4), T1, { die: false, ink: 0 }).s(pp([[22, 22], [112, 52], [112, 560], [22, 560]]), T1, { die: false, ink: 7 });
  else k.s(pr(22, 22, 296, 538, 10), T1, { die: false, ink: 7 }).s(pr(52, 62, 236, 150, 14), SKY, { die: false, ink: 7 }).s(pr(52, 296, 236, 26, 13), Y, { die: false, ink: 6 }).s(pc(262, 400, 20), Y, { die: false, ink: 7 }).h(P2('M70,100 L70,170'), 10);
  return k;
});
export const exitSign = () => memo('sign', () => {
  const k = new K(190, 65).s(pr(0, 0, 380, 130, 30), T2).h(P2('M24,26 Q60,14 120,14'), 11);
  k.t(P2('M80,100 L96,66 L66,52 L92,28'), 14, white, { die: false, ink: 6 }).t(pl(96, 66, 118, 94), 14, white, { die: false, ink: 6 }).t(pl(92, 28, 126, 52), 14, white, { die: false, ink: 6 }).s(pc(104, 22, 13), white, { die: false, ink: 6 });
  return k.s(pp([[200, 50], [290, 50], [290, 24], [356, 65], [290, 106], [290, 80], [200, 80]]), white, { die: false, ink: 7 });
});
export const matSt = (col, key) => memo('mat' + key, () => new K(330, 75).s(pr(0, 0, 660, 150, 32), CREAM).x(c => { c.setLineDash([34, 20]); c.strokeStyle = col; c.lineWidth = 11; c.stroke(pr(18, 18, 624, 114, 22)); c.setLineDash([]); }));
export const buildingSt = () => memo('bldg', () => {
  const k = new K(360, 560).s(pr(0, 50, 720, 510, 22), CREAM).s(pr(0, 34, 720, 80, [20, 20, 0, 0]), SHIRT).h(P2('M24,62 L260,62'), 11);
  for (const x0 of [44, 526]) k.s(pr(x0, 170, 150, 170, 14), SKY, { die: false, ink: 8 }).l(pl(x0 + 75, 170, x0 + 75, 340), INK, 6);
  k.s(pr(222, 176, 276, 40, 10), PK, { die: false, ink: 7 }).s(pr(240, 226, 240, 330, 12), T1, { die: false, ink: 8 }).l(pl(360, 226, 360, 556), INK, 7);
  return k.s(pc(334, 400, 10), Y, { die: false, ink: 5 }).s(pc(386, 400, 10), Y, { die: false, ink: 5 });
});
export function crateG(k, x, y, dirty, rot = 0, s = 1) {
  const A = p => at(p, x, y, rot, s);
  for (let i = 0; i < 6; i++) { const px = -92 + i * 37; k.s(A(pe(px, -34, 17, 66)), white, { die: false, ink: 6 }).l(A(pe(px, -34, 8, 52)), T2, 6);
    if (dirty) { k.f(A(pc(px, -20 + (i % 3) * 14, 9)), i % 2 ? BR : OR); k.f(A(pc(px + 2, -52 + (i % 2) * 20, 7)), T2); if (i % 3 === 0) k.f(A(pc(px, 0, 8)), PK); } }
  k.s(A(pr(-128, -8, 256, 124, 18)), OR).s(A(pr(-128, -8, 256, 30, [18, 18, 0, 0])), PEACH, { die: false, ink: 6 }).s(A(pr(-70, 34, 140, 20, 10)), OR2, { die: false, ink: 6 });
  for (let i = 0; i < 5; i++) k.f(A(pr(-104 + i * 44, 64, 30, 40, 8)), OR2);
  k.h(A(P2('M-110,30 L-110,90')), 9);
}
export const crate = dirty => memo('crate' + dirty, () => { const k = new K(140, 150); crateG(k, 140, 90, dirty); return k; });
export const shelfUnit = () => memo('shelfU', () => {
  const k = new K(150, 520).s(pr(0, 0, 22, 520, 8), BR).s(pr(278, 0, 22, 520, 8), BR);
  for (const y of [150, 330, 510]) k.s(pr(0, y - 18, 300, 24, 10), OR);
  crateG(k, 150, 396, false, 0, .9); crateG(k, 150, 216, true, 0, .9); return k;
});
// dishwasher: static sticker + live display/window (coordinates in sticker content space)
export const dishwasher = () => memo('dw', () => new K(230, 590)
  .s(pr(40, 562, 76, 28, 8), BR).s(pr(344, 562, 76, 28, 8), BR).s(pr(0, 0, 460, 578, 46), SKY).h(P2('M16,190 L16,520'), 12)
  .s(pr(24, 22, 412, 130, 24), CREAM, { die: false, ink: 7 }).s(pr(30, 176, 400, 364, 28), T1, { die: false, ink: 8 }).s(pr(60, 214, 340, 290, 20), '#1B2A8F', { die: false, ink: 8 })
  .s(pc(294, 88, 32), Y, { die: false, ink: 7 }).l(pl(294, 88, 294, 62), INK, 7).s(pc(378, 66, 14), T2, { die: false, ink: 5 }).s(pc(378, 112, 14), PK, { die: false, ink: 5 }).s(pr(120, 186, 220, 22, 11), white, { die: false, ink: 6 }));
export function dwLive({ disp = '', col = T1, water = 0, load = 0 } = {}) {
  const c = ctx; c.save(); c.translate(-230, -590);
  c.fillStyle = '#231B4A'; c.beginPath(); c.roundRect(46, 42, 176, 90, 14); c.fill(); c.strokeStyle = INK; c.lineWidth = 7; c.stroke();
  if (disp) { c.fillStyle = col; c.font = FONT(disp.length > 2 ? 62 : 70); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(disp, 134, 90); }
  c.save(); c.beginPath(); c.roundRect(60, 214, 340, 290, 20); c.clip(); c.fillStyle = '#1B2A8F'; c.fillRect(60, 214, 340, 290);
  if (load > 0) { c.globalAlpha = load; for (let i = 0; i < 6; i++) { c.fillStyle = white; c.beginPath(); c.ellipse(110 + i * 48, 430, 16, 56, 0, 0, 7); c.fill(); } c.fillStyle = SKY; c.fillRect(70, 478, 320, 12); c.globalAlpha = 1; }
  if (water > 0) { const yy = 504 - water * 262; c.fillStyle = 'rgba(91,196,255,.85)'; c.fillRect(60, yy, 340, 504 - yy); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(60, yy, 340, 9); }
  c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(60, 214); c.lineTo(190, 214); c.lineTo(60, 400); c.fill();
  c.restore(); c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.roundRect(60, 214, 340, 290, 20); c.stroke(); c.restore();
}
export function clockDraw(t) {
  const k = new K().s(pc(0, 0, 92), white).s(pc(0, 0, 70), CREAM, { die: false, ink: 6 });
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; k.l(pl(Math.sin(a) * 52, -Math.cos(a) * 52, Math.sin(a) * 62, -Math.cos(a) * 62), INK, 5); }
  const hm = (len, a, col, w) => k.l(pl(0, 0, Math.sin(a) * len, -Math.cos(a) * len), col, w);
  hm(40, 2.2 + t * .03, INK, 9); hm(58, 5.0 + t * .4, PK, 6); k.f(pc(0, 0, 8), INK).h(P2('M-60,-30 Q-54,-50 -34,-60'), 7); k.draw();
}

// ---- icons (native ~300 px, anchor centre)
export function icon(name) {
  return memo('icon' + name, () => {
    const k = new K(150, 150);
    const E = {
      warning: () => k.s(P2('M150,22 L280,252 L20,252 Z'), Y, { ink: 11 }).l(pl(150, 100, 150, 176), INK, 22).f(pc(150, 216, 13), INK).h(P2('M96,200 L136,130'), 11),
      stop: () => k.s(P2('M96,16 L204,16 L284,96 L284,204 L204,284 L96,284 L16,204 L16,96 Z'), PK, { ink: 11 }).s(pr(66, 128, 168, 44, 14), white, { die: false, ink: 8 }),
      fire: () => k.s(P2('M150,14 C176,92 262,116 248,196 C238,266 66,276 54,196 C46,142 112,112 124,52 C136,74 142,50 150,14 Z'), OR, { ink: 11 }).s(P2('M152,130 C170,170 206,178 194,220 C184,252 112,252 108,214 C106,184 140,170 152,130 Z'), Y, { die: false, ink: 8 }).h(P2('M84,170 Q82,214 104,244'), 12),
      firstaid: () => { k.s(pr(24, 24, 252, 252, 56), T2, { ink: 11 }).h(P2('M52,100 Q50,66 76,48'), 14); cross(k, 150, 150, 160, white, 9); },
      phone: () => k.s(pr(72, 12, 156, 276, 34), PK, { ink: 11 }).s(pr(90, 40, 120, 190, 14), white, { die: false, ink: 8 }).f(pr(90, 40, 120, 34, [14, 14, 0, 0]), T2).s(pc(150, 258, 14), white, { die: false, ink: 6 }).h(P2('M86,60 L86,100'), 9),
      info: () => k.s(pc(150, 150, 130), SKY, { ink: 11 }).t(pl(150, 140, 150, 214), 26, INK, { die: false, ink: 0 }).f(pc(150, 98, 17), INK).h(P2('M62,110 Q70,70 106,46'), 14),
      check: () => k.s(pc(150, 150, 130), T2, { ink: 11 }).t(pl(88, 154, 134, 202, 214, 100), 32, white, { die: false, ink: 10 }),
      clock: () => { k.s(pc(150, 150, 130), white, { ink: 11 }).s(pc(150, 150, 100), CREAM, { die: false, ink: 8 }).l(pl(150, 150, 150, 84), INK, 14).l(pl(150, 150, 200, 170), PK, 11).f(pc(150, 150, 12), INK).h(P2('M60,120 Q70,76 112,50'), 12); },
      lock: () => k.t(P2('M96,136 L96,98 A54,54 0 0 1 204,98 L204,136'), 24, SKY).s(pr(52, 130, 196, 150, 34), Y, { ink: 11 }).f(pc(150, 196, 20), INK).l(pl(150, 204, 150, 242), INK, 14).h(P2('M76,162 Q74,210 88,250'), 12),
      key: () => k.s(pc(88, 150, 70), Y, { ink: 11 }).s(pc(88, 150, 26), SKY, { die: false, ink: 8 }).t(pl(150, 150, 270, 150), 28, Y).t(pl(228, 152, 228, 196), 24, Y).t(pl(258, 152, 258, 184), 22, Y),
      mail: () => k.s(pr(18, 60, 264, 190, 26), white, { ink: 11 }).s(P2('M26,76 L150,168 L274,76 Z'), SKY, { die: false, ink: 8 }).h(P2('M40,230 L100,180'), 9),
      user: () => k.s(P2('M40,280 Q40,184 150,184 Q260,184 260,280 Z'), SHIRT, { ink: 10 }).s(pc(150, 110, 74), PEACH, { ink: 10 }).h(P2('M104,84 Q118,60 148,52'), 12),
      gear: () => { const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 104 : 136, a2 = a + (i % 2 ? .02 : -.02); pts.push([150 + Math.cos(a2) * r, 150 + Math.sin(a2) * r]); } k.s(pp(pts), Y, { ink: 10 }).s(pc(150, 150, 50), SKY, { die: false, ink: 9 }); },
      photo: () => k.s(pr(24, 44, 252, 212, 28), white, { ink: 11 }).s(pr(48, 68, 204, 164, 14), SKY, { die: false, ink: 7 }).f(P2('M48,232 L112,150 L160,206 L196,170 L252,232 Z'), T2).f(pc(206, 112, 22), Y),
      run: () => { k.s(pc(150, 150, 130), T2, { ink: 11 }); const w = (p) => k.t(p, 18, white, { die: false, ink: 7 }); w(P2('M138,146 L120,196 L82,208')); w(pl(120, 196, 148, 232)); w(pl(138, 146, 188, 122)); w(pl(138, 146, 100, 112)); k.s(pc(166, 86, 22), white, { die: false, ink: 7 }); },
    };
    (E[name] || E.check)(); return k;
  });
}

// ---- people --------------------------------------------------------------------------------------------------------
const SHOE = '#5B2A14', PANTS = '#1F2A7A';
export const PEOPLE = {
  A: { skin: PEACH, hair: BR, glasses: 1, shirt: SHIRT, pants: PANTS },
  B: { skin: '#B8693A', hair: INK, beard: 1, shirt: '#2F8CFF', pants: PANTS },
  C: { skin: '#E3A06B', hair: '#5B2A14', shirt: SHIRT, pants: PANTS, pack: 1 },
  D: { skin: '#FFC9A3', hair: Y, long: 1, shirt: '#5A7BFF', pants: PANTS },
  S: { skin: PEACH, hair: '#5B2A14', vest: 1, shirt: SHIRT, pants: PANTS },
};
export const POSE = {
  idle: { L: [-146, 446], R: [146, 446] },
  idleL: { L: [-146, 446], R: [146, 446], look: -1 }, idleR: { L: [-146, 446], R: [146, 446], look: 1 },
  walk: { L: [-140, 440], R: [140, 440], look: 1 },
  pointR: { L: [-146, 446], R: [340, 290], point: 'R', look: 1 }, pointL: { L: [-340, 290], R: [146, 446], point: 'L', look: -1 },
  carryCC: { L: [-84, 350], R: [84, 350], hold: { t: 'crateC', at: 'both', dy: 6 } },
  phoneR: { L: [-146, 446], R: [86, 330], hold: { t: 'phone', at: 'R', rot: -.12, dy: -30 }, look: 0 },
  phoneUp: { L: [-146, 446], R: [200, 214], hold: { t: 'phone', at: 'R', rot: -.5, dy: -20 }, look: -1 },
  wipeR: { L: [-146, 446], R: [210, 330], look: 1 },
  dry: { L: [-70, 338], R: [70, 344], hold: { t: 'plate', at: 'both', dy: -6 } },
  stop: { L: [-146, 446], R: [150, 130], palm: 'R' }, chin: { L: [-146, 446], R: [64, 218], look: 1 },
  kit: { L: [-80, 350], R: [80, 350], hold: { t: 'kit', at: 'both', dy: 10 } },
  cardsR: { L: [-146, 446], R: [96, 350], hold: { t: 'cards', at: 'R', dy: -34 }, look: 1 }, cardsRL: { L: [-146, 446], R: [96, 350], hold: { t: 'cards', at: 'R', dy: -34 }, look: -1 },
  greetCards: { L: [-146, 446], R: [150, 250], palm: 'R', look: -1 },
  checkL: { L: [-300, 300], R: [96, 350], hold: { t: 'cards', at: 'R', dy: -34 }, point: 'L', look: -1 },
};
function ik(sx, sy, tx, ty, side) {
  const L1 = 108, L2 = 100; let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy); const dm = L1 + L2 - 3;
  if (d > dm) { dx *= dm / d; dy *= dm / d; d = dm; } if (d < 40) { dx *= 40 / d; dy *= 40 / d; d = 40; }
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), ux = dx / d, uy = dy / d, px = -uy, py = ux;
  const e1 = [sx + ux * a + px * h, sy + uy * a + py * h], e2 = [sx + ux * a - px * h, sy + uy * a - py * h];
  const s = e => e[1] * .8 + side * (e[0] - sx) * .6; return { e: s(e1) > s(e2) ? e1 : e2, h: [sx + dx, sy + dy] };
}
function item(k, t, x, y, rot = 0) {
  if (t === 'crateC' || t === 'crateD') crateG(k, x, y - 34, t === 'crateD', rot, .85);
  else if (t === 'phone') { const A = p => at(p, x, y, rot); k.s(A(pr(-38, -68, 76, 136, 16)), PK).s(A(pr(-29, -56, 58, 112, 9)), white, { die: false, ink: 6 }).f(A(pr(-29, -56, 58, 20, [9, 9, 0, 0])), T2); }
  else if (t === 'cards') for (let i = 0; i < 2; i++) { const A = p => at(p, x + i * 8 - 8, y - i * 4, -.1 + i * .1); k.s(A(pr(-32, -96, 64, 100, 9)), i ? white : CREAM, { ink: 6 }).f(A(pr(-22, -86, 44, 14, 6)), T2); }
  else if (t === 'kit') { const A = p => at(p, x, y - 30, rot); k.s(A(pr(-62, -44, 124, 92, 18)), PK).t(A(P2('M-26,-44 L-26,-62 Q0,-74 26,-62 L26,-44')), 8, Y, { die: false, ink: 5 }); k.s(A(pr(-9, -28, 18, 58, 4)), white, { die: false, ink: 5 }).s(A(pr(-29, -8, 58, 18, 4)), white, { die: false, ink: 5 }); }
  else if (t === 'plate' || t === 'plate1') { const A = p => at(p, x, y, rot); k.s(A(pe(0, 10, 96, 34)), SKY).s(A(pe(0, 0, 96, 34)), white).s(A(pe(0, 0, 56, 18)), CREAM, { die: false, ink: 5 }); }
}
function drawHead(k, o, look = 0, Tf = p => p) {
  const skin = o.skin, lk = look * 6, S = (p, f, op) => k.s(Tf(p), f, op), Lf = (p, col, w) => k.l(Tf(p), col, w);
  if (o.long) S(pr(-92, 56, 184, 230, 80), o.hair);
  S(pc(0, 112, 88), o.hair);
  S(pc(-80, 142, 17), skin, { die: false, ink: 7 }); S(pc(80, 142, 17), skin, { die: false, ink: 7 });
  S(pc(0, 130, 80), skin);
  const hp = Tf(pc(0, 130, 80)), fringe = Tf(pe(0, 66, 90, 42));
  k.x(c => { c.save(); c.clip(hp); c.fillStyle = o.hair; c.fill(fringe); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(fringe); if (o.beard) { const b = Tf(P2('M-90,158 Q-60,176 0,172 Q60,176 90,158 L90,240 L-90,240 Z')); c.fillStyle = o.hair; c.fill(b); c.stroke(b); } c.restore(); });
  if (o.net) { const cap = Tf(P2('M-86,104 Q-90,30 0,24 Q90,30 86,104 Q0,122 -86,104 Z')), nl = new Path2D(); for (let i = -6; i < 8; i++) { nl.moveTo(-100 + i * 24, 20); nl.lineTo(-20 + i * 24, 116); }
    k.s(cap, '#E8F0F4', { die: false, ink: 7 }); const nlt = Tf(nl); k.x(c => { c.save(); c.clip(cap); c.strokeStyle = 'rgba(35,22,19,.35)'; c.lineWidth = 3; c.stroke(nlt); c.restore(); }); }
  for (const sx of [-1, 1]) k.f(Tf(pe(sx * 29 + lk, 140, 10, 13)), INK);
  for (const sx of [-1, 1]) { k.f(Tf(pc(sx * 29 + lk + 3, 134, 3.5)), white); k.f(Tf(pc(sx * 50, 168, 13)), 'rgba(255,79,123,.45)'); }
  Lf(P2('M-22,164 Q0,186 22,164'), INK, 7);
  if (o.glasses) { Lf(pc(-32 + lk * .5, 140, 25), INK, 6); Lf(pc(32 + lk * .5, 140, 25), INK, 6); Lf(pl(-8, 138, 8, 138), INK, 6); }
  Lf(P2('M-58,100 Q-62,76 -34,58'), white, 12);
}
function drawPerson(k, o, p, apron, glove) {
  const skin = o.skin, shirt = o.shirt || SHIRT, pants = o.pants || PANTS, legs = p.legs || 'S';
  const leg = (x0, x1, y1) => { k.t(pl(x0, 470, x1, y1 - 30), 66, pants); k.s(pe(x1 + (x1 < x0 ? -10 : 10), y1 - 4, 56, 26), SHOE); };
  if (legs === 'S') { leg(-44, -52, 786); leg(44, 52, 786); } else if (legs === 'A') { leg(-44, -76, 786); leg(44, 62, 736); } else { leg(-44, -62, 736); leg(44, 76, 786); }
  if (o.pack) k.s(pr(-110, 224, 290, 210, 44), T2);
  k.f(pr(-30, 176, 60, 70, 10), skin);
  k.s(pr(-122, 212, 244, 272, [76, 76, 18, 18]), shirt).h(P2('M-92,256 Q-100,310 -92,372'), 14);
  k.f(pp([[-40, 212], [40, 212], [0, 268]]), skin);
  if (o.vest) {
    k.s(pr(-118, 218, 236, 262, [72, 72, 14, 14]), Y, { die: false }).f(pp([[-46, 218], [46, 218], [0, 306]]), shirt).f(pp([[-34, 214], [34, 214], [0, 268]]), skin);
    k.f(pp([[-102, 236], [-76, 236], [-28, 478], [-54, 478]]), white); k.f(pp([[102, 236], [76, 236], [28, 478], [54, 478]]), white); k.f(pr(-118, 392, 236, 24, 0), white);
    k.l(pl(-102, 236, -54, 478), INK, 4).l(pl(-76, 236, -28, 478), INK, 4).l(pl(102, 236, 54, 478), INK, 4).l(pl(76, 236, 28, 478), INK, 4).l(pl(-118, 392, 118, 392), INK, 4).l(pl(-118, 416, 118, 416), INK, 4);
    k.l(P2('M-100,246 Q-108,300 -102,350'), white, 12).s(pr(-118, 218, 236, 262, [72, 72, 14, 14]), 'rgba(0,0,0,0)', { die: false });
  }
  if (apron) { k.s(pp([[-62, 236], [62, 236], [82, 420], [118, 440], [118, 640], [92, 668], [-92, 668], [-118, 640], [-118, 440], [-82, 420]]), white, { die: false, ink: 7 }); k.l(pl(-58, 238, -24, 206), white, 9).l(pl(58, 238, 24, 206), white, 9); k.s(pr(-58, 520, 116, 70, 12), CREAM, { die: false, ink: 5 }); }
  const S = { L: [-112, 254], R: [112, 254] }, hands = {};
  for (const side of ['L', 'R']) {
    const sd = side === 'L' ? -1 : 1, tgt = p[side] || POSE.idle[side], { e, h } = ik(S[side][0], S[side][1], tgt[0], tgt[1], sd); hands[side] = h;
    k.t(pl(S[side][0], S[side][1], e[0], e[1]), 56, shirt).t(pl(e[0], e[1], h[0], h[1]), 36, skin);
  }
  for (const hd of [].concat(p.hold || [])) { let x, y; if (hd.at === 'both') { x = (hands.L[0] + hands.R[0]) / 2; y = (hands.L[1] + hands.R[1]) / 2; } else { x = hands[hd.at][0]; y = hands[hd.at][1]; } item(k, hd.t, x + (hd.dx || 0), y + (hd.dy || 0), hd.rot || 0); }
  for (const side of ['L', 'R']) {
    const [hx, hy] = hands[side], gl = '#3AA8FF', col = glove ? gl : skin;
    if (p.point === side) { const d = side === 'L' ? -1 : 1; k.t(pl(hx, hy, hx + d * 56, hy - 8), 22, col, { ink: 7 }); }
    k.s(pc(hx, hy, glove ? 34 : p.palm === side ? 42 : 30), col, { ink: 8 }); if (glove) k.h(P2(`M${hx - 16},${hy - 8} Q${hx - 12},${hy - 20} ${hx},${hy - 22}`), 7);
  }
  drawHead(k, o, p.look || 0);
}
export const person = (id, pose, legs, apron, glove) => memo(`p|${id}|${pose}|${legs}|${apron ? 1 : 0}|${glove ? 1 : 0}`, () => { const k = new K(0, 812); drawPerson(k, PEOPLE[id], { ...POSE[pose], legs }, apron, glove); return k; });
export const head = id => memo('head' + id, () => {
  const sc = .78, Tf = p => at(p, 110, 110 - 130 * sc, 0, sc), k = new K(110, 110).s(pc(110, 110, 106), SKY); drawHead(k, PEOPLE[id], 0, Tf); return k;
});
export function actor(id, o) {
  const { x, y = 868, sc = .8, pose = 'idle', legs = 'S', apron = false, glove = false, bump = [], ph = 0, still = false } = o;
  const bob = still ? 0 : Math.sin(T * 2.1 + ph) * 3, bp = bump.reduce((a, b) => a + (T > b && T < b + .3 ? Math.sin((T - b) / .3 * Math.PI) * .04 : 0), 0);
  place(T, { ...o, x, y: y + bob, sc: sc * (1 + bp), wob: 0, spin: 0 }, () => person(id, pose, legs, apron, glove).draw());
}
export const alt = (t, t0, per) => (Math.floor((t - t0) / per) % 2 ? 'A' : 'B');
export { W, H, SHON, SHOFF, K, pr, pc, pe, pp, pl, P2, at, star4, burstD, FONT };
export const curBg = () => CUR;
