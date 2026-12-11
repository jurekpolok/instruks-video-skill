// Props and kitchen backgrounds (all flat, no outlines, hard shadows)
import { ctx, W, H, FY, C, clamp, lerp, seg, io, ioc, outBack, outCubic, mod, win, rr, fillRR, circ, ell, poly, line, stroke, txt, pill, steamPuffs, sparkle, rng } from '../engine/gfx.js';

// ---------------- backgrounds ----------------
const VAR = {
  corridor: { wall: '#f1f4ec', band: '#cfe8da', grout: '#b8dcc7', trim: '#b4dcc8', floor: '#f2ead4', floorL: '#e6dcbf' },
  kitchen: { wall: '#f3f5ee', band: '#c3e6d4', grout: '#b1d9c4', trim: '#b4dcc8', floor: '#f2ead4', floorL: '#e6dcbf' },
  wash: { wall: '#eef3f1', band: '#bcd3e6', grout: '#a6c2d9', trim: '#9fbad2', floor: '#ece5d2', floorL: '#dfd6bc' },
  soft: { wall: '#e6f3ec', band: '#d6eee2', grout: '#c4e4d4', trim: '#c4e4d4', floor: '#eef3e6', floorL: '#e0e8d6' },
};
const crateCols = [C.crate, C.crateL, C.crate];

function windowsFar(off, y0 = 110) {
  for (let k = -1; k < 4; k++) {
    const x = k * 900 + 140 - mod(off, 900) + Math.floor(off / 900) * 900 - Math.floor(off / 900) * 900;
    const xx = k * 900 + 140 - mod(off, 900);
    fillRR('#ffffff', xx - 12, y0 - 12, 324, 254, 30); fillRR('#dff0f7', xx, y0, 300, 230, 20);
    circ('rgba(255,255,255,0.7)', xx + 90, y0 + 120, 28); circ('rgba(255,255,255,0.7)', xx + 130, y0 + 108, 38); circ('rgba(255,255,255,0.7)', xx + 180, y0 + 122, 26);
    fillRR('#ffffff', xx + 144, y0, 12, 230, 0); fillRR('#ffffff', xx, y0 + 110, 300, 12, 0);
  }
}
function hood(x, y) {
  // steel extractor hood with duct and filters
  fillRR(C.steel3, x + 130, -20, 140, y + 20, 0); fillRR(C.steel, x + 130, -20, 28, y + 20, 0);
  poly('#aebbc1', [[x + 100, y], [x + 300, y], [x + 400, y + 120], [x, y + 120]]);
  poly('#c8d2d6', [[x + 100, y], [x + 170, y], [x + 100, y + 120], [x, y + 120]]);
  fillRR('#8c9ba2', x - 6, y + 112, 412, 22, 8);
  for (let i = 0; i < 5; i++) fillRR('#7d8d95', x + 30 + i * 70, y + 128, 40, 6, 3);
  fillRR('rgba(255,255,255,0.35)', x + 150, y + 30, 8, 60, 4);
}
function shelfUnit(x, y, w, seed) {
  const r = rng(seed);
  for (const yy of [y, y + 118]) {
    fillRR(C.steelD, x, yy, w, 12, 5); fillRR(C.steel3, x + 22, yy + 12, 10, 24, 0); fillRR(C.steel3, x + w - 32, yy + 12, 10, 24, 0);
    let cx = x + 20;
    while (cx < x + w - 90) {
      const k = Math.floor(r() * 4);
      if (k === 0) { const cw = 100 + r() * 30, ch = 56; fillRR(crateCols[Math.floor(r() * 3)], cx, yy - ch, cw, ch, 8); fillRR('rgba(255,255,255,0.25)', cx + 8, yy - ch + 10, cw - 16, 8, 4); fillRR(C.crateD, cx + cw * .3, yy - ch + 28, cw * .4, 10, 5); cx += cw + 12; }
      else if (k === 1) { const ph = 48 + r() * 30; fillRR(['#ffffff', C.mint2, C.yellow, C.green2][Math.floor(r() * 4)], cx, yy - ph, 50, ph, [10, 10, 4, 4]); fillRR(C.ink, cx, yy - ph - 7, 50, 9, 4); fillRR('rgba(255,255,255,0.5)', cx + 7, yy - ph + 8, 8, ph - 20, 4); cx += 62; }
      else if (k === 2) { fillRR('#aebbc1', cx, yy - 64, 90, 64, 10); fillRR('#8c9ba2', cx - 8, yy - 74, 106, 14, 7); fillRR('#7e8d94', cx + 36, yy - 84, 18, 12, 6); cx += 104; }
      else { for (let j = 0; j < 5; j++) fillRR('#ffffff', cx, yy - 10 - j * 11, 100, 10, 5), fillRR(C.mint, cx + 6, yy - 6 - j * 11, 88, 3, 1.5); cx += 114; }
    }
  }
}
function utensilRail(x, y) {
  fillRR(C.steelD, x, y, 320, 8, 4);
  for (let j = 0; j < 5; j++) { const lx = x + 30 + j * 62, L = 70 + (j % 3) * 24; fillRR(C.steel3, lx, y + 8, 6, L, 3); if (j % 2) circ(C.steel3, lx + 3, y + L + 20, 20); else poly(C.steel3, [[lx - 8, y + L], [lx + 14, y + L], [lx + 18, y + L + 46], [lx - 12, y + L + 46]]); }
}
export function wallClock(x, y, r, minute = 0, hour = 11, face = '#ffffff') {
  circ('rgba(15,42,31,0.15)', x + 8, y + 9, r + 8); circ(C.steelD, x, y, r + 8); circ(face, x, y, r);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; stroke(C.ink, i % 3 === 0 ? 5 : 3); line(x + Math.sin(a) * (r - 8), y - Math.cos(a) * (r - 8), x + Math.sin(a) * (r - (i % 3 === 0 ? 20 : 14)), y - Math.cos(a) * (r - (i % 3 === 0 ? 20 : 14))); }
  const ma = minute / 60 * Math.PI * 2, ha = (hour % 12 + minute / 60) / 12 * Math.PI * 2;
  stroke(C.ink, 7); line(x, y, x + Math.sin(ha) * r * .5, y - Math.cos(ha) * r * .5);
  stroke(C.green, 5); line(x, y, x + Math.sin(ma) * r * .78, y - Math.cos(ma) * r * .78); circ(C.ink, x, y, 8);
}

// cam = camera x offset. v = variant key. hoods: draw extractor hoods.
export function bgRoom(cam, vk = 'kitchen', o = {}) {
  const v = VAR[vk];
  ctx.fillStyle = v.wall; ctx.fillRect(0, 0, W, (o.fy || FY) + 4);
  // soft gradient on the upper wall
  const g = ctx.createLinearGradient(0, 0, 0, 520); g.addColorStop(0, 'rgba(255,255,255,0.0)'); g.addColorStop(1, 'rgba(195,230,212,0.28)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 520);
  if (!o.noWindows) windowsFar(cam * 0.36);
  // far decor (0.68): hoods, shelves, rails
  const off = cam * 0.68, per = 1500, k0 = Math.floor(off / per) - 1;
  for (let k = k0; k < k0 + 4; k++) {
    const bx = k * per - off;
    if (bx > W + 100 || bx < -per) continue;
    if (!o.noHood) hood(bx + 60, 200);
    shelfUnit(bx + 640, 300, 520, 40 + k * 7);
    utensilRail(bx + 1230, 150);
  }
  // wall plane (1.0): wainscot band + grout
  const x0 = cam - 40, x1 = cam + W + 40;
  ctx.save(); ctx.translate(-cam, 0);
  const fyy = o.fy || FY; ctx.fillStyle = v.band; ctx.fillRect(x0, 560, x1 - x0, fyy - 560 + 4);
  ctx.fillStyle = v.trim; ctx.fillRect(x0, 552, x1 - x0, 12);
  ctx.strokeStyle = v.grout; ctx.lineWidth = 3;
  for (let x = Math.floor(x0 / 120) * 120; x < x1; x += 120) line(x, 564, x, fyy);
  for (let y = 640; y < fyy; y += 76) line(x0, y, x1, y);
  ctx.restore();
}
export function floor(cam, vk = 'kitchen', fy = FY) {
  const v = VAR[vk];
  ctx.fillStyle = v.floor; ctx.fillRect(0, fy, W, H - fy); ctx.fillStyle = v.floorL; ctx.fillRect(0, fy, W, 18);
  ctx.strokeStyle = v.floorL; ctx.lineWidth = 3;
  for (let x = -300 - mod(cam, 300); x < W + 400; x += 300) line(x + 120, fy + 18, x - 90, H);
}
// hanging lamps (foreground parallax 1.3), top of frame
export function lamps(cam) {
  const off = cam * 1.3;
  for (let k = Math.floor(off / 900) - 1; k < Math.floor(off / 900) + 4; k++) {
    const x = k * 900 + 430 - off; if (x < -120 || x > W + 120) continue;
    fillRR(C.steelD, x - 3, -4, 6, 64, 0); poly(C.hivis, [[x - 36, 106], [x + 36, 106], [x + 18, 62], [x - 18, 62]]); circ('#fffbd0', x, 110, 12);
  }
}

// ---------------- furniture ----------------
export function steelTable(x, fy, w, h = 200, o = {}) {
  poly(C.shadow, [[x + 8, fy], [x + w, fy], [x + w + 110, fy + 24], [x + 118, fy + 24]]);
  fillRR(C.steel, x + 14, fy - h + 16, 12, h - 16, 0); fillRR(C.steel, x + w - 26, fy - h + 16, 12, h - 16, 0);
  fillRR(C.steel3, x + 14, fy - 60, w - 28, 12, 4);
  fillRR('#eef2f4', x, fy - h, w, 20, 8); fillRR('#ffffff', x + 6, fy - h, w - 12, 6, 3);
}
export function plate(x, y, w = 130, col = '#ffffff', rim = C.mint) { fillRR(col, x - w / 2, y - 12, w, 12, 6); fillRR(rim, x - w / 2 + 8, y - 6, w - 16, 4, 2); }
export function dirtyPlate(x, y, w = 130) { fillRR('#f1e4d0', x - w / 2, y - 12, w, 12, 6); fillRR('#d9b98f', x - w / 2 + 8, y - 6, w - 16, 4, 2); }
export function plateStack(x, y, n, o = {}) {
  for (let k = 0; k < n; k++) { const yy = y - k * 14; if (o.dirty) dirtyPlate(x, yy, o.w || 130); else plate(x, yy, o.w || 130, '#ffffff', k % 3 === 2 ? C.green2 : C.mint); }
  if (o.dirty) { const top = y - (n - 1) * 14 - 12; ctx.fillStyle = C.red; ctx.beginPath(); ctx.ellipse(x - 14, top, 26, 9, 0, Math.PI, 0); ctx.fill(); circ(C.yellow, x + 20, top - 4, 8); circ('#8a5a2c', x + 34, top - 2, 7); }
}
export function crate(x, fy, w = 150, h = 90, load, col = C.crate) {
  const dk = col === C.crate ? C.crateD : '#5a7fd0';
  fillRR(dk, x - w / 2, fy - h, w, 16, 6);
  if (load) load(x, fy - h + 8, w);
  fillRR(col, x - w / 2, fy - h + 14, w, h - 14, 10);
  fillRR('rgba(255,255,255,0.22)', x - w / 2 + 10, fy - h + 24, w - 20, 7, 3.5);
  fillRR(dk, x - w * .2, fy - h + 40, w * .4, 12, 6);
  for (let i = 0; i < 3; i++) fillRR('rgba(0,0,0,0.12)', x - w / 2 + 14 + i * (w - 28) / 3 + 4, fy - 26, (w - 28) / 3 - 8, 8, 4);
}
export function cutleryBundle(x, y, n = 6, seed = 1) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { const a = (r() - .5) * 1.1, L = 54 + r() * 14; ctx.save(); ctx.translate(x + (i - n / 2) * 11, y); ctx.rotate(a); fillRR(C.steel3, -3, -L, 6, L, 3); if (i % 2) ell(C.steel2, 0, -L, 8, 12); else { fillRR(C.steel2, -8, -L - 14, 16, 18, 4); for (let j = 0; j < 3; j++) fillRR(C.steel2, -8 + j * 6.5, -L - 24, 3, 12, 1.5); } ctx.restore(); }
}
export function cup(x, y, w = 40, h = 44, col = '#ffffff') { poly(col, [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2 - 6, y], [x - w / 2 + 6, y]]); ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x + w / 2 + 2, y - h * .55, 11, -1.3, 1.3); ctx.stroke(); fillRR('rgba(31,138,91,0.22)', x - w / 2 + 6, y - h + 10, w - 12, 5, 2); }
export function glass(x, y, w = 34, h = 58) { poly('rgba(180,225,242,0.9)', [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2 - 5, y], [x - w / 2 + 5, y]]); fillRR('rgba(255,255,255,0.7)', x - w / 2 + 6, y - h + 8, 6, h - 22, 3); }

export function apron(x, y, s = 1, col = '#ffffff') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  fillRR(col, -34, -10, 68, 96, [10, 10, 8, 8]); fillRR(C.green2, -34, -10, 68, 12, 5); fillRR('#e3ebe8', -20, 46, 40, 24, 5);
  stroke(col, 5); ctx.beginPath(); ctx.moveTo(-26, -8); ctx.quadraticCurveTo(0, -36, 26, -8); ctx.stroke();
  ctx.restore();
}
export function gloveBox(x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  fillRR('rgba(15,42,31,0.16)', -38 + 7, -26 + 7, 76, 52, 8); fillRR(C.glove, -38, -26, 76, 52, 8); fillRR('#ffffff', -26, -8, 52, 22, 5); fillRR(C.green2, -26, -8, 52, 6, 3);
  fillRR(C.glove2, -16, -40, 34, 20, [10, 10, 2, 2]); ctx.restore();
}
export function hookRail(x0, x1, y) {
  fillRR(C.steelD, x0, y, x1 - x0, 12, 6);
  for (let x = x0 + 30; x < x1 - 20; x += 62) { fillRR(C.steel3, x - 3, y + 12, 6, 14, 3); circ(C.steel3, x, y + 30, 6); }
}

// ---------------- exit door + sign ----------------
export function runner(cx, cy, s, col = '#ffffff') {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); stroke(col, 7); circ(col, 8, -30, 8);
  ctx.beginPath(); ctx.moveTo(6, -18); ctx.lineTo(-2, 4); ctx.stroke();            // torso
  ctx.beginPath(); ctx.moveTo(5, -14); ctx.lineTo(18, -4); ctx.lineTo(28, -14); ctx.stroke(); // front arm
  ctx.beginPath(); ctx.moveTo(5, -14); ctx.lineTo(-8, -8); ctx.lineTo(-16, -18); ctx.stroke(); // back arm
  ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(10, 16); ctx.lineTo(8, 34); ctx.stroke();    // front leg
  ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(-16, 14); ctx.lineTo(-30, 12); ctx.stroke(); // back leg
  ctx.restore();
}
export function exitSign(cx, cy, s = 1, glow = 0) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  fillRR('rgba(15,42,31,0.18)', -166 + 9, -50 + 10, 332, 100, 16); fillRR(C.green, -166, -50, 332, 100, 16);
  if (glow > 0) { ctx.globalAlpha = glow * 0.5; fillRR(C.green2, -166, -50, 332, 100, 16); ctx.globalAlpha = 1; }
  fillRR(C.dgreen, -166, -50, 100, 100, [16, 0, 0, 16]); runner(-118, 0, 1.0);
  txt('NØDUTGANG', 44, 2, 32, '#ffffff', 800, 'center', 'middle', 1.5);
  ctx.restore();
}
// door left edge x, floor fy. open 0..1 (hinged at the left)
export function exitDoor(x, fy, open, t, o = {}) {
  const w = 270, h = 500, top = fy - h, ang = open * 1.05, wd = w * Math.cos(ang);
  fillRR(C.steelD, x - 18, top - 16, w + 36, h + 16, 8);
  // outside, seen through the opening
  if (open > 0.01) {
    ctx.save(); rr(x, top, w, h, 0); ctx.clip();
    const g = ctx.createLinearGradient(0, top, 0, fy); g.addColorStop(0, '#d9f1fb'); g.addColorStop(0.62, '#eaf7ec'); g.addColorStop(0.62, '#bfe3b0'); g.addColorStop(1, '#a9d99a'); ctx.fillStyle = g; ctx.fillRect(x, top, w, h);
    circ('#ffffff', x + 80, top + 130, 34); circ('#ffffff', x + 118, top + 120, 44); circ('#ffffff', x + 160, top + 134, 30);
    ctx.restore();
    poly('rgba(255,251,208,0.55)', [[x, fy], [x + w, fy], [x + w + 120, fy + 60], [x - 40, fy + 60]]);
  }
  // leaf
  const th = (1 + 0.05 * Math.sin(ang));
  poly(C.steel, [[x, top], [x + wd, top - (th - 1) * h * .5], [x + wd, fy + (th - 1) * h * .5], [x, fy]]);
  ctx.save(); ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + wd, top - (th - 1) * h * .5); ctx.lineTo(x + wd, fy + (th - 1) * h * .5); ctx.lineTo(x, fy); ctx.closePath(); ctx.clip();
  const sc = Math.cos(ang);
  fillRR('#dff0f7', x + 46 * sc, top + 50, 178 * sc, 130, 14); fillRR('rgba(255,255,255,0.55)', x + 60 * sc, top + 62, 26 * sc, 100, 6);
  fillRR(C.steel3, x + 30 * sc, fy - 120, 210 * sc, 14, 7); // push bar
  fillRR(C.green, x + 20 * sc, top + 230, 230 * sc, 14, 0);
  ctx.restore();
}

// ---------------- dishwasher ----------------
// local coords: origin = floor centre. cabinet top at y=-190 (table height), chamber -430..-190.
// o: open (0..1 hood raised), display ('PÅ'|'E04'|'off'), water (sight glass 0..1), pool (water in chamber 0..1), spray (0..1),
//    inside(ctx) callback drawn in local coords, steam, flash, btn (0..1 start button pressed), dirt (0..1 smudges)
export function machine(x, fy, o, t) {
  const s = o.s || 1, open = o.open || 0;
  ctx.save(); ctx.translate(x, fy); ctx.scale(s, s);
  poly(C.shadow, [[-216, 0], [216, 0], [400, 26], [-30, 26]]);
  fillRR(C.steelD, -212, -20, 424, 20, 6);
  // chamber + interior (always drawn; visible through the window when closed)
  fillRR('#b9c6cc', -210, -432, 420, 246, 18);
  ctx.save(); rr(-196, -420, 392, 226, 12); ctx.clip();
  fillRR('#3d5963', -196, -420, 392, 226, 0); fillRR('rgba(255,255,255,0.06)', -196, -420, 392, 50, 0);
  fillRR('#6f8791', -150, -214, 300, 9, 4); fillRR('#6f8791', -150, -410, 300, 9, 4);
  if (o.pool) { const wy = -196 - 150 * o.pool; fillRR('rgba(80,170,225,0.85)', -196, wy, 392, -196 - wy + 2, 0); fillRR('rgba(255,255,255,0.4)', -196, wy, 392, 5, 2); for (let i = 0; i < 6; i++) circ('rgba(255,255,255,0.6)', -150 + i * 58, wy + 14 + 6 * Math.sin(t * 3 + i), 4); }
  ctx.restore();
  if (o.spray) { ctx.save(); rr(-196, -420, 392, 226, 12); ctx.clip(); const a = o.spray;
    for (let i = 0; i < 22; i++) { const px = -176 + i * 17 + ((i * 53) % 7), ph = mod(t * 2.6 + i * .37, 1); stroke(`rgba(200,240,252,${(a * 0.9).toFixed(2)})`, 4); line(px, -210 - ph * 170, px + 7, -210 - ph * 170 - 22); line(px, -404 + ph * 170, px - 6, -404 + ph * 170 + 20); }
    ctx.restore(); }
  if (o.inside) o.inside(ctx);
  // cabinet
  fillRR(C.steel, -220, -194, 440, 174, 12); fillRR(C.steel2, -202, -178, 404, 142, 10);
  fillRR('rgba(255,255,255,0.5)', -192, -172, 8, 128, 4);
  // sight glass
  fillRR('#33454f', -184, -172, 56, 130, 12); fillRR('#475f6b', -178, -166, 44, 118, 8);
  const lvl = o.water === undefined ? 0.6 : o.water, wh = 112 * lvl;
  if (wh > 2) { ctx.save(); rr(-178, -166, 44, 118, 8); ctx.clip(); fillRR('rgba(90,185,235,0.95)', -178, -48 - wh, 44, wh + 4, 0); fillRR('rgba(255,255,255,0.5)', -178, -48 - wh, 44, 5, 2); for (let i = 0; i < 3; i++) circ('rgba(255,255,255,0.6)', -166 + i * 12, -48 - wh * (0.2 + 0.25 * mod(t * 0.7 + i * .3, 1)), 3.5); ctx.restore(); }
  for (let i = 0; i < 4; i++) fillRR('rgba(255,255,255,0.35)', -178, -150 + i * 24, 12, 3, 1);
  // display + buttons
  fillRR('#33454f', -112, -172, 182, 82, 12); poly('rgba(255,255,255,0.12)', [[-104, -168], [-60, -168], [-84, -96], [-104, -96]]);
  const dsp = o.display || 'PÅ';
  if (dsp === 'PÅ') { fillRR(C.green, -100, -163, 100, 62, 9); txt('PÅ', -50, -131, 36, '#fff', 800); }
  else if (dsp === 'E04') { const bl = 0.65 + 0.35 * Math.sin(t * 6); fillRR(C.redD, -100, -163, 100, 62, 9); ctx.globalAlpha = bl; txt('E04', -50, -131, 34, '#fff', 800); ctx.globalAlpha = 1; }
  else fillRR('#26353c', -100, -163, 100, 62, 9);
  circ(dsp === 'off' ? '#5f6f77' : C.hivis, 38, -146, 10); circ(dsp === 'E04' ? C.red : (dsp === 'off' ? '#5f6f77' : C.green2), 38, -116, 7);
  const bp = o.btn || 0; circ(C.green2, 118, -134 + bp * 3, 21 - bp * 2); circ('#ffffff', 118, -134 + bp * 3, 8 - bp); circ('#e4a62c', 168, -134, 15); circ('#ffffff', 168, -134, 5);
  if (bp > 0.1) circ('rgba(47,179,122,0.35)', 118, -134, 21 + 22 * bp);
  fillRR('#9eacb2', -60, -70, 130, 10, 5);
  { const pl = (o.pull || 0) * 30; fillRR(C.steelD, -232, -176, 16, 24, 4); fillRR(C.red, -236, -160 + pl, 24, 12, 6); fillRR(C.steel3, -218, -170 + pl * .4, 14, 80, 6); }
  fillRR('#b9c6cc', -246, -62, 34, 14, 6);
  if (o.drain) { const q = o.drain; for (let i = 0; i < 6; i++) { const ph = mod(t * 2.4 + i / 6, 1); stroke(`rgba(90,185,235,${(0.9 * q).toFixed(2)})`, 8); line(-236, -52 + ph * 62, -236, -52 + ph * 62 + 22 * q); } ell(`rgba(90,185,235,${(0.55 * q).toFixed(2)})`, -236, 8, 46 * q, 8 * q); }
  // smudges (dirt) for the final wash
  if (o.dirt) { for (let i = 0; i < 7; i++) { const dx = -190 + (i * 61) % 380, dy = -176 + (i * 37) % 120; ctx.globalAlpha = 0.5 * o.dirt; ell('#9a8a6a', dx, dy, 22, 10); ctx.globalAlpha = 1; } }
  // front of the hood (raises)
  const lift = open * 244;
  fillRR(C.steel, -214, -432 - lift, 428, 246, 18);
  fillRR(C.steel2, -194, -414 - lift, 388, 208, 12);
  fillRR('#a9b6bc', -168, -396 - lift, 336, 128, 14); fillRR('rgba(205,232,242,0.72)', -156, -384 - lift, 312, 104, 10); poly('rgba(255,255,255,0.45)', [[-130, -382 - lift], [-76, -382 - lift], [-122, -282 - lift], [-150, -282 - lift]]);
  fillRR(C.steelD, -88, -246 - lift, 176, 16, 8);
  circ(C.steelD, -190, -426 - lift, 7); circ(C.steelD, 190, -426 - lift, 7);
  if (o.steam) steamPuffs(0, -436 - lift, t, 6, 260, 0, o.steam);
  if (o.flash) { ctx.globalAlpha = o.flash; circ('rgba(239,106,76,0.38)', -50, -131, 140); ctx.globalAlpha = 1; }
  ctx.restore();
}

// ---------------- phone ----------------
export function phone(cx, cy, w, h, rot, screen, o = {}) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot || 0);
  fillRR('rgba(15,42,31,0.2)', -w / 2 + 12, -h / 2 + 14, w, h, w * .13);
  fillRR('#1c2a2f', -w / 2, -h / 2, w, h, w * .13); fillRR('#ffffff', -w / 2 + w * .035, -h / 2 + w * .035, w * .93, h - w * .07, w * .1);
  ctx.save(); rr(-w / 2 + w * .035, -h / 2 + w * .035, w * .93, h - w * .07, w * .1); ctx.clip(); ctx.translate(-w / 2, -h / 2); if (screen) screen(w, h); ctx.restore();
  fillRR('#1c2a2f', -w * .13, -h / 2 + w * .05, w * .26, w * .045, w * .02);
  ctx.restore();
}
export function personIcon(x, y, r, skin, shirt = C.blue, net = '#fff') { circ(shirt, x, y + r * 1.15, r * 1.05); circ(skin, x, y - r * .1, r * .62); ctx.fillStyle = net; ctx.beginPath(); ctx.arc(x, y - r * .15, r * .68, Math.PI, 0); ctx.fill(); }

export function rackItems(x, y, clean) {
  fillRR('#8fa0a8', x - 104, y - 14, 208, 14, 5); for (let i = 0; i < 9; i++) fillRR('#7d8d95', x - 96 + i * 24, y - 14, 4, 14, 0);
  cup(x - 74, y - 14, 38, 42); cup(x - 28, y - 14, 38, 42); glass(x + 14, y - 14); glass(x + 46, y - 14);
  cutleryBundle(x + 78, y - 14, 4, 3);
  if (clean) { sparkle(x - 60, y - 70, 12, C.hivis); sparkle(x + 30, y - 84, 9, '#ffffff'); sparkle(x + 84, y - 66, 10, C.hivis); }
}
export function rackPlates(x, y) {
  fillRR('#8fa0a8', x - 104, y - 14, 208, 14, 5);
  for (let i = 0; i < 7; i++) { ell('#ffffff', x - 80 + i * 27, y - 62, 11, 48); ell(C.mint2, x - 80 + i * 27, y - 62, 6, 36); }
}
