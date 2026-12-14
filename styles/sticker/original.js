// VERBATIM drawing layer of the approved original: style-previews-3/styles/sticker-explainer-v2/index.html, lines 8-416
// (helpers, sticker maker, backdrops + peel wipe, every prop, people + poses + IK arms, place() pop-in, actor(), word stickers, clock).
// NOT redrawn. Only the surroundings changed: the original's page glue (imports, <canvas>, overlay) is replaced by the three lines below
// and the export list at the end. `ctx` is whatever canvas the theme binds with setCtx(), `T` is the frame time (setT).
const W = 1920, H = 1080, BCC = { green: '#1f8a5b', green2: '#2fb37a', ink: '#0f2a1f', white: '#ffffff', hivis: '#e8f03a', shirt: '#2b4c9b' };
let ctx = null; export const setCtx = c => { ctx = c; };
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const eo3 = x => 1 - Math.pow(1 - x, 3);
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const ramp = (t, a, b) => cl((t - a) / (b - a));
const CREAM = '#f3ead3', NAVY = '#17284f', INK = BCC.ink, STEEL = '#c3ccd0', RED = '#c8362f', WATER = '#4aa3d9', DEEP = '#0f5f44', CHAR = '#1c2b2a';
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const circ = (g, x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); };
const ell = (g, x, y, rx, ry, f) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = f; g.fill(); };
const SH = () => { ctx.shadowColor = 'rgba(8,20,30,.32)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 10; };
const NSH = () => { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; };
let T = 0;

// ---------- sticker maker (thick white die-cut border) ----------
function makeSticker(w, h, ax, ay, draw, border = 14) {
  const pad = border + 6, cw = w + 2 * pad, ch = h + 2 * pad;
  const mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
  const c0 = mk(), g = c0.getContext('2d'); g.translate(pad, pad); draw(g);
  const sil = mk(), s = sil.getContext('2d'); s.drawImage(c0, 0, 0);
  s.globalCompositeOperation = 'source-in'; s.fillStyle = '#fff'; s.fillRect(0, 0, cw, ch);
  const out = mk(), o = out.getContext('2d');
  for (const r of [border, border * .75, border * .5, border * .25]) for (let k = 0; k < 44; k++) { const a = k / 44 * Math.PI * 2; o.drawImage(sil, Math.cos(a) * r, Math.sin(a) * r); }
  o.drawImage(sil, 0, 0); o.drawImage(c0, 0, 0);
  return { c: out, ax: ax + pad, ay: ay + pad, axo: ax, ayo: ay };
}
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
function spr(st) { SH(); ctx.drawImage(st.c, -st.ax, -st.ay); NSH(); }
function place(t, o, fn) {
  const a0 = o.in ?? 0, dur = o.dur ?? .3;
  if (t < a0) return;
  const p = cl((t - a0) / dur), e = eo3(p);
  let sc = (o.sc ?? 1) * (.6 + .4 * e), rot = (o.rot ?? 0) + (o.spin ?? -.12) * (1 - e);
  let x = o.x + (o.fx ?? 0) * (1 - e), y = o.y + (o.fy ?? 0) * (1 - e), al = Math.min(1, p * 4);
  if (p >= 1 && o.wob !== 0) rot += Math.sin(t * 1.5 + (o.ph ?? 0)) * (o.wob ?? .005);
  if (o.out != null && t > o.out) {
    const q = cl((t - o.out) / (o.od ?? .32)); if (q >= 1) return;
    const ei = q * q * q, dir = o.x < 960 ? -1 : 1;
    x += (o.ox ?? dir * 1500) * ei; y += (o.oy ?? 0) * ei; rot += (o.orot ?? dir * .3) * ei; sc *= 1 - .1 * q;
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc); ctx.globalAlpha = al; fn(); ctx.restore();
}
const P = (o, fn) => place(T, o, fn);
function word(text, { size = 100, fg = INK, bg = '#fff', px = 40, py = 22, b = 14, r = 28 } = {}) {
  ctx.font = `800 ${size}px Cap`;
  const tw = ctx.measureText(text).width, bw = tw + px * 2, bh = size + py * 2;
  SH(); ctx.fillStyle = '#fff'; rr(ctx, -bw / 2 - b, -bh / 2 - b, bw + 2 * b, bh + 2 * b, r + b); ctx.fill(); NSH();
  ctx.fillStyle = bg; rr(ctx, -bw / 2, -bh / 2, bw, bh, r); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, size * .04);
}
// dynamic card with sticker border, centred at origin
function card(w, h, r, fill, b = 14) {
  SH(); ctx.fillStyle = '#fff'; rr(ctx, -w / 2 - b, -h / 2 - b, w + 2 * b, h + 2 * b, r + b); ctx.fill(); NSH();
  ctx.fillStyle = fill; rr(ctx, -w / 2, -h / 2, w, h, r); ctx.fill();
}
function discs(r, fill, b = 14) { SH(); circ(ctx, 0, 0, r + b, '#fff'); NSH(); circ(ctx, 0, 0, r, fill); }
const gshadow = w => { ctx.fillStyle = 'rgba(10,25,20,.2)'; ctx.beginPath(); ctx.ellipse(0, -6, w, 20, 0, 0, 7); ctx.fill(); };

// ---------- backgrounds with peel wipes ----------
const BGS = [
  [0, BCC.green, 'rgba(255,255,255,.07)'],
  [4.12, NAVY, 'rgba(255,255,255,.06)'],
  [7.38, CREAM, 'rgba(120,90,30,.07)'],
];
let bgc = null;
function buildBg() {
  bgc = BGS.map(([, col, dot]) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, W, H); g.fillStyle = dot;
    for (let y = 0, j = 0; y < H + 60; y += 60, j++) for (let x = (j % 2) * 30; x < W + 60; x += 60) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } return c; });
}
function drawBg(t) {
  ctx.drawImage(bgc[0], 0, 0);
  for (let k = 1; k < BGS.length; k++) {
    const p = cl((t - BGS[k][0]) / .45); if (p <= 0) continue;
    const xe = W + 260 - eio(p) * (W + 520);
    ctx.save(); ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.moveTo(xe - 16, 0); ctx.lineTo(W + 400, 0); ctx.lineTo(W + 400, H); ctx.lineTo(xe - 216, H); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.moveTo(xe, 0); ctx.lineTo(W + 400, 0); ctx.lineTo(W + 400, H); ctx.lineTo(xe - 200, H); ctx.closePath(); ctx.clip(); ctx.drawImage(bgc[k], 0, 0); ctx.restore();
  }
}

// ---------- props ----------
const star = (g, r, f) => { const k = r * .2; g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(k, -k, r, 0); g.quadraticCurveTo(k, k, 0, r); g.quadraticCurveTo(-k, k, -r, 0); g.quadraticCurveTo(-k, -k, 0, -r); g.fillStyle = f; g.fill(); };
const sparkle = () => memo('sparkle', () => makeSticker(120, 120, 60, 60, g => { g.translate(60, 60); star(g, 56, BCC.hivis); }, 12));
const plateSt = () => memo('plate', () => makeSticker(260, 124, 130, 62, g => {
  ell(g, 130, 74, 120, 46, '#9fb0b6'); ell(g, 130, 62, 120, 46, '#fafcfc');
  g.lineWidth = 9; g.strokeStyle = BCC.green; g.beginPath(); g.ellipse(130, 62, 112, 41, 0, 0, 7); g.stroke();
  ell(g, 130, 62, 76, 26, '#e3ecee'); g.lineWidth = 3; g.strokeStyle = '#c3d1d5'; g.beginPath(); g.ellipse(130, 62, 76, 26, 0, 0, 7); g.stroke();
}, 12));
const cutlerySt = () => memo('cut', () => makeSticker(300, 300, 150, 150, g => {
  g.translate(150, 150); g.save(); g.rotate(.6); g.fillStyle = '#c5ced2'; rr(g, -14, -20, 28, 150, 12); g.fill(); ell(g, 0, -80, 38, 62, '#dfe6e9'); g.restore();
  g.save(); g.rotate(-.6); g.fillStyle = '#c5ced2'; rr(g, -14, -10, 28, 140, 12); g.fill(); rr(g, -40, -120, 80, 80, 12); g.fill();
  for (let i = -1; i <= 1; i++) { rr(g, i * 26 - 8, -140, 16, 80, 8); g.fill(); } g.restore();
}, 14));
const cloud = () => memo('cloud', () => makeSticker(220, 140, 110, 70, g => { for (const [x, y, r] of [[70, 82, 52], [120, 64, 60], [162, 90, 44], [104, 96, 50]]) circ(g, x, y, r, '#f6fafb'); }, 10));
const arrowSt = () => memo('arrow', () => makeSticker(90, 110, 45, 108, g => { g.fillStyle = BCC.hivis; rr(g, 25, 0, 40, 60, 12); g.fill(); g.beginPath(); g.moveTo(0, 54); g.lineTo(90, 54); g.lineTo(45, 108); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = BCC.hivis; g.stroke(); g.fill(); }, 14));
function dishwasher() {
  return memo('dw', () => makeSticker(460, 590, 230, 590, g => {
    g.fillStyle = '#4a5559'; rr(g, 40, 566, 72, 24, 6); g.fill(); rr(g, 348, 566, 72, 24, 6); g.fill();
    g.save(); rr(g, 0, 0, 460, 578, 38); g.clip(); g.fillStyle = STEEL; g.fillRect(0, 0, 460, 578); g.fillStyle = '#dde4e7'; g.fillRect(0, 0, 110, 578); g.fillStyle = '#a8b4b9'; g.fillRect(410, 0, 50, 578); g.restore();
    g.fillStyle = '#8f9ea4'; rr(g, 24, 22, 412, 130, 22); g.fill();
    g.fillStyle = '#0e1f17'; rr(g, 46, 42, 176, 90, 14); g.fill();
    circ(g, 294, 88, 32, '#dbe3e6'); circ(g, 294, 88, 22, '#c0cbcf'); g.fillStyle = '#6d7b80'; rr(g, 291, 62, 6, 26, 3); g.fill();
    circ(g, 378, 66, 14, BCC.green2); circ(g, 378, 112, 14, RED);
    g.fillStyle = '#a7b3b8'; rr(g, 30, 176, 400, 364, 26); g.fill();
    g.fillStyle = '#223a47'; rr(g, 60, 214, 340, 290, 18); g.fill();
    g.fillStyle = '#eef2f3'; rr(g, 120, 186, 220, 20, 10); g.fill();
  }, 16));
}
// live part of the dishwasher: display, window content. coordinates in sticker content space
function dwLive({ disp = '', col = '#3df08b', water = 0, load = 0 } = {}) {
  ctx.save(); ctx.translate(-230, -590);
  ctx.fillStyle = '#0e1f17'; rr(ctx, 46, 42, 176, 90, 14); ctx.fill();
  if (disp) { ctx.fillStyle = col; ctx.font = `800 ${disp.length > 2 ? 58 : 64}px Cap`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(disp, 134, 90); }
  ctx.save(); rr(ctx, 60, 214, 340, 290, 18); ctx.clip();
  ctx.fillStyle = '#223a47'; ctx.fillRect(60, 214, 340, 290);
  if (load > 0) { ctx.globalAlpha = load; for (let i = 0; i < 6; i++) ell(ctx, 110 + i * 48, 430, 16, 56, 'rgba(250,252,252,.92)'); ctx.fillStyle = '#6d7b80'; ctx.fillRect(70, 478, 320, 10); ctx.globalAlpha = 1; }
  if (water > 0) { const yy = 504 - water * 262; ctx.fillStyle = 'rgba(74,163,217,.78)'; ctx.fillRect(60, yy, 340, 504 - yy); ctx.fillStyle = 'rgba(190,230,250,.85)'; ctx.fillRect(60, yy, 340, 8); }
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.moveTo(60, 214); ctx.lineTo(190, 214); ctx.lineTo(60, 400); ctx.fill(); ctx.beginPath(); ctx.moveTo(230, 214); ctx.lineTo(290, 214); ctx.lineTo(110, 504); ctx.lineTo(60, 504); ctx.lineTo(60, 480); ctx.fill();
  ctx.restore(); ctx.restore();
}
const door = open => memo('door' + open, () => makeSticker(340, 560, 170, 560, g => {
  g.fillStyle = '#7f8c90'; rr(g, 0, 0, 340, 560, 20); g.fill();
  if (open) { g.fillStyle = '#d6f0dc'; rr(g, 22, 22, 296, 538, 8); g.fill(); g.fillStyle = '#8fd0a0'; g.fillRect(22, 440, 296, 120); circ(g, 220, 330, 70, '#6bbd80'); circ(g, 190, 360, 55, '#58aa6e'); g.fillStyle = '#7a5a3a'; g.fillRect(212, 380, 14, 70);
    g.fillStyle = '#b4c0c4'; g.beginPath(); g.moveTo(22, 22); g.lineTo(110, 52); g.lineTo(110, 560); g.lineTo(22, 560); g.closePath(); g.fill(); }
  else { g.fillStyle = '#e2e8ea'; rr(g, 22, 22, 296, 538, 8); g.fill(); g.fillStyle = '#cdd6d9'; rr(g, 50, 60, 240, 150, 10); g.fill(); g.fillStyle = '#9fd0e0'; rr(g, 62, 72, 216, 126, 6); g.fill();
    g.fillStyle = '#7f8c90'; rr(g, 50, 300, 240, 26, 13); g.fill(); g.fillStyle = '#a9b5b9'; g.fillRect(22, 500, 296, 6); }
}, 14));
const exitSign = () => memo('sign', () => makeSticker(520, 130, 260, 65, g => {
  g.fillStyle = '#1b9b5f'; rr(g, 0, 0, 520, 130, 22); g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5; rr(g, 8, 8, 504, 114, 16); g.stroke();
  g.fillStyle = '#fff'; g.font = '800 44px Cap'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NØDUTGANG', 322, 67);
  g.save(); g.translate(78, 66); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 10;
  circ(g, 6, -34, 11, '#fff'); g.beginPath(); g.moveTo(2, -20); g.lineTo(-8, 8); g.lineTo(-28, 14); g.moveTo(-8, 8); g.lineTo(6, 20); g.lineTo(4, 40); g.moveTo(2, -20); g.lineTo(26, -4); g.moveTo(-2, -16); g.lineTo(-24, -28); g.stroke(); g.restore();
}, 12));
const strip = () => memo('strip', () => makeSticker(1200, 34, 600, 17, g => {
  g.fillStyle = BCC.hivis; rr(g, 0, 0, 1200, 34, 17); g.fill(); g.fillStyle = INK; g.save(); rr(g, 0, 0, 1200, 34, 17); g.clip();
  for (let x = -10; x < 1220; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 24, 0); g.lineTo(x + 50, 17); g.lineTo(x + 24, 34); g.lineTo(x, 34); g.lineTo(x + 26, 17); g.closePath(); g.fill(); } g.restore();
}, 10));
const tick = () => memo('tick', () => makeSticker(110, 110, 55, 55, g => { circ(g, 55, 55, 52, '#1b9b5f'); g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(30, 58); g.lineTo(48, 76); g.lineTo(82, 36); g.stroke(); }, 10));
const table = () => memo('table', () => makeSticker(360, 330, 180, 330, g => {
  g.fillStyle = STEEL; rr(g, 0, 90, 360, 40, 12); g.fill(); g.fillStyle = '#e9eff1'; rr(g, 0, 90, 360, 14, 8); g.fill();
  g.fillStyle = '#8b989d'; rr(g, 20, 130, 20, 200, 6); g.fill(); rr(g, 320, 130, 20, 200, 6); g.fill(); g.fillStyle = '#aeb9bd'; rr(g, 20, 250, 320, 16, 6); g.fill();
  for (let i = 0; i < 4; i++) { rr(g, 40, 70 - i * 20, 150, 22, 9); g.fillStyle = i % 2 ? '#f0f4f5' : '#ffffff'; g.fill(); g.strokeStyle = '#cfd9dc'; g.lineWidth = 3; g.stroke(); }
  g.fillStyle = '#2b9fd8'; rr(g, 220, 30, 110, 62, 10); g.fill(); g.fillStyle = '#e7f4fb'; rr(g, 236, 42, 78, 18, 6); g.fill(); g.fillStyle = '#fff'; g.font = '800 15px Cap'; g.textAlign = 'center'; g.fillText('', 275, 54);
  for (let i = 0; i < 3; i++) { g.save(); g.translate(250 + i * 28, 18); g.rotate(-.3 + i * .25); rr(g, -9, -30, 18, 46, 9); g.fillStyle = '#4aa3d9'; g.fill(); g.restore(); }
}, 14));
function crateG(g, x, y, dirty, rot = 0, s = 1) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  for (let i = 0; i < 6; i++) { const px = -92 + i * 37; ell(g, px, -34, 17, 66, '#f8fbfb'); g.lineWidth = 7; g.strokeStyle = BCC.green; g.beginPath(); g.ellipse(px, -34, 14, 62, 0, 0, 7); g.stroke();
    if (dirty) { circ(g, px, -20 + (i % 3) * 14, 9, i % 2 ? '#8a5a2b' : '#c9741f'); circ(g, px + 2, -52 + (i % 2) * 20, 7, '#4fae5a'); if (i % 3 == 0) circ(g, px, 0, 8, RED); } }
  g.fillStyle = '#2a64b5'; rr(g, -128, -8, 256, 124, 16); g.fill(); g.fillStyle = '#3f80d2'; rr(g, -128, -8, 256, 30, [16, 16, 0, 0]); g.fill();
  g.fillStyle = '#1d4c91'; for (let i = 0; i < 5; i++) rr(g, -104 + i * 44, 44, 30, 54, 8), g.fill();
  g.fillStyle = '#1d4c91'; rr(g, -70, 14, 140, 18, 9); g.fill();
  g.restore();
}
const crate = (dirty) => memo('crate' + dirty, () => makeSticker(280, 190, 140, 150, g => crateG(g, 140, 90, dirty), 14));
const matSt = (col, key) => memo('mat' + key, () => makeSticker(660, 150, 330, 75, g => {
  g.fillStyle = '#fbfdfc'; rr(g, 0, 0, 660, 150, 26); g.fill();
  g.fillStyle = key === 'r' ? 'rgba(200,54,47,.10)' : 'rgba(31,138,91,.10)'; rr(g, 0, 0, 660, 150, 26); g.fill();
  g.lineWidth = 11; g.strokeStyle = col; g.setLineDash([34, 20]); rr(g, 12, 12, 636, 126, 18); g.stroke();
}, 10));
const basketSt = () => memo('basket', () => makeSticker(260, 150, 130, 75, g => {
  // glasses and cups behind
  g.fillStyle = 'rgba(140,200,235,.9)'; rr(g, 40, 0, 40, 84, 8); g.fill(); rr(g, 176, 6, 40, 80, 8); g.fill(); g.fillStyle = '#fff'; rr(g, 96, 22, 50, 62, 10); g.fill(); rr(g, 140, 20, 14, 30, 7); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke();
  for (let i = 0; i < 5; i++) { g.strokeStyle = '#c5ced2'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(34 + i * 48, 90); g.lineTo(46 + i * 44, 18 + (i % 2) * 14); g.stroke(); ell(g, 46 + i * 44, 14 + (i % 2) * 14, 11, 18, '#dfe6e9'); }
  g.fillStyle = '#8d9aa0'; rr(g, 0, 70, 260, 80, 14); g.fill(); g.strokeStyle = '#c5ced2'; g.lineWidth = 5; for (let x = 24; x < 260; x += 34) { g.beginPath(); g.moveTo(x, 80); g.lineTo(x, 142); g.stroke(); }
}, 12));
const kitSt = () => memo('kit', () => makeSticker(240, 190, 120, 95, g => {
  g.strokeStyle = '#d9e0e2'; g.lineWidth = 14; g.beginPath(); g.moveTo(70, 44); g.lineTo(70, 18); g.quadraticCurveTo(120, -6, 170, 18); g.lineTo(170, 44); g.stroke();
  g.fillStyle = '#fff'; rr(g, 0, 40, 240, 150, 22); g.fill(); g.fillStyle = '#e9efef'; rr(g, 0, 40, 240, 26, [22, 22, 0, 0]); g.fill();
  g.fillStyle = '#1b9b5f'; rr(g, 98, 76, 44, 96, 8); g.fill(); rr(g, 72, 102, 96, 44, 8); g.fill(); g.fillStyle = '#c9d3d5'; rr(g, 108, 40, 24, 16, 5); g.fill();
}, 12));
const crossSt = () => memo('cross', () => makeSticker(480, 480, 240, 240, g => {
  g.fillStyle = '#1b9b5f'; rr(g, 0, 0, 480, 480, 70); g.fill(); g.fillStyle = '#fff'; rr(g, 170, 70, 140, 340, 24); g.fill(); rr(g, 70, 170, 340, 140, 24); g.fill();
}, 22));
const bellSt = () => memo('bell', () => makeSticker(300, 320, 150, 160, g => {
  g.fillStyle = '#e8a21f'; g.beginPath(); g.moveTo(40, 230); g.quadraticCurveTo(50, 80, 150, 50); g.quadraticCurveTo(250, 80, 260, 230); g.lineTo(285, 255); g.lineTo(15, 255); g.closePath(); g.fill();
  g.fillStyle = '#f5c04a'; g.beginPath(); g.moveTo(76, 220); g.quadraticCurveTo(84, 110, 150, 80); g.quadraticCurveTo(110, 120, 108, 220); g.fill();
  g.fillStyle = '#b87a10'; rr(g, 120, 24, 60, 34, 14); g.fill(); circ(g, 150, 274, 28, '#b87a10');
}, 14));
const shieldSt = () => memo('shield', () => makeSticker(220, 260, 110, 130, g => {
  g.fillStyle = BCC.green; g.beginPath(); g.moveTo(110, 0); g.lineTo(220, 40); g.quadraticCurveTo(220, 190, 110, 260); g.quadraticCurveTo(0, 190, 0, 40); g.closePath(); g.fill();
  g.fillStyle = '#fff'; rr(g, 92, 62, 36, 110, 7); g.fill(); rr(g, 55, 98, 110, 36, 7); g.fill();
}, 14));
const docSt = () => memo('doc', () => makeSticker(340, 440, 170, 220, g => {
  g.fillStyle = '#fff'; rr(g, 0, 0, 340, 440, 22); g.fill(); g.fillStyle = BCC.hivis; g.beginPath(); g.moveTo(170, 40); g.lineTo(240, 160); g.lineTo(100, 160); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = BCC.hivis; g.stroke(); g.fill();
  g.fillStyle = INK; rr(g, 160, 78, 20, 48, 6); g.fill(); circ(g, 170, 142, 9, INK);
  g.fillStyle = '#c9d3d5'; for (let i = 0; i < 5; i++) { rr(g, 40, 210 + i * 40, i === 4 ? 150 : 260, 18, 9); g.fill(); }
}, 14));
const planeSt = () => memo('plane', () => makeSticker(140, 110, 70, 55, g => {
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 50); g.lineTo(140, 0); g.lineTo(96, 110); g.lineTo(66, 70); g.closePath(); g.fill(); g.fillStyle = '#dbe5e8'; g.beginPath(); g.moveTo(66, 70); g.lineTo(140, 0); g.lineTo(72, 96); g.closePath(); g.fill();
}, 12));
const faucetSt = () => memo('faucet', () => makeSticker(220, 330, 140, 330, g => {
  g.fillStyle = '#9aa7ac'; rr(g, 110, 0, 50, 220, 10); g.fill(); g.fillStyle = '#b6c1c5'; rr(g, 118, 0, 14, 220, 6); g.fill();
  g.fillStyle = '#8f9ea4'; g.beginPath(); g.moveTo(110, 190); g.lineTo(160, 190); g.lineTo(160, 280); g.lineTo(200, 280); g.lineTo(200, 330); g.lineTo(110, 330); g.closePath(); g.fill();
  g.fillStyle = '#d9433a'; circ(g, 200 - 20, 248, 14, '#d9433a');
}, 12));
const bucketSt = () => memo('bucket', () => makeSticker(220, 190, 110, 190, g => {
  g.fillStyle = '#e8a21f'; g.beginPath(); g.moveTo(0, 20); g.lineTo(220, 20); g.lineTo(190, 190); g.lineTo(30, 190); g.closePath(); g.fill(); g.fillStyle = '#f5c04a'; g.fillRect(20, 20, 40, 160);
  g.strokeStyle = '#8d9aa0'; g.lineWidth = 8; g.beginPath(); g.arc(110, 20, 90, Math.PI, 0); g.stroke();
}, 12));
const shelfUnit = () => memo('shelfU', () => makeSticker(300, 520, 150, 520, g => {
  g.fillStyle = '#8b989d'; rr(g, 0, 0, 22, 520, 6); g.fill(); rr(g, 278, 0, 22, 520, 6); g.fill();
  for (const y of [150, 330, 510]) { g.fillStyle = '#aeb9bd'; rr(g, 0, y - 18, 300, 22, 8); g.fill(); }
  crateG(g, 150, 396, false, 0, .9); crateG(g, 150, 216, true, 0, .9);
}, 14));
const shelfWall = () => memo('shelfW', () => makeSticker(380, 190, 190, 95, g => {
  g.fillStyle = '#b98b55'; rr(g, 0, 130, 380, 40, 12); g.fill(); g.fillStyle = '#d9ad74'; rr(g, 0, 130, 380, 14, 8); g.fill();
  g.fillStyle = '#7f8c90'; g.beginPath(); g.moveTo(30, 170); g.lineTo(30, 190); g.lineTo(70, 170); g.fill(); g.beginPath(); g.moveTo(350, 170); g.lineTo(350, 190); g.lineTo(310, 170); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#fff'; g.setLineDash([14, 10]); for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(70 + i * 120, 132, 52, 15, 0, 0, 7); g.stroke(); }
}, 12));
const badge = kind => memo('badge' + kind, () => makeSticker(130, 130, 65, 65, g => {
  const cols = { plate: BCC.green, crate: '#2a64b5', cloth: '#7a4fb0', shelf: '#c9741f' };
  circ(g, 65, 65, 62, cols[kind]);
  if (kind === 'plate') { ell(g, 65, 70, 40, 18, '#9fb0b6'); ell(g, 65, 62, 40, 18, '#fff'); ell(g, 65, 62, 24, 10, '#dfe9eb'); g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(34, 36); g.lineTo(65, 22); g.lineTo(96, 36); g.stroke(); }
  if (kind === 'crate') { g.fillStyle = '#fff'; rr(g, 28, 54, 74, 44, 8); g.fill(); g.fillStyle = '#2a64b5'; for (let i = 0; i < 3; i++) rr(g, 38 + i * 22, 64, 14, 24, 4), g.fill(); for (let i = 0; i < 4; i++) { ell(g, 40 + i * 17, 44, 6, 20, '#fff'); } }
  if (kind === 'cloth') { g.fillStyle = BCC.hivis; rr(g, 30, 52, 70, 42, 14); g.fill(); for (const [x, y, r] of [[40, 36, 10], [64, 28, 8], [88, 40, 11]]) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } }
  if (kind === 'shelf') { g.fillStyle = '#fff'; rr(g, 26, 82, 78, 10, 5); g.fill(); for (let i = 0; i < 3; i++) ell(g, 44 + i * 22, 62, 8, 20, '#fff'); }
}, 11));
const circArrows = () => memo('circarr', () => makeSticker(150, 150, 75, 75, g => {
  circ(g, 75, 75, 70, BCC.hivis); g.strokeStyle = INK; g.lineWidth = 14; g.lineCap = 'round';
  g.beginPath(); g.arc(75, 75, 38, -.4, 3.5); g.stroke(); g.beginPath(); g.arc(75, 75, 38, 2.74, 6.3 - .4 * 0); g.stroke();
  g.fillStyle = INK; for (const [a, d] of [[3.5, 1], [-.4 + 3.14, 1]]) { const x = 75 + Math.cos(a) * 38, y = 75 + Math.sin(a) * 38; g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.beginPath(); g.moveTo(-17, 4); g.lineTo(17, 4); g.lineTo(0, -22); g.closePath(); g.fill(); g.restore(); }
}, 12));
const warnSt = () => memo('warn', () => makeSticker(130, 120, 65, 60, g => { g.fillStyle = BCC.hivis; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = BCC.hivis; g.beginPath(); g.moveTo(65, 10); g.lineTo(122, 108); g.lineTo(8, 108); g.closePath(); g.stroke(); g.fill(); g.fillStyle = INK; rr(g, 57, 44, 16, 36, 6); g.fill(); circ(g, 65, 94, 8, INK); }, 10));

// ---------- people ----------
const PEOPLE = {
  A: { skin: '#f2c9a0', hair: '#8a5a2b', glasses: 1, shirt: '#e0793a', pants: '#34507a' },
  B: { skin: '#8d5a3b', hair: '#1c1a1a', beard: 1, shirt: '#e3b43a', pants: '#4a3f36' },
  C: { skin: '#c98f62', hair: '#3b2a20', shirt: '#c85561', pants: '#2d3b55', pack: 1 },
  D: { skin: '#e8b48a', hair: '#c9a24a', long: 1, shirt: '#8b73c6', pants: '#566069' },
  S: { skin: '#f0c29a', hair: '#5b3a22', vest: 1 },
};
const POSE = {
  idle: { L: [-146, 446], R: [146, 446] },
  idleL: { L: [-146, 446], R: [146, 446], look: -1 }, idleR: { L: [-146, 446], R: [146, 446], look: 1 },
  walk: { L: [-140, 440], R: [140, 440], look: 1 },
  pointR: { L: [-146, 446], R: [340, 290], point: 'R', look: 1 },
  pointRu: { L: [-146, 446], R: [300, 170], point: 'R', look: 1 },
  pointL: { L: [-340, 290], R: [146, 446], point: 'L', look: -1 },
  carryCD: { L: [-84, 350], R: [84, 350], hold: { t: 'crateD', at: 'both', dy: 6 } },
  carryCC: { L: [-84, 350], R: [84, 350], hold: { t: 'crateC', at: 'both', dy: 6 } },
  carryBask: { L: [-84, 350], R: [84, 350], hold: { t: 'basket', at: 'both', dy: -6 }, look: 1 },
  apronOut: { L: [-84, 345], R: [84, 345], hold: { t: 'apron', at: 'both', dy: 0 }, look: 1 },
  phoneR: { L: [-146, 446], R: [86, 330], hold: { t: 'phone', at: 'R', rot: -.12, dy: -30 }, look: 0 },
  phoneEar: { L: [-146, 446], R: [100, 176], hold: { t: 'phone', at: 'R', rot: .12, dy: -10 } },
  phoneUp: { L: [-146, 446], R: [200, 214], hold: { t: 'phone', at: 'R', rot: -.5, dy: -20 }, look: -1 },
  reachR: { L: [-146, 446], R: [230, 300], look: 1 },
  wipeR: { L: [-146, 446], R: [210, 330], look: 1 },
  broom: { L: [-34, 430], R: [40, 380], hold: { t: 'broom', at: 'both', rot: .12 } },
  dry: { L: [-70, 338], R: [70, 344], hold: { t: 'plate', at: 'both', dy: -6 } },
  placeUp: { L: [-146, 446], R: [214, 190], hold: { t: 'plate1', at: 'R', dy: -14 }, look: 1 },
  stop: { L: [-146, 446], R: [150, 130], palm: 'R' },
  chin: { L: [-146, 446], R: [64, 218], look: 1 },
  kit: { L: [-80, 350], R: [80, 350], hold: { t: 'kit', at: 'both', dy: 10 } },
  cardsR: { L: [-146, 446], R: [96, 350], hold: { t: 'cards', at: 'R', dy: -34 }, look: 1 },
  cardsRL: { L: [-146, 446], R: [96, 350], hold: { t: 'cards', at: 'R', dy: -34 }, look: -1 },
  greetCards: { L: [-146, 446], R: [150, 250], palm: 'R', look: -1 },
  checkL: { L: [-300, 300], R: [96, 350], hold: { t: 'cards', at: 'R', dy: -34 }, point: 'L', look: -1 },
  reachD: { L: [-146, 446], R: [250, 420], look: 1 },
  greetL: { L: [-150, 270], R: [96, 350], hold: { t: 'cards', at: 'R', dy: -34 }, palm: 'L', look: -1 },
  holdCrateOnShelf: { L: [-84, 350], R: [84, 350], hold: { t: 'crateC', at: 'both', dy: 6 } },
};
function ik(sx, sy, tx, ty, side) {
  const L1 = 108, L2 = 100; let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy); const dm = L1 + L2 - 3;
  if (d > dm) { dx *= dm / d; dy *= dm / d; d = dm; } if (d < 40) { dx *= 40 / d; dy *= 40 / d; d = 40; }
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), ux = dx / d, uy = dy / d, px = -uy, py = ux;
  const e1 = [sx + ux * a + px * h, sy + uy * a + py * h], e2 = [sx + ux * a - px * h, sy + uy * a - py * h];
  const s = e => e[1] * .8 + side * (e[0] - sx) * .6; const e = s(e1) > s(e2) ? e1 : e2;
  return { e, h: [sx + dx, sy + dy] };
}
function item(g, t, x, y, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  if (t === 'crateD' || t === 'crateC') crateG(g, 0, -34, t === 'crateD', 0, .85);
  else if (t === 'basket') { g.translate(-130, -90); g.scale(1, 1); const st = basketSt(); g.drawImage(st.c, -st.ax + 130, -st.ay + 75 + 8); }
  else if (t === 'phone') { g.fillStyle = '#16202b'; rr(g, -36, -66, 72, 132, 13); g.fill(); g.fillStyle = '#d7ecff'; rr(g, -30, -58, 60, 116, 8); g.fill(); g.fillStyle = BCC.green; rr(g, -30, -58, 60, 18, [8, 8, 0, 0]); g.fill(); g.fillStyle = '#9fb7c9'; for (let i = 0; i < 3; i++) rr(g, -22, -26 + i * 24, 44, 12, 4), g.fill(); }
  else if (t === 'cards') { for (let i = 0; i < 3; i++) { g.save(); g.translate(i * 7 - 7, -i * 4); g.rotate(-.1 + i * .08); g.fillStyle = '#fff'; g.strokeStyle = '#c3d1d5'; g.lineWidth = 3; rr(g, -32, -92, 64, 100, 8); g.fill(); g.stroke(); g.fillStyle = BCC.green; rr(g, -32, -62, 64, 18, 0); g.fill(); circ(g, 0, -76, 5, '#c3d1d5'); g.restore(); }
    g.strokeStyle = BCC.green; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-8, -94); g.quadraticCurveTo(-40, -150, 0, -160); g.quadraticCurveTo(40, -150, 8, -94); g.stroke(); }
  else if (t === 'kit') { const st = kitSt(); g.drawImage(st.c, -st.ax + 120 - 0, -st.ay + 95 - 0 - 60); }
  else if (t === 'apron') { g.fillStyle = '#fff'; rr(g, -100, -34, 200, 70, 14); g.fill(); g.strokeStyle = '#cfd9dc'; g.lineWidth = 4; g.stroke(); g.beginPath(); g.moveTo(-100, 0); g.lineTo(100, 0); g.stroke(); g.fillStyle = '#f0f4f5'; rr(g, -92, -62, 184, 34, 12); g.fill(); g.stroke(); g.fillStyle = '#4aa3d9'; rr(g, -40, 6, 80, 22, 8); g.fill(); }
  else if (t === 'plate' || t === 'plate1') { ell(g, 0, 8, 96, 34, '#9fb0b6'); ell(g, 0, 0, 96, 34, '#fafcfc'); g.lineWidth = 8; g.strokeStyle = BCC.green; g.beginPath(); g.ellipse(0, 0, 88, 30, 0, 0, 7); g.stroke(); ell(g, 0, 0, 56, 18, '#e3ecee'); }
  else if (t === 'broom') { g.fillStyle = '#b98b55'; rr(g, -7, -250, 14, 590, 7); g.fill(); g.fillStyle = '#e8a21f'; g.beginPath(); g.moveTo(-18, 330); g.lineTo(18, 330); g.lineTo(70, 395); g.lineTo(-70, 395); g.closePath(); g.fill(); g.fillStyle = '#c0831a'; for (let i = -3; i <= 3; i++) { g.fillRect(i * 20 - 3, 365, 6, 28); } }
  g.restore();
}
function drawPerson(g, o, p, apron, glove) {
  const cx = 260, skin = o.skin, shirt = o.shirt || BCC.shirt, pants = o.pants || '#3a4452';
  const legs = p.legs || 'S';
  const leg = (x0, x1, y1) => { g.lineCap = 'round'; g.strokeStyle = pants; g.lineWidth = 86; g.beginPath(); g.moveTo(cx + x0, 470); g.lineTo(cx + x1, y1 - 30); g.stroke(); ell(g, cx + x1 + (x1 < x0 ? -8 : 8), y1, 58, 24, '#1b222c'); };
  if (legs === 'S') { leg(-44, -52, 786); leg(44, 52, 786); }
  else if (legs === 'A') { leg(-44, -76, 786); leg(44, 62, 736); }
  else { leg(-44, -62, 736); leg(44, 76, 786); }
  if (o.long) { g.fillStyle = o.hair; rr(g, cx - 92, 56, 184, 220, 76); g.fill(); }
  if (o.pack) { g.fillStyle = '#2f5d4a'; rr(g, cx - 100, 214, 200 + 64, 230, 40); g.fill(); g.fillStyle = '#3d7560'; rr(g, cx + 96, 300, 56, 90, 16); g.fill(); }
  g.fillStyle = skin; g.fillRect(cx - 30, 176, 60, 70);
  g.fillStyle = shirt; rr(g, cx - 122, 212, 244, 272, [74, 74, 14, 14]); g.fill();
  g.fillStyle = skin; g.beginPath(); g.moveTo(cx - 36, 210); g.lineTo(cx + 36, 210); g.lineTo(cx, 262); g.closePath(); g.fill();
  if (o.vest) {
    g.fillStyle = BCC.hivis; rr(g, cx - 116, 218, 232, 262, [68, 68, 10, 10]); g.fill();
    g.fillStyle = shirt; g.beginPath(); g.moveTo(cx - 46, 216); g.lineTo(cx + 46, 216); g.lineTo(cx, 304); g.closePath(); g.fill();
    g.fillStyle = skin; g.beginPath(); g.moveTo(cx - 32, 212); g.lineTo(cx + 32, 212); g.lineTo(cx, 266); g.closePath(); g.fill();
    g.fillStyle = '#e3e9ec'; g.beginPath(); g.moveTo(cx - 100, 232); g.lineTo(cx - 76, 232); g.lineTo(cx - 26, 480); g.lineTo(cx - 50, 480); g.fill();
    g.beginPath(); g.moveTo(cx + 100, 232); g.lineTo(cx + 76, 232); g.lineTo(cx + 26, 480); g.lineTo(cx + 50, 480); g.fill(); g.fillRect(cx - 116, 392, 232, 22);
  } else if (!apron && !o.shirt) { g.fillStyle = '#fff'; g.font = '800 30px Cap'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BCC', cx - 62, 300); }
  if (o.pack) { g.strokeStyle = '#244a3a'; g.lineWidth = 22; g.lineCap = 'butt'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx + d * 70, 214); g.lineTo(cx + d * 78, 430); g.stroke(); } }
  if (apron) {
    g.fillStyle = '#f9fbfb'; g.strokeStyle = '#cbd6d9'; g.lineWidth = 4;
    if (o.vest) { rr(g, cx - 118, 424, 236, 242, [8, 8, 30, 30]); g.fill(); g.stroke(); g.fillStyle = '#e8eef0'; rr(g, cx - 118, 424, 236, 24, 8); g.fill(); }
    else { g.beginPath(); g.moveTo(cx - 62, 236); g.lineTo(cx + 62, 236); g.lineTo(cx + 80, 410); g.lineTo(cx + 116, 424); g.lineTo(cx + 118, 640); g.quadraticCurveTo(cx + 118, 666, cx + 92, 666); g.lineTo(cx - 92, 666); g.quadraticCurveTo(cx - 118, 666, cx - 118, 640); g.lineTo(cx - 116, 424); g.lineTo(cx - 80, 410); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#d7e1e4'; g.lineWidth = 10; g.beginPath(); g.moveTo(cx - 58, 238); g.lineTo(cx - 24, 206); g.moveTo(cx + 58, 238); g.lineTo(cx + 24, 206); g.stroke(); }
    g.strokeStyle = '#cbd6d9'; g.lineWidth = 4; rr(g, cx - 60, 520, 120, 72, 10); g.stroke();
  }
  // arms
  const S = { L: [cx - 112, 254], R: [cx + 112, 254] };
  const hands = {};
  for (const side of ['L', 'R']) {
    const sd = side === 'L' ? -1 : 1, tgt = p[side] || POSE.idle[side];
    const { e, h } = ik(S[side][0], S[side][1], cx + tgt[0], tgt[1], sd); hands[side] = h;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = shirt; g.lineWidth = 60; g.beginPath(); g.moveTo(S[side][0], S[side][1]); g.lineTo(e[0], e[1]); g.stroke();
    g.strokeStyle = skin; g.lineWidth = 40; g.beginPath(); g.moveTo(e[0], e[1]); g.lineTo(h[0], h[1]); g.stroke();
    if (glove) { g.strokeStyle = '#2f8fc9'; g.lineWidth = 46; const ux = h[0] - e[0], uy = h[1] - e[1], dl = Math.hypot(ux, uy); g.beginPath(); g.moveTo(h[0] - ux / dl * 34, h[1] - uy / dl * 34); g.lineTo(h[0] - ux / dl * 24, h[1] - uy / dl * 24); g.stroke(); }
    g.save(); g.fillStyle = shirt; g.beginPath(); g.arc(S[side][0], S[side][1], 30, 0, 7); g.fill(); g.restore();
  }
  for (const hd of [].concat(p.hold || [])) {
    let x, y;
    if (hd.at === 'both') { x = (hands.L[0] + hands.R[0]) / 2; y = (hands.L[1] + hands.R[1]) / 2; } else { x = hands[hd.at][0]; y = hands[hd.at][1]; }
    item(g, hd.t, x + (hd.dx || 0), y + (hd.dy || 0), hd.rot || 0);
  }
  for (const side of ['L', 'R']) {
    const [hx, hy] = hands[side];
    if (glove) { circ(g, hx, hy, 34, '#2f8fc9'); circ(g, hx - 8, hy - 10, 10, 'rgba(255,255,255,.35)'); }
    else if (p.palm === side) circ(g, hx, hy, 42, skin);
    else circ(g, hx, hy, 30, skin);
    if (p.point === side) { g.fillStyle = glove ? '#2f8fc9' : skin; const d = side === 'L' ? -1 : 1; g.save(); g.translate(hx, hy); g.rotate(Math.atan2(hands[side][1] - 254, d * (hands[side][0] - S[side][0])) * 0); g.beginPath(); g.roundRect(d > 0 ? 6 : -58, -12, 52, 24, 12); g.fill(); g.restore(); }
  }
  // head
  if (!o.long) circ(g, cx, 118, 84, o.hair);
  circ(g, cx - 77, 140, 17, skin); circ(g, cx + 77, 140, 17, skin); circ(g, cx, 130, 78, skin);
  g.save(); g.beginPath(); g.arc(cx, 130, 78, 0, 7); g.clip();
  g.fillStyle = o.hair; g.beginPath(); g.ellipse(cx, 70, 84, 40, 0, 0, 7); g.fill();
  if (o.beard) { g.fillStyle = o.hair; g.fillRect(cx - 90, 156, 180, 80); ell(g, cx, 168, 34, 19, skin); }
  g.restore();
  if (o.net) {
  const net = o.net, na = .94;
  g.save(); g.globalAlpha = na; g.fillStyle = net; g.beginPath(); g.ellipse(cx, 98, 88, 64, 0, Math.PI, 0); g.lineTo(cx + 88, 100); g.ellipse(cx, 100, 88, 20, 0, 0, Math.PI); g.closePath(); g.fill(); g.restore();
  g.save(); g.beginPath(); g.ellipse(cx, 98, 86, 62, 0, Math.PI, 0); g.lineTo(cx + 86, 100); g.lineTo(cx - 86, 100); g.closePath(); g.clip();
  g.strokeStyle = o.net ? 'rgba(60,70,74,.45)' : 'rgba(150,170,180,.6)'; g.lineWidth = 2.5;
  for (let i = -8; i < 12; i++) { g.beginPath(); g.moveTo(cx - 100 + i * 20, 30); g.lineTo(cx - 20 + i * 20, 110); g.stroke(); g.beginPath(); g.moveTo(cx + 100 - i * 20, 30); g.lineTo(cx + 20 - i * 20, 110); g.stroke(); }
  g.restore();
  g.strokeStyle = '#7c868a'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 84, 100); g.quadraticCurveTo(cx, 112, cx + 84, 100); g.stroke();
  }
  const lk = (p.look || 0) * 6;
  ell(g, cx - 28 + lk, 140, 9, 12, '#1c2420'); ell(g, cx + 28 + lk, 140, 9, 12, '#1c2420'); circ(g, cx - 25 + lk, 135, 3, '#fff'); circ(g, cx + 31 + lk, 135, 3, '#fff');
  circ(g, cx - 48, 166, 13, 'rgba(230,100,100,.26)'); circ(g, cx + 48, 166, 13, 'rgba(230,100,100,.26)');
  g.strokeStyle = '#3a2418'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(cx, 160, 24, .18 * Math.PI, .82 * Math.PI); g.stroke();
  if (o.glasses) { g.strokeStyle = '#2a2a30'; g.lineWidth = 7; g.beginPath(); g.arc(cx - 32 + lk * .5, 140, 25, 0, 7); g.stroke(); g.beginPath(); g.arc(cx + 32 + lk * .5, 140, 25, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - 8, 138); g.lineTo(cx + 8, 138); g.stroke(); }
}
function person(id, pose, legs, apron, glove) {
  return memo(`p|${id}|${pose}|${legs}|${apron ? 1 : 0}|${glove ? 1 : 0}`, () => makeSticker(760, 830, 380, 812, g => { g.translate(120, 0); drawPerson(g, PEOPLE[id], { ...POSE[pose], legs }, apron, glove); }, 14));
}
function head(id) { return memo('head' + id, () => makeSticker(220, 220, 110, 110, g => { g.save(); g.beginPath(); g.arc(110, 110, 108, 0, 7); g.clip(); circ(g, 110, 110, 108, '#dfe9e2'); g.translate(110 - 260, 110 - 150); drawPerson(g, PEOPLE[id], POSE.idle, false, false); g.restore(); }, 12)); }
// actor
function actor(id, o) {
  const { x, y = 868, sc = .8, pose = 'idle', legs = 'S', apron = false, glove = false, bump = [], ph = 0, still = false } = o;
  const bob = still ? 0 : Math.sin(T * 2.1 + ph) * 3;
  const bp = bump.reduce((a, b) => a + (T > b && T < b + .3 ? Math.sin((T - b) / .3 * Math.PI) * .04 : 0), 0);
  place(T, { ...o, x, y: y + bob, sc: sc * (1 + bp), wob: 0, spin: 0, fy: o.fy ?? 240 }, () => { gshadow(130); spr(person(id, pose, legs, apron, glove)); });
}
const alt = (t, t0, per) => (Math.floor((t - t0) / per) % 2 ? 'A' : 'B');


// ---------- new props for "Adgangskort og oppmøte" ----------
const deskSt = () => memo('desk', () => makeSticker(560, 300, 280, 300, g => {
  g.fillStyle = '#2b4c9b'; rr(g, 12, 30, 536, 270, 18); g.fill();
  g.fillStyle = '#3459a8'; rr(g, 44, 72, 472, 190, 14); g.fill();
  g.fillStyle = BCC.hivis; rr(g, 12, 268, 536, 22, 8); g.fill();
  g.fillStyle = '#f4f7f8'; rr(g, 0, 0, 560, 38, 14); g.fill(); g.fillStyle = '#cfd9dc'; rr(g, 0, 28, 560, 10, 6); g.fill();
  circ(g, 470, 4, 0, '#fff'); g.fillStyle = '#e8a21f'; g.beginPath(); g.arc(470, -2, 24, Math.PI, 0); g.fill(); rr(g, 442, -4, 56, 8, 4); g.fill(); circ(g, 470, -30, 5, '#b87a10');
  g.fillStyle = '#fff'; g.font = '800 34px Cap'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BCC', 280, 166);
}, 14));
const cardStackSt = () => memo('cstack', () => makeSticker(220, 170, 110, 170, g => {
  g.strokeStyle = BCC.green; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(60, 120); g.bezierCurveTo(-10, 60, 20, 0, 70, 30); g.bezierCurveTo(100, 50, 90, 90, 70, 110); g.stroke();
  for (let i = 0; i < 5; i++) { g.save(); g.translate(122 + (i % 2) * 6, 156 - i * 12); g.rotate(-.05 + i * .035); g.fillStyle = '#fff'; g.strokeStyle = '#c3d1d5'; g.lineWidth = 3; rr(g, -78, -22, 156, 36, 8); g.fill(); g.stroke(); g.fillStyle = BCC.green; rr(g, -78, -22, 30, 36, [8, 0, 0, 8]); g.fill(); g.restore(); }
}, 12));
const buildingSt = () => memo('bldg', () => makeSticker(720, 560, 360, 560, g => {
  g.fillStyle = '#e6ecef'; rr(g, 0, 50, 720, 510, 12); g.fill();
  g.fillStyle = '#2b4c9b'; rr(g, 0, 40, 720, 70, [14, 14, 0, 0]); g.fill();
  g.fillStyle = '#cfd9dc'; g.fillRect(0, 520, 720, 40);
  for (const x0 of [40, 530]) { g.fillStyle = '#8a979c'; rr(g, x0, 170, 150, 170, 8); g.fill(); g.fillStyle = '#a9d6e6'; rr(g, x0 + 10, 180, 130, 150, 5); g.fill(); g.fillStyle = '#8a979c'; g.fillRect(x0 + 72, 180, 6, 150); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x0 + 10, 180); g.lineTo(x0 + 60, 180); g.lineTo(x0 + 10, 260); g.fill(); }
  g.fillStyle = BCC.green; rr(g, 222, 176, 276, 36, 8); g.fill();
  g.fillStyle = '#8a979c'; rr(g, 240, 222, 240, 300, 10); g.fill();
  for (const x0 of [250, 365]) { g.fillStyle = '#a9d6e6'; rr(g, x0, 232, 105, 290, 6); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(x0, 232); g.lineTo(x0 + 50, 232); g.lineTo(x0, 330); g.fill(); g.beginPath(); g.moveTo(x0 + 60, 232); g.lineTo(x0 + 80, 232); g.lineTo(x0 + 10, 380); g.lineTo(x0, 380); g.lineTo(x0, 360); g.fill(); }
  g.fillStyle = '#5f6b70'; rr(g, 346, 360, 10, 70, 5); g.fill(); rr(g, 364, 360, 10, 70, 5); g.fill();
  g.fillStyle = '#b4c0c4'; rr(g, 214, 506, 292, 22, 8); g.fill();
}, 14));
const clipSt = () => memo('clip', () => makeSticker(330, 440, 165, 220, g => {
  g.fillStyle = '#b98b55'; rr(g, 0, 0, 330, 440, 24); g.fill(); g.fillStyle = '#9a7240'; rr(g, 0, 0, 330, 20, [24, 24, 0, 0]); g.fill();
  g.fillStyle = '#fff'; rr(g, 24, 44, 282, 372, 10); g.fill();
  g.fillStyle = '#8d9aa0'; rr(g, 105, 12, 120, 54, 14); g.fill(); g.fillStyle = '#c5ced2'; rr(g, 118, 22, 94, 18, 8); g.fill();
  for (let i = 0; i < 4; i++) { const y = 96 + i * 78; g.strokeStyle = '#2b4c9b'; g.lineWidth = 6; rr(g, 44, y, 52, 52, 10); g.stroke(); g.fillStyle = '#c9d3d5'; rr(g, 114, y + 8, 170, 16, 8); g.fill(); rr(g, 114, y + 32, 112, 12, 6); g.fill(); }
}, 14));
function clockDraw(t) {
  discs(92, '#fff', 14);
  ctx.strokeStyle = BCC.green; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(0, 0, 84, 0, 7); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = 5;
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.sin(a) * 66, -Math.cos(a) * 66); ctx.lineTo(Math.sin(a) * 74, -Math.cos(a) * 74); ctx.stroke(); }
  const hm = (len, w, a) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len); ctx.stroke(); };
  hm(46, 9, 2.2 + t * .03); hm(66, 6, 5.0 + t * .4); circ(ctx, 0, 0, 8, INK);
}

export const setT = t => { T = t; };
export { W, H, BCC, cl, lerp, eo3, eio, ramp, CREAM, NAVY, INK, STEEL, RED, WATER, DEEP, CHAR, rr, circ, ell, SH, NSH, makeSticker, cache, memo, spr, place, P, word, card, discs, gshadow,
  BGS, buildBg, drawBg, star, sparkle, plateSt, cutlerySt, cloud, arrowSt, dishwasher, dwLive, door, exitSign, strip, tick, table, crateG, crate, matSt, basketSt, kitSt, crossSt, bellSt,
  shieldSt, docSt, planeSt, faucetSt, bucketSt, shelfUnit, shelfWall, badge, circArrows, warnSt, PEOPLE, POSE, ik, item, drawPerson, person, head, actor, alt,
  deskSt, cardStackSt, buildingSt, clipSt, clockDraw };
export const getCtx = () => ctx;
export const T_ = () => T;
