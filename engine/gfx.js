// Flat-vector toolkit: helpers, palette and the character engine (front / 3-4 / side view, step cycle).
export const W = 1920, H = 1080, FY = 870;
// Two layers: bg (room, floor) and fg (people, props, UI). Themes post-process them separately.
export const cvBg = document.createElement('canvas'), cvFg = document.createElement('canvas');
for (const c of [cvBg, cvFg]) { c.width = 1920; c.height = 1080; }
export const ctxBg = cvBg.getContext('2d'), ctxFg = cvFg.getContext('2d');
export let ctx = ctxFg;
export const setCtx = c => { ctx = c; };
export const onBg = f => { const o = ctx; ctx = ctxBg; f(); ctx = o; };
export const onFg = f => { const o = ctx; ctx = ctxFg; f(); ctx = o; };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, x) => a + (b - a) * x;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const io = x => { x = clamp(x); return -(Math.cos(Math.PI * x) - 1) / 2; };
export const ioc = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const outBack = (x, c = 1.0) => { x = clamp(x); const c3 = c + 1; return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const outCubic = x => 1 - Math.pow(1 - clamp(x), 3);
export const mod = (a, n) => ((a % n) + n) % n;
// pulse 0..1..0 between a and b with soft edges
export const win = (t, a, b, f = 0.25) => io(seg(t, a, a + f)) * (1 - io(seg(t, b - f, b)));
// piecewise ease through keyframes [[t, v], ...]
export function kf(t, K) {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 0; i < K.length - 1; i++) if (t <= K[i + 1][0]) return lerp(K[i][1], K[i + 1][1], io(seg(t, K[i][0], K[i + 1][0])));
  return K[K.length - 1][1];
}

export const C = { green: '#1f8a5b', green2: '#2fb37a', dgreen: '#16724a', mint: '#c3e6d4', mint2: '#e3f4ec', mint3: '#d4eddf', ink: '#0f2a1f', navy: '#25365a',
  hivis: '#e8f03a', sky: '#d3eaf2', skyTop: '#c4e2ee', steel: '#c8d2d6', steel2: '#e4eaed', steel3: '#9eacb2', steelD: '#7d8d95', steelDD: '#55656d',
  blue: '#2b4c9b', blueD: '#223d7e', blueL: '#5b7fd0', crate: '#3b63c4', crateD: '#2e4fa0', crateL: '#7d9be0',
  shadow: 'rgba(15,42,31,0.12)', red: '#ef6a4c', redD: '#c9482c', yellow: '#f5c542', orange: '#f08a3c', leaf: '#46b37e', cream: '#f6f1e1', glove: '#6cc6e8', glove2: '#4aa9cf' };

export const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
export const fillRR = (col, x, y, w, h, r = 0) => { ctx.fillStyle = col; rr(x, y, w, h, r); ctx.fill(); };
export const circ = (col, x, y, r) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fill(); };
export const ell = (col, x, y, rx, ry) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2); ctx.fill(); };
export const poly = (col, pts) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };
export const line = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
export const stroke = (col, w, cap = 'round') => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = cap; ctx.lineJoin = 'round'; };
export function txt(s, x, y, size, col, weight = 800, align = 'center', base = 'middle', ls = 0) {
  ctx.font = `${weight} ${size}px Cap`; ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = base; ctx.letterSpacing = ls + 'px';
  ctx.fillText(s, x, y); ctx.letterSpacing = '0px'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
// hard flat drop shadow of a rounded rect (offset down-right, no blur)
export const hardShadow = (x, y, w, h, r, o = 12) => fillRR('rgba(15,42,31,0.16)', x + o, y + o, w, h, r);
// pill label with text, centred at x,y
export function pill(s, x, y, size, bg, fg, padX = 30, weight = 800, shadow = true, ls = 1) {
  ctx.font = `${weight} ${size}px Cap`; ctx.letterSpacing = ls + 'px'; const w = ctx.measureText(s).width + padX * 2, h = size * 1.75; ctx.letterSpacing = '0px';
  if (shadow) fillRR('rgba(15,42,31,0.18)', x - w / 2 + 6, y - h / 2 + 7, w, h, h / 2);
  fillRR(bg, x - w / 2, y - h / 2, w, h, h / 2);
  txt(s, x + ls / 2, y + size * 0.04, size, fg, weight, 'center', 'middle', ls);
  return w;
}
export function check(x, y, r, a = 1, col = C.green2) {
  ctx.save(); ctx.globalAlpha *= a; circ('rgba(15,42,31,0.16)', x + r * .12, y + r * .14, r); circ(col, x, y, r);
  stroke('#fff', r * 0.2); ctx.beginPath(); ctx.moveTo(x - r * .42, y + r * .02); ctx.lineTo(x - r * .1, y + r * .34); ctx.lineTo(x + r * .46, y - r * .3); ctx.stroke(); ctx.restore();
}
export function sparkle(cx, cy, r, col = C.hivis) {
  const q = r; poly(col, [[cx, cy - q], [cx + q * .26, cy - q * .26], [cx + q, cy], [cx + q * .26, cy + q * .26], [cx, cy + q], [cx - q * .26, cy + q * .26], [cx - q, cy], [cx - q * .26, cy - q * .26]]);
}
export function steamPuffs(cx, baseY, t, n, rise, seed, alpha = 1) {
  for (let i = 0; i < n; i++) {
    const ph = mod(t / 3.2 + i / n + seed * 0.13, 1);
    const x = cx + Math.sin(i * 2.1 + ph * 3 + seed) * 34 + ph * 14, y = baseY - ph * rise, r = 20 + ph * 34, a = 0.95 * alpha * Math.min(1, ph * 7) * (1 - ph * ph);
    circ(`rgba(255,255,255,${a.toFixed(3)})`, x, y, r);
  }
}
// seeded prng
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// scene wipe: slanted green panels sweep across and are fully covering at t0
export function wipe(t, t0, d = 0.34) {
  const a = seg(t, t0 - d, t0), b = seg(t, t0, t0 + d); if (a <= 0 || b >= 1) return;
  const xe = lerp(-400, W + 500, ioc(a)), xs = lerp(-400, W + 500, ioc(b)), sl = 260;
  const layer = (col, o) => poly(col, [[xs - o, 0], [xe + o, 0], [xe + o - sl, H], [xs - o - sl, H]]);
  layer(C.hivis, 70 * (1 - b)); layer(C.mint, 36 * (1 - b)); layer(C.green, 0);
  ctx.save(); ctx.globalAlpha = 0.18; circ('#ffffff', (xs + xe) / 2, H / 2, 260); ctx.restore();
}
