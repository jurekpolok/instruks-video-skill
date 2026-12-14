// Sticker props for THEME_HOOKS.prop: the drawings of style-previews-2/styles/sticker-explainer-v2 (and style-previews-3 for desk / clock /
// clipboard), copied statement for statement (g = the canvas context, sprite coordinates as in the preview). Only the placement differs:
// each prop is positioned and scaled to the engine's size box. The die-cut border and shadow come from theme.js (object hook).
const BCC = { green: '#1f8a5b', green2: '#2fb37a', hivis: '#e8f03a', ink: '#0f2a1f' }, INK = BCC.ink, STEEL = '#c3ccd0', RED = '#c8362f';
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const circ = (g, x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); };
const ell = (g, x, y, rx, ry, f) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = f; g.fill(); };

// ---- verbatim drawings (sprite space; anchor noted) ----
export function dishwasher(g) {   // 460 x 590, anchor (230, 590)
  g.fillStyle = '#4a5559'; rr(g, 40, 566, 72, 24, 6); g.fill(); rr(g, 348, 566, 72, 24, 6); g.fill();
  g.save(); rr(g, 0, 0, 460, 578, 38); g.clip(); g.fillStyle = STEEL; g.fillRect(0, 0, 460, 578); g.fillStyle = '#dde4e7'; g.fillRect(0, 0, 110, 578); g.fillStyle = '#a8b4b9'; g.fillRect(410, 0, 50, 578); g.restore();
  g.fillStyle = '#8f9ea4'; rr(g, 24, 22, 412, 130, 22); g.fill();
  g.fillStyle = '#0e1f17'; rr(g, 46, 42, 176, 90, 14); g.fill();
  circ(g, 294, 88, 32, '#dbe3e6'); circ(g, 294, 88, 22, '#c0cbcf'); g.fillStyle = '#6d7b80'; rr(g, 291, 62, 6, 26, 3); g.fill();
  circ(g, 378, 66, 14, BCC.green2); circ(g, 378, 112, 14, RED);
  g.fillStyle = '#a7b3b8'; rr(g, 30, 176, 400, 364, 26); g.fill();
  g.fillStyle = '#223a47'; rr(g, 60, 214, 340, 290, 18); g.fill();
  g.fillStyle = '#eef2f3'; rr(g, 120, 186, 220, 20, 10); g.fill();
}
export function dwLive(g, { disp = '', col = '#3df08b', water = 0, load = 0 } = {}) {   // live part (display, window), sprite space
  g.fillStyle = '#0e1f17'; rr(g, 46, 42, 176, 90, 14); g.fill();
  if (disp) { g.fillStyle = col; g.font = `800 ${disp.length > 2 ? 58 : 64}px Cap`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(disp, 134, 90); }
  g.save(); rr(g, 60, 214, 340, 290, 18); g.clip();
  g.fillStyle = '#223a47'; g.fillRect(60, 214, 340, 290);
  if (load > 0) { g.globalAlpha = load; for (let i = 0; i < 6; i++) ell(g, 110 + i * 48, 430, 16, 56, 'rgba(250,252,252,.92)'); g.fillStyle = '#6d7b80'; g.fillRect(70, 478, 320, 10); g.globalAlpha = 1; }
  if (water > 0) { const yy = 504 - water * 262; g.fillStyle = 'rgba(74,163,217,.78)'; g.fillRect(60, yy, 340, 504 - yy); g.fillStyle = 'rgba(190,230,250,.85)'; g.fillRect(60, yy, 340, 8); }
  g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(60, 214); g.lineTo(190, 214); g.lineTo(60, 400); g.fill(); g.beginPath(); g.moveTo(230, 214); g.lineTo(290, 214); g.lineTo(110, 504); g.lineTo(60, 504); g.lineTo(60, 480); g.fill();
  g.restore();
}
export function door(g, open) {   // 340 x 560, anchor (170, 560)
  g.fillStyle = '#7f8c90'; rr(g, 0, 0, 340, 560, 20); g.fill();
  if (open) { g.fillStyle = '#d6f0dc'; rr(g, 22, 22, 296, 538, 8); g.fill(); g.fillStyle = '#8fd0a0'; g.fillRect(22, 440, 296, 120); circ(g, 220, 330, 70, '#6bbd80'); circ(g, 190, 360, 55, '#58aa6e'); g.fillStyle = '#7a5a3a'; g.fillRect(212, 380, 14, 70);
    g.fillStyle = '#b4c0c4'; g.beginPath(); g.moveTo(22, 22); g.lineTo(110, 52); g.lineTo(110, 560); g.lineTo(22, 560); g.closePath(); g.fill(); }
  else { g.fillStyle = '#e2e8ea'; rr(g, 22, 22, 296, 538, 8); g.fill(); g.fillStyle = '#cdd6d9'; rr(g, 50, 60, 240, 150, 10); g.fill(); g.fillStyle = '#9fd0e0'; rr(g, 62, 72, 216, 126, 6); g.fill();
    g.fillStyle = '#7f8c90'; rr(g, 50, 300, 240, 26, 13); g.fill(); g.fillStyle = '#a9b5b9'; g.fillRect(22, 500, 296, 6); }
}
export function exitSign(g) {   // 520 x 130, anchor (260, 65)
  g.fillStyle = '#1b9b5f'; rr(g, 0, 0, 520, 130, 22); g.fill(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5; rr(g, 8, 8, 504, 114, 16); g.stroke();
  g.fillStyle = '#fff'; g.font = '800 44px Cap'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NØDUTGANG', 322, 67);
  g.save(); g.translate(78, 66); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 10;
  circ(g, 6, -34, 11, '#fff'); g.beginPath(); g.moveTo(2, -20); g.lineTo(-8, 8); g.lineTo(-28, 14); g.moveTo(-8, 8); g.lineTo(6, 20); g.lineTo(4, 40); g.moveTo(2, -20); g.lineTo(26, -4); g.moveTo(-2, -16); g.lineTo(-24, -28); g.stroke(); g.restore();
}
export function table(g) {   // 360 x 330, anchor (180, 330): the table itself (the preview's plates / bottles on top come from the plates props)
  g.fillStyle = STEEL; rr(g, 0, 90, 360, 40, 12); g.fill(); g.fillStyle = '#e9eff1'; rr(g, 0, 90, 360, 14, 8); g.fill();
  g.fillStyle = '#8b989d'; rr(g, 20, 130, 20, 200, 6); g.fill(); rr(g, 320, 130, 20, 200, 6); g.fill(); g.fillStyle = '#aeb9bd'; rr(g, 20, 250, 320, 16, 6); g.fill();
}
export function crateG(g, x, y, dirty, rot = 0, s = 1) {   // verbatim
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  for (let i = 0; i < 6; i++) { const px = -92 + i * 37; ell(g, px, -34, 17, 66, '#f8fbfb'); g.lineWidth = 7; g.strokeStyle = BCC.green; g.beginPath(); g.ellipse(px, -34, 14, 62, 0, 0, 7); g.stroke();
    if (dirty) { circ(g, px, -20 + (i % 3) * 14, 9, i % 2 ? '#8a5a2b' : '#c9741f'); circ(g, px + 2, -52 + (i % 2) * 20, 7, '#4fae5a'); if (i % 3 == 0) circ(g, px, 0, 8, RED); } }
  g.fillStyle = '#2a64b5'; rr(g, -128, -8, 256, 124, 16); g.fill(); g.fillStyle = '#3f80d2'; rr(g, -128, -8, 256, 30, [16, 16, 0, 0]); g.fill();
  g.fillStyle = '#1d4c91'; for (let i = 0; i < 5; i++) rr(g, -104 + i * 44, 44, 30, 54, 8), g.fill();
  g.fillStyle = '#1d4c91'; rr(g, -70, 14, 140, 18, 9); g.fill();
  g.restore();
}
export function plate(g) {   // 260 x 124, anchor (130, 62)
  ell(g, 130, 74, 120, 46, '#9fb0b6'); ell(g, 130, 62, 120, 46, '#fafcfc');
  g.lineWidth = 9; g.strokeStyle = BCC.green; g.beginPath(); g.ellipse(130, 62, 112, 41, 0, 0, 7); g.stroke();
  ell(g, 130, 62, 76, 26, '#e3ecee'); g.lineWidth = 3; g.strokeStyle = '#c3d1d5'; g.beginPath(); g.ellipse(130, 62, 76, 26, 0, 0, 7); g.stroke();
}
export function desk(g) {   // preview 3 deskSt, 560 x 300 (+ bell above), anchor (280, 300)
  g.fillStyle = '#2b4c9b'; rr(g, 12, 30, 536, 270, 18); g.fill();
  g.fillStyle = '#3459a8'; rr(g, 44, 72, 472, 190, 14); g.fill();
  g.fillStyle = BCC.hivis; rr(g, 12, 268, 536, 22, 8); g.fill();
  g.fillStyle = '#f4f7f8'; rr(g, 0, 0, 560, 38, 14); g.fill(); g.fillStyle = '#cfd9dc'; rr(g, 0, 28, 560, 10, 6); g.fill();
  g.fillStyle = '#fff'; g.font = '800 34px Cap'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BCC', 280, 166);
}
export function clock(g, ha, ma) {   // preview 3 clockDraw, centred, radius 92 (+ the sticker border from theme.js)
  circ(g, 0, 0, 92, '#fff');
  g.strokeStyle = BCC.green; g.lineWidth = 11; g.beginPath(); g.arc(0, 0, 84, 0, 7); g.stroke();
  g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = 5;
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(Math.sin(a) * 66, -Math.cos(a) * 66); g.lineTo(Math.sin(a) * 74, -Math.cos(a) * 74); g.stroke(); }
  const hm = (len, w, a) => { g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * len, -Math.cos(a) * len); g.stroke(); };
  hm(46, 9, ha); hm(66, 6, ma); circ(g, 0, 0, 8, INK);
}
export function clip(g) {   // preview 3 clipSt, 330 x 440, anchor (165, 220)
  g.fillStyle = '#b98b55'; rr(g, 0, 0, 330, 440, 24); g.fill(); g.fillStyle = '#9a7240'; rr(g, 0, 0, 330, 20, [24, 24, 0, 0]); g.fill();
  g.fillStyle = '#fff'; rr(g, 24, 44, 282, 372, 10); g.fill();
  g.fillStyle = '#8d9aa0'; rr(g, 105, 12, 120, 54, 14); g.fill(); g.fillStyle = '#c5ced2'; rr(g, 118, 22, 94, 18, 8); g.fill();
  for (let i = 0; i < 4; i++) { const y = 96 + i * 78; g.strokeStyle = '#2b4c9b'; g.lineWidth = 6; rr(g, 44, y, 52, 52, 10); g.stroke(); g.fillStyle = '#c9d3d5'; rr(g, 114, y + 8, 170, 16, 8); g.fill(); rr(g, 114, y + 32, 112, 12, 6); g.fill(); }
}
export function kit(g) {   // 240 x 190, anchor (120, 95)
  g.strokeStyle = '#d9e0e2'; g.lineWidth = 14; g.beginPath(); g.moveTo(70, 44); g.lineTo(70, 18); g.quadraticCurveTo(120, -6, 170, 18); g.lineTo(170, 44); g.stroke();
  g.fillStyle = '#fff'; rr(g, 0, 40, 240, 150, 22); g.fill(); g.fillStyle = '#e9efef'; rr(g, 0, 40, 240, 26, [22, 22, 0, 0]); g.fill();
  g.fillStyle = '#1b9b5f'; rr(g, 98, 76, 44, 96, 8); g.fill(); rr(g, 72, 102, 96, 44, 8); g.fill(); g.fillStyle = '#c9d3d5'; rr(g, 108, 40, 24, 16, 5); g.fill();
}

// ---- placement: draw a sprite-space drawing so that its anchor (ax, ay) sits at (x, y), scaled by s ----
const at = (g, x, y, ax, ay, sx, sy, fn) => { g.save(); g.translate(x, y); g.scale(sx, sy ?? sx); g.translate(-ax, -ay); fn(); g.restore(); };

// returns true when the prop was drawn here (called from library/actors.js drawProp0 via THEME_HOOKS.prop)
export function drawProp(ctx, p, x, y, t, st, S, sz) {
  const k = p.kind, w = sz.w, h = sz.h;
  if (k === 'machine') {
    const s = h / 590, name = st.name || 'on', err = name === 'error', off = name === 'off', run = name === 'running';
    at(ctx, x, y, 230, 590, s, s, () => { dishwasher(ctx); dwLive(ctx, { disp: off ? '' : err ? 'E04' : (p.text || (S.lang === 'nb' ? 'PÅ' : 'ON')), col: err ? '#ff6a5e' : '#3df08b', water: run ? 0.8 : 0, load: off ? 0 : 1 }); });
    return true;
  }
  if (k === 'table') { at(ctx, x, y, 180, 330, w / 360, (h / 240), () => table(ctx)); return true; }
  if (k === 'crate') { const s = 150 / 256; at(ctx, x, y, 0, 0, s, s, () => crateG(ctx, 0, -116, p.load === 'dirty', 0, 1)); return true; }
  if (k === 'plates') { const n = p.n || 4, s = 120 / 240; for (let i = 0; i < n; i++) at(ctx, x, y - 8 - i * 14, 130, 62, s, s, () => plate(ctx)); return true; }
  if (k === 'door') { const s = h / 560, open = (st.open ?? (name => name === 'open' ? 1 : 0)(st.name)) > 0.5; at(ctx, x, y, 170, 560, s, s, () => door(ctx, open)); return true; }
  if (k === 'exit-sign') { const s = (p.scale || 1) * 332 / 520; at(ctx, x, y, 260, 65, s, s, () => exitSign(ctx)); return true; }
  if (k === 'desk') { at(ctx, x, y, 280, 300, w / 560, h / 300, () => desk(ctx)); return true; }
  if (k === 'clock') { const s = (p.r || 90) / 92; at(ctx, x, y, 0, 0, s, s, () => { const mn = (p.minute || 0) + (st.age || 0) * (p.speed || 4); clock(ctx, ((p.hour ?? 11) % 12 + mn / 60) / 12 * 6.2832, mn / 60 * 6.2832); }); return true; }
  if (k === 'clipboard') { const s = 92 / 440 * 1.1; at(ctx, x, y, 165, 220, s, s, () => clip(ctx)); return true; }
  if (k === 'aid-kit') { const s = 124 / 240; at(ctx, x, y, 120, 95, s, s, () => kit(ctx)); return true; }
  return false;
}
