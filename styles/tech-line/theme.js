// tech-line: cream patent-drawing sheet. The scene library still draws its flat shapes; this theme patches the two layer
// contexts so that every fill gets a light tint, an ink outline and (for shaded parts) hatching, shadows disappear,
// then composes paper + grid + sheet frame + "FIG. n" on top. Pure function of t (no randomness except seeded speckle).
import * as G from '/engine/gfx.js';
import { drawPerson } from './people.js';   // ink-outline figures (styles/tech-line/people.js)

const INK = '#1b2a27', PAPER = '#f6f0e1', OW = 2.3;           // ink colour, paper colour, outline width in device px
const hex = s => { const n = parseInt(s.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
function parse(s) {
  if (typeof s !== 'string') return null;
  if (s[0] === '#') { if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]; return [...hex(s), 1]; }
  const m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return null; const v = m[1].split(',').map(Number); return [v[0], v[1], v[2], v[3] ?? 1];
}
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l];
}
const css = (h, s, l) => `hsl(${h.toFixed(0)} ${(s * 100).toFixed(0)}% ${(l * 100).toFixed(0)}%)`;
const KEEP = { '#2b4c9b': '#2b4c9b', '#223d7e': '#2b4c9b', '#e8f03a': '#e9ee5a', '#c3cc17': '#c9d12a', '#ef6a4c': '#c2463b', '#c9482c': '#c2463b', '#1f8a5b': '#1f8a5b', '#2fb37a': '#2fb37a', '#16724a': '#1f8a5b',
  '#3b63c4': '#b9c5e4', '#2e4fa0': '#9fb0d8', '#7d9be0': '#cbd6ee', '#ffffff': '#fffdf6', '#f6f1e1': '#fffdf6' };
const cache = new Map();
// returns {fill, hatch, skip, ink} for a css colour string
function style(col) {
  let r = cache.get(col); if (r) return r;
  const p = parse(col); r = { fill: col, hatch: 0, skip: false, ink: false };
  if (!p) { cache.set(col, r); return r; }
  const [R, Gc, B, a] = p;
  if (a < 0.3) { r.skip = true; cache.set(col, r); return r; }
  const hx = '#' + [R, Gc, B].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const [h, s, l] = hsl([R, Gc, B]); r.l = l;
  if (KEEP[hx]) r.fill = KEEP[hx];
  else if (l < 0.25 && s > 0.3 && h > 200 && h < 235) { r.fill = '#939b99'; }
  else if (l < 0.2) { r.fill = INK; r.ink = true; }
  else if (s < 0.22) { r.fill = l > 0.93 ? '#fffdf6' : css(h || 150, 0.08, 0.80 + 0.17 * l); r.hatch = l < 0.62 ? 1 : 0; }
  else if (h > 200 && h < 235 && l < 0.34) { r.fill = '#a9b0ae'; r.hatch = 0; }            // navy trousers -> grey
  else if (l > 0.6) { r.fill = css(h, Math.min(0.55, s * 0.62), 0.89); }
  else if (s < 0.42 && l > 0.38) { r.fill = css(h, s * 0.8, 0.70); }                          // skin / wood mid tones
  else if (l < 0.4 && s < 0.5) { r.fill = css(h, s * 0.7, 0.82); r.hatch = 1; }                // dark glass, dark floor -> pale tint + hatch
  else r.fill = col;
  if (a < 0.999 && r.fill !== col) { const q = parse(r.fill.startsWith('hsl') ? hslToHex(r.fill) : r.fill); if (q) r.fill = `rgba(${q[0]},${q[1]},${q[2]},${a})`; }   // keep the translucency of washes / highlights
  cache.set(col, r); return r;
}
function hslToHex(c) { const m = /hsl\((\d+) (\d+)% (\d+)%\)/.exec(c); if (!m) return c; const h = +m[1], s = m[2] / 100, l = m[3] / 100, f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join(''); }

// ---- context patching -------------------------------------------------------------------------------------------
function patch(c) {
  if (c.__tl) return; c.__tl = true;
  const o = {}; for (const k of ['beginPath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'roundRect', 'rect', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo', 'fill', 'fillRect', 'stroke', 'strokeRect']) o[k] = c[k].bind(c);
  let bb = [1e9, 1e9, -1e9, -1e9];
  const add = (x, y) => { if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (x > bb[2]) bb[2] = x; if (y > bb[3]) bb[3] = y; };
  const sc = () => { const m = c.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; };
  c.beginPath = () => { bb = [1e9, 1e9, -1e9, -1e9]; o.beginPath(); };
  c.moveTo = (x, y) => { add(x, y); o.moveTo(x, y); };
  c.lineTo = (x, y) => { add(x, y); o.lineTo(x, y); };
  c.quadraticCurveTo = (a, b, x, y) => { add(a, b); add(x, y); o.quadraticCurveTo(a, b, x, y); };
  c.bezierCurveTo = (a, b, d, e, x, y) => { add(a, b); add(d, e); add(x, y); o.bezierCurveTo(a, b, d, e, x, y); };
  c.arcTo = (a, b, x, y, r) => { add(a, b); add(x, y); o.arcTo(a, b, x, y, r); };
  c.arc = (x, y, r, a0, a1, ccw) => { add(x - r, y - r); add(x + r, y + r); o.arc(x, y, r, a0, a1, ccw); };
  c.ellipse = (x, y, rx, ry, ro, a0, a1, ccw) => { const m = Math.max(rx, ry); add(x - m, y - m); add(x + m, y + m); o.ellipse(x, y, rx, ry, ro, a0, a1, ccw); };
  c.roundRect = (x, y, w, h, r) => { add(x, y); add(x + w, y + h); o.roundRect(x, y, w, h, r); };
  c.rect = (x, y, w, h) => { add(x, y); add(x + w, y + h); o.rect(x, y, w, h); };

  const rawStroke = () => Object.getPrototypeOf(c).stroke.call(c);
  const outline = (k) => { c.save(); c.lineWidth = OW / k; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round'; c.setLineDash([]); rawStroke(); c.restore(); };
  const rawFill = (...a) => Object.getPrototypeOf(c).fill.apply(c, a);

  c.fill = function (...a) {
    const fs = this.fillStyle, k = sc(), box = bb.slice();
    let st = typeof fs === 'string' ? style(fs) : { fill: '#e9f0ec', hatch: 0, skip: false, ink: false };
    if (st.skip) return;
    const w = box[2] - box[0], h = box[3] - box[1];
    if (w > 1500 && h > 300) return;                                  // whole-wall washes: paper shows through
    this.save(); this.fillStyle = st.fill; rawFill(...a); this.restore();
    const dev = Math.max(w, h) * k;
    if (st.hatch && this.canvas !== G.cvBg && dev > 130 && dev < 420 && !(w > 0 && Math.abs(w - h) < 6 && dev < 260)) { this.save(); hatchPath(this, box, k, a); this.restore(); }
    if (!st.ink && dev > 14) { this.save(); this.lineWidth = OW / k; this.strokeStyle = INK; this.lineJoin = 'round'; this.setLineDash([]); rawStroke(); this.restore(); }
  };
  function hatchPath(cc, box, k, a) {
    cc.clip(...(a[0] && typeof a[0] === 'object' ? [a[0]] : [])); cc.strokeStyle = INK; cc.globalAlpha *= (cc.canvas === G.cvBg ? 0.07 : 0.09); cc.lineWidth = 0.9 / k; cc.lineCap = 'butt'; cc.setLineDash([]);
    const g = 11 / k, [x0, y0, x1, y1] = box, h = y1 - y0, w = x1 - x0; o.beginPath();
    for (let d = -h; d < w; d += g) { o.moveTo(x0 + d, y1); o.lineTo(x0 + d + h, y0); }
    rawStroke();
  }
  c.fillRect = function (x, y, w, h) {
    const fs = this.fillStyle, k = sc(); const m = this.getTransform();
    if (Math.abs(w) > 1500) {                                            // full-width bands: wall washes vanish, floor becomes a hatched strip
      if (h >= 60 && y > 600 && typeof fs === 'string' && !style(fs).skip) {
        this.save(); this.fillStyle = 'rgba(150,120,60,0.05)'; o.fillRect(x, y, w, h); o.beginPath(); o.rect(x, y, w, h); hatchPath(this, [x, y, x + w, y + h], k, []); this.restore();
        this.save(); this.strokeStyle = INK; this.lineWidth = OW * 1.15 / k; this.lineCap = 'butt'; o.beginPath(); o.moveTo(x, y); o.lineTo(x + w, y); rawStroke(); this.restore();
      }
      return;
    }
    const st = typeof fs === 'string' ? style(fs) : { fill: '#e9f0ec', skip: false }; if (st.skip) return;
    this.save(); this.fillStyle = st.fill; o.fillRect(x, y, w, h); this.restore(); void m;
    if (!st.ink && Math.max(Math.abs(w), Math.abs(h)) * k > 14) { this.save(); this.lineWidth = OW / k; this.strokeStyle = INK; this.lineJoin = 'miter'; this.setLineDash([]); o.strokeRect(x, y, w, h); this.restore(); }
  };
  c.stroke = function (...a) {
    const ss = this.strokeStyle, lw = this.lineWidth, k = sc(), p = typeof ss === 'string' ? parse(ss) : null;
    if (p && p[3] < 0.05) return;
    if (!p) return o.stroke(...a);
    const st = style(ss), dev = lw * k;
    if (dev >= 13) {                                                   // limbs, thick bars: ink contour + light core
      this.save(); this.strokeStyle = INK; this.lineWidth = lw + 2 * OW / k; o.stroke(...a); this.strokeStyle = st.fill; this.lineWidth = lw; o.stroke(...a); this.restore();
    } else {
      this.save(); this.lineWidth = Math.max(lw, 1.8 / k);
      if (st.ink) this.strokeStyle = INK; else if ((st.l ?? 0) > 0.72 && dev < 4) { this.strokeStyle = 'rgba(27,42,39,0.2)'; this.lineWidth = 1.5 / k; }   // thin light strokes fade, thick ones (tick marks) stay else this.strokeStyle = st.fill;
      o.stroke(...a); this.restore();
    }
  };
}

patch(G.ctxBg); patch(G.ctxFg);

// ---- people: simple figures (no nets / caps, plain face) ------------------------------------------------------
globalThis.THEME_HOOKS = Object.assign(globalThis.THEME_HOOKS || {}, {
  drawPerson, labels: true,
  person(o) {
    const n = { ...o };
    if (n.headwear === 'net' || n.net) { n.headwear = 'none'; n.net = null; }
    if (n.headwear === 'cap') n.headwear = 'none';
    if (n.role === 'supervisor') n.hair = '#c5cacb';
    if (n.hairStyle === 'long' && n.headwear === 'none') n.hairStyle = 'short';
    n.cheek = 'rgba(0,0,0,0)'; n.brw = 'rgba(0,0,0,0)';
    return n;
  },
});

// ---- paper sheet (cached) ---------------------------------------------------------------------------------------
let paperCv = null;
function paper() {
  if (paperCv) return paperCv;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; const x = cv.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = PAPER; x.fillRect(0, 0, 1920, 1080);
  const g = x.createRadialGradient(960, 540, 300, 960, 540, 1150); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(150,120,70,.10)'); x.fillStyle = g; x.fillRect(0, 0, 1920, 1080);
  x.strokeStyle = 'rgba(40,90,70,.07)'; x.lineWidth = 1; x.beginPath();
  for (let i = 48; i < 1920; i += 48) { x.moveTo(i + .5, 0); x.lineTo(i + .5, 1080); } for (let j = 48; j < 1080; j += 48) { x.moveTo(0, j + .5); x.lineTo(1920, j + .5); } x.stroke();
  x.strokeStyle = 'rgba(40,90,70,.10)'; x.beginPath();
  for (let i = 240; i < 1920; i += 240) { x.moveTo(i + .5, 0); x.lineTo(i + .5, 1080); } for (let j = 240; j < 1080; j += 240) { x.moveTo(0, j + .5); x.lineTo(1920, j + .5); } x.stroke();
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(110,90,50,${0.02 + rnd() * 0.05})`; x.fillRect(rnd() * 1920, rnd() * 1080, 1 + rnd() * 1.6, 1 + rnd() * 1.6); }
  return paperCv = cv;
}
function sheetFrame(out, t) {
  out.save(); out.strokeStyle = INK; out.lineWidth = 2.4; out.strokeRect(22, 22, 1876, 1036); out.lineWidth = 0.9; out.strokeRect(30, 30, 1860, 1020);
  out.lineWidth = 1.4; out.beginPath();
  for (let i = 1; i < 8; i++) { const px = 22 + 1876 * i / 8; out.moveTo(px, 22); out.lineTo(px, 30); out.moveTo(px, 1050); out.lineTo(px, 1058); }
  for (let j = 1; j < 5; j++) { const py = 22 + 1036 * j / 5; out.moveTo(22, py); out.lineTo(30, py); out.moveTo(1890, py); out.lineTo(1898, py); }
  out.stroke();
  const sc = window.engineInfo?.scenes || []; let i = 0; sc.forEach((s, k) => { if (t >= s.t0 - 1e-6) i = k; });
  out.fillStyle = INK; out.font = '600 27px Cap'; out.textAlign = 'right'; out.textBaseline = 'alphabetic'; out.letterSpacing = '4px'; out.fillText(`FIG. ${i + 1}`, 1860, 104); out.font = '600 15px Cap'; out.letterSpacing = '3px'; out.fillText(`SHEET ${i + 1} / ${sc.length || 1}`, 1860, 150); out.letterSpacing = '0px';
  const dr = Math.min(1, Math.max(0, (t - (sc[i]?.t0 ?? 0)) / 0.6)); out.lineWidth = 1.4; out.beginPath(); out.moveTo(1860 - 270 * dr, 126); out.lineTo(1860, 126); out.stroke(); out.restore();
}

// numbered callout: circled number, thin leader with a dot on the object, caps text on a paper-coloured halo
function callouts(out, labs) {
  labs.forEach((r, idx) => {
    const k = Math.max(0, r.k); if (k <= 0.02) return; const n = r.n || idx + 1, txt = String(r.text).toUpperCase(), rad = 22;
    out.save(); out.font = '600 20px Cap'; out.letterSpacing = '2px'; const tw = out.measureText(txt).width, total = rad * 2 + 14 + tw, x0 = Math.min(1880 - total, Math.max(44, r.px - total / 2)), cx = x0 + rad, cy = r.py;
    out.translate(cx, cy); out.scale(k, k); out.translate(-cx, -cy); out.globalAlpha = Math.min(1, k * 1.5); out.strokeStyle = INK; out.fillStyle = INK; out.lineCap = 'round';
    if (r.ax != null) { const th = Math.atan2(r.ay - cy, r.ax - cx), dist = Math.hypot(r.ax - cx, r.ay - cy); if (dist > rad + 8) { out.lineWidth = 1.6; out.beginPath(); out.moveTo(cx + Math.cos(th) * rad, cy + Math.sin(th) * rad); out.lineTo(r.ax, r.ay); out.stroke(); out.beginPath(); out.arc(r.ax, r.ay, 4.5, 0, 7); out.fill(); } }
    out.fillStyle = PAPER; out.lineWidth = 2.2; out.beginPath(); out.arc(cx, cy, rad, 0, 7); out.fill(); out.stroke();
    out.fillStyle = INK; out.textAlign = 'center'; out.textBaseline = 'middle'; out.letterSpacing = '0px'; out.font = '700 24px Cap'; out.fillText(String(n), cx, cy + 1);
    out.font = '600 20px Cap'; out.letterSpacing = '2px'; out.textAlign = 'left'; out.lineJoin = 'round'; out.strokeStyle = PAPER; out.lineWidth = 7; out.strokeText(txt, cx + rad + 14, cy + 1); out.fillText(txt, cx + rad + 14, cy + 1);
    out.strokeStyle = INK; out.lineWidth = 1.3; out.beginPath(); out.moveTo(cx + rad + 12, cy + 16); out.lineTo(cx + rad + 14 + tw, cy + 16); out.stroke(); out.restore();
  });
}
export function compose({ out, bg, fg, t }) {
  out.drawImage(paper(), 0, 0); out.drawImage(bg, 0, 0); out.drawImage(fg, 0, 0); callouts(out, globalThis.THEME_FRAME?.labels || []); sheetFrame(out, t);
}
