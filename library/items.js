// Extra props (office, warehouse, safety, signs). Same flat look as props.js. All draw at (x, floorY) unless noted.
import { ctx, W, H, FY, C, clamp, lerp, seg, io, outBack, mod, win, rr, fillRR, circ, ell, poly, line, stroke, txt, pill, check, sparkle } from '../engine/gfx.js';
import * as P from './props.js';

export const sh = (x, y, w, h, r = 10, o = 8) => fillRR('rgba(15,42,31,0.16)', x + o, y + o, w, h, r);

export function desk(x, fy, w = 420, o = {}) {
  poly(C.shadow, [[x + 8, fy], [x + w, fy], [x + w + 90, fy + 22], [x + 100, fy + 22]]);
  fillRR('#b98c5a', x, fy - 200, w, 22, 6); fillRR('#d2a672', x + 6, fy - 200, w - 12, 6, 3);
  fillRR('#a07848', x + 16, fy - 178, 16, 178, 0); fillRR('#a07848', x + w - 32, fy - 178, 16, 178, 0);
  fillRR('#c19564', x + w - 150, fy - 178, 134, 120, 8); fillRR('#a07848', x + w - 120, fy - 160, 74, 8, 4); fillRR('#a07848', x + w - 120, fy - 110, 74, 8, 4);
}
export function chair(x, fy, dir = 1) {
  poly(C.shadow, [[x - 40, fy], [x + 50, fy], [x + 110, fy + 18], [x + 20, fy + 18]]);
  fillRR('#55656d', x - 8, fy - 110, 16, 110, 0); fillRR('#55656d', x - 50, fy - 14, 100, 14, 7);
  fillRR('#3b63c4', x - 54 * dir - (dir > 0 ? 0 : 0), fy - 230, 30, 130, 14); fillRR('#3b63c4', x - 52, fy - 124, 104, 26, 13);
}
export function plant(x, fy, s = 1) {
  ctx.save(); ctx.translate(x, fy); ctx.scale(s, s);
  for (const [a, h, c] of [[-0.5, 120, C.leaf], [0.45, 130, C.green], [0, 160, C.green2], [-0.2, 100, C.leaf], [0.2, 100, C.green2]]) { ctx.save(); ctx.rotate(a); ell(c, 0, -h * 0.6 - 40, 22, h * 0.5); ctx.restore(); }
  poly('#c9482c', [[-38, -70], [38, -70], [28, 0], [-28, 0]]); fillRR('#ef6a4c', -42, -80, 84, 16, 6);
  ctx.restore();
}
export function whiteboard(x, y, w = 420, h = 260) {
  sh(x, y, w, h, 12, 10); fillRR('#c8d2d6', x - 8, y - 8, w + 16, h + 16, 14); fillRR('#ffffff', x, y, w, h, 8);
  stroke(C.green2, 6); line(x + 40, y + 60, x + w * .5, y + 60); stroke(C.blueL, 6); line(x + 40, y + 110, x + w * .7, y + 110); line(x + 40, y + 160, x + w * .4, y + 160);
}
export function bin(x, fy, col = C.blue, w = 90, h = 120) {
  poly(C.shadow, [[x - w / 2, fy], [x + w / 2, fy], [x + w / 2 + 60, fy + 16], [x - w / 2 + 50, fy + 16]]);
  poly(col, [[x - w / 2, fy - h], [x + w / 2, fy - h], [x + w / 2 - 10, fy], [x - w / 2 + 10, fy]]); fillRR('rgba(0,0,0,0.18)', x - w / 2 - 6, fy - h - 12, w + 12, 16, 6); fillRR('rgba(255,255,255,0.25)', x - w / 2 + 14, fy - h + 24, 8, h - 50, 4);
}
export function extinguisher(x, fy) {
  poly(C.shadow, [[x - 30, fy], [x + 30, fy], [x + 80, fy + 14], [x + 20, fy + 14]]);
  fillRR(C.red, x - 30, fy - 150, 60, 150, 24); fillRR(C.redD, x - 14, fy - 176, 28, 34, 6); fillRR(C.ink, x - 30, fy - 190, 50, 12, 6); fillRR('#ffffff', x - 22, fy - 100, 44, 50, 6); fillRR('rgba(255,255,255,0.35)', x - 22, fy - 138, 8, 60, 4);
}
export function box(x, fy, w = 150, h = 110, col = '#c99a5e', label) {
  poly(C.shadow, [[x - w / 2, fy], [x + w / 2, fy], [x + w / 2 + 70, fy + 16], [x - w / 2 + 70, fy + 16]]);
  fillRR(col, x - w / 2, fy - h, w, h, 8); fillRR('rgba(0,0,0,0.12)', x - 18, fy - h, 36, h, 0); fillRR('rgba(255,255,255,0.25)', x - w / 2 + 8, fy - h + 8, w - 16, 7, 3);
  if (label) { fillRR('#ffffff', x - w * .3, fy - h * .55, w * .6, h * .3, 6); txt(label, x, fy - h * .4, Math.min(24, w * .16), C.ink, 800); }
}
export function pallet(x, fy, w = 260) { fillRR('#b98c5a', x - w / 2, fy - 22, w, 22, 4); for (let i = 0; i < 4; i++) fillRR('#8a6838', x - w / 2 + 12 + i * (w - 48) / 3, fy - 22, 24, 22, 2); }
export function clipboard(x, y, s = 1, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  fillRR('rgba(15,42,31,0.18)', -34 + 5, -46 + 6, 68, 92, 8); fillRR('#8a6838', -34, -46, 68, 92, 8); fillRR('#ffffff', -27, -36, 54, 78, 4); fillRR(C.steelD, -14, -52, 28, 14, 5);
  for (let i = 0; i < 4; i++) { fillRR(C.mint, -20, -22 + i * 16, 8, 8, 2); fillRR(C.steel3, -8, -20 + i * 16, 28, 4, 2); }
  ctx.restore();
}
export function alarmBell(x, y, t, ring = 0, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.sin(t * 30) * 0.12 * ring);
  poly(C.red, [[-40, 30], [40, 30], [30, -20], [0, -44], [-30, -20]]); fillRR(C.redD, -48, 28, 96, 14, 7); circ(C.yellow, 0, 50, 10); fillRR(C.steelD, -5, -54, 10, 12, 4);
  ctx.restore();
  if (ring > 0) for (let i = 0; i < 2; i++) { const ph = mod(t * 1.6 + i * .5, 1); ctx.globalAlpha = 0.6 * (1 - ph) * ring; stroke(C.red, 6); ctx.beginPath(); ctx.arc(x, y, 50 + ph * 50 * s, -2.4, -0.7); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 50 + ph * 50 * s, Math.PI + 0.7, Math.PI + 2.4); ctx.stroke(); ctx.globalAlpha = 1; }
}
export function aidKit(x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  fillRR('rgba(15,42,31,0.16)', -62 + 7, -40 + 8, 124, 80, 12); fillRR('#ffffff', -62, -40, 124, 80, 12); fillRR(C.green, -62, -40, 124, 18, [12, 12, 0, 0]);
  fillRR(C.green2, -7, -14 + 8, 14, 44, 3); fillRR(C.green2, -22, 1 + 8, 44, 14, 3); fillRR(C.steel3, -16, -52, 32, 14, 6);
  ctx.restore();
}
// round icon badge. kind: warning|stop|fire|firstaid|phone|info|check|clock|photo|lock|mail|user|gear|key
export function icon(kind, cx, cy, r, bg = C.green, fg = '#ffffff') {
  circ('rgba(15,42,31,0.16)', cx + r * .08, cy + r * .1, r); circ(bg, cx, cy, r);
  ctx.save(); ctx.translate(cx, cy); const k = r / 50; ctx.scale(k, k); stroke(fg, 9);
  const F = (x, y, w, h, rd = 4) => fillRR(fg, x, y, w, h, rd);
  switch (kind) {
    case 'warning': poly(fg, [[0, -30], [30, 24], [-30, 24]]); F(-4, -12, 8, 22, 3); circ(bg, 0, 17, 4.5); break;
    case 'stop': F(-24, -24, 48, 48, 10); fillRR(bg, -16, -16, 32, 32, 6); F(-8, -8, 16, 16, 3); break;
    case 'fire': ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(30, -4, 22, 18); ctx.quadraticCurveTo(0, 38, -22, 18); ctx.quadraticCurveTo(-28, -2, -8, -14); ctx.quadraticCurveTo(-6, -4, 2, -4); ctx.quadraticCurveTo(8, -20, 0, -34); ctx.fill(); break;
    case 'firstaid': F(-9, -30, 18, 60, 4); F(-30, -9, 60, 18, 4); break;
    case 'phone': ctx.save(); ctx.rotate(-0.75); F(-8, -30, 16, 60, 7); F(-22, -34, 20, 22, 7); F(2, 12, 20, 22, 7); ctx.restore(); break;
    case 'info': circ(fg, 0, -22, 6); F(-5, -9, 10, 36, 3); break;
    case 'check': ctx.beginPath(); ctx.moveTo(-22, 2); ctx.lineTo(-6, 20); ctx.lineTo(24, -18); ctx.stroke(); break;
    case 'clock': ctx.beginPath(); ctx.arc(0, 0, 28, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, 0); ctx.lineTo(13, 8); ctx.stroke(); break;
    case 'photo': F(-30, -18, 60, 44, 8); circ(bg, 0, 4, 12); circ(fg, 0, 4, 7); F(-12, -26, 24, 10, 4); break;
    case 'lock': F(-20, -4, 40, 32, 7); ctx.beginPath(); ctx.arc(0, -6, 13, Math.PI, 0); ctx.stroke(); break;
    case 'mail': F(-30, -20, 60, 40, 7); ctx.strokeStyle = 'rgba(15,42,31,0.45)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-26, -14); ctx.lineTo(0, 6); ctx.lineTo(26, -14); ctx.stroke(); break;
    case 'user': circ(fg, 0, -14, 13); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 30, 28, Math.PI, 0); ctx.fill(); break;
    case 'gear': circ(fg, 0, 0, 22); for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); F(-6, -34, 12, 14, 3); ctx.restore(); } circ(bg, 0, 0, 9); break;
    case 'key': circ(fg, -14, 0, 14); circ(bg, -14, 0, 6); F(-2, -4, 36, 8, 3); F(22, 4, 7, 12, 2); break;
    case 'run': { ctx.restore(); P.runner(cx, cy + 2, r / 50 * 1.15, fg); return; }
    default: circ(fg, 0, 0, 14);
  }
  ctx.restore();
}
// large sign. style: sign (post+board) | plate (rounded plate) | banner | sticker
export function signBoard(cx, cy, text, o = {}) {
  const size = o.size || 84, col = o.color || C.green, fg = o.fg || '#ffffff';
  ctx.font = `800 ${size}px Cap`; ctx.letterSpacing = '2px'; const tw = ctx.measureText(text).width; ctx.letterSpacing = '0px';
  const ic = o.icon ? size * 1.5 : 0, w = tw + 90 + ic, h = size * 1.9;
  { const r = globalThis.THEME_HOOKS?.signBoard?.(ctx, cx, cy, text, o, w, h, size, ic, icon); if (r) return r; }   // theme hook (sticker: word sticker)
  if (o.post) { fillRR(C.steelD, cx - 12, cy + h / 2 - 4, 24, 400, 4); fillRR(C.steelD, cx - 12, cy + h / 2 - 4, 24, 14, 4); }
  sh(cx - w / 2, cy - h / 2, w, h, 26, 12); fillRR(col, cx - w / 2, cy - h / 2, w, h, 26); fillRR('rgba(255,255,255,0.18)', cx - w / 2 + 14, cy - h / 2 + 12, w - 28, 8, 4);
  if (o.icon) icon(o.icon, cx - w / 2 + 28 + ic / 2, cy, size * 0.62, col, fg);
  txt(text, cx + ic / 2 + 4, cy + size * 0.04, size, fg, 800, 'center', 'middle', 2);
  return { w, h };
}
export function zoneFloor(x0, x1, fy, col, label, p = 1, pulse = 0) {
  const pts = [[x0 + 30, fy - 60], [x1 - 30, fy - 60], [x1, fy + 40], [x0, fy + 40]];
  ctx.save(); ctx.globalAlpha = 0.16 + 0.12 * pulse; poly(col, pts); ctx.restore();
  let per = 0; for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[(i + 1) % 4]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  ctx.save(); stroke(col, 10 + pulse * 5); ctx.setLineDash([per * p, per]); ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.stroke(); ctx.restore();
}
export function hang(x, y, label, col, k) { if (k <= 0) return; const yy = y - (1 - outBack(k, 1.2)) * 320; stroke(C.steelD, 5); line(x - 120, -10, x - 90, yy - 22); line(x + 120, -10, x + 90, yy - 22); pill(label, x, yy, 46, col, '#ffffff', 40, 800, true, 3); }
export function arrow(x0, y0, x1, y1, col = C.green, w = 10, p = 1) {
  const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0) * p, ex = x0 + Math.cos(a) * L, ey = y0 + Math.sin(a) * L;
  stroke(col, w); line(x0, y0, ex, ey); const hs = w * 2.4; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * hs * .6, ey + Math.sin(a) * hs * .6); ctx.lineTo(ex + Math.cos(a + 2.5) * hs, ey + Math.sin(a + 2.5) * hs); ctx.lineTo(ex + Math.cos(a - 2.5) * hs, ey + Math.sin(a - 2.5) * hs); ctx.closePath(); ctx.fill();
}
// Theme hook plumbing (inert unless the theme sets THEME_HOOKS.labels = true): the label is not drawn, it is handed to the theme as a
// screen-space record in THEME_FRAME.labels {kind bubble|dev|callout, text, k (pop 0..1), px,py (centre of the default pill), ax,ay (point on the target), w,h, n (ordinal), bg, fg, s}.
export function themeLabel(r) {
  const F = globalThis.THEME_FRAME; if (!globalThis.THEME_HOOKS?.labels || !F) return false;
  const m = ctx.getTransform(), s = Math.hypot(m.a, m.b), P = (x, y) => { const p = m.transformPoint({ x, y }); return [p.x, p.y]; };
  const [px, py] = P(r.px, r.py), [ax, ay] = r.ax == null ? [null, null] : P(r.ax, r.ay);
  F.labels.push({ ...r, px, py, ax, ay, s, w: (r.w || 0) * s, h: (r.h || 0) * s }); return true;
}
export function bubble(x, y, text, k, o = {}) {
  if (k <= 0) return; const size = o.size || 38, bg = o.bg || '#ffffff', fg = o.fg || C.ink;
  ctx.save(); ctx.font = `800 ${size}px Cap`; const w0 = ctx.measureText(text).width + 56, h0 = size * 1.8; ctx.restore();
  if (themeLabel({ kind: 'bubble', text, k, size, bg: o.bg, fg: o.fg, px: x, py: y - h0 / 2, ax: o.ax ?? x, ay: o.ay ?? y + 16, w: w0, h: h0, n: o.n })) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.font = `800 ${size}px Cap`; const w = ctx.measureText(text).width + 56, h = size * 1.8;
  sh(-w / 2, -h, w, h, h / 2, 7); fillRR(bg, -w / 2, -h, w, h, h / 2); poly(bg, [[-14, -4], [14, -4], [0, 16]]);
  txt(text, 0, -h / 2 + 2, size, fg, 800); ctx.restore();
}
