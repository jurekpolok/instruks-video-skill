// Backgrounds ("places") drawn on the bg layer. place(name, cam, t) -> { fy } floor line.
import { ctx, W, H, FY, C, fillRR, circ, ell, poly, line, stroke, rng, mod } from '../engine/gfx.js';
import * as P from './props.js';
import { plant, whiteboard, pallet, box, sh } from './items.js';

export const PLACES = ['kitchen', 'corridor', 'office', 'warehouse', 'outdoor', 'plain', 'changing-room'];
const grad = (y0, y1, a, b) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; };
function windowBox(x, y, w, h) { fillRR('#ffffff', x - 12, y - 12, w + 24, h + 24, 26); fillRR('#dff0f7', x, y, w, h, 18); circ('rgba(255,255,255,0.7)', x + w * .3, y + h * .55, 26); circ('rgba(255,255,255,0.7)', x + w * .42, y + h * .48, 36); fillRR('#ffffff', x + w / 2 - 6, y, 12, h, 0); fillRR('#ffffff', x, y + h / 2 - 6, w, 12, 0); }

export function place(name, cam = 0, o = {}) {
  const fy = o.fy || FY;
  if (name === 'kitchen' || name === 'corridor') { P.bgRoom(cam, name, { fy, ...(name === 'kitchen' && o.decor !== false ? { noHood: true } : {}), ...o }); P.floor(cam, name, fy); return { fy }; }   // kitchen: the hood, counters and racks come from library/decor.js (die-cut friendly)
  if (name === 'changing-room') {   // wall, tiled floor, window; lockers / bench / hooks come from library/decor.js
    ctx.fillStyle = '#e9f1ee'; ctx.fillRect(0, 0, W, fy + 4); grad(0, 520, 'rgba(255,255,255,0)', 'rgba(190,215,205,0.3)'); ctx.fillRect(0, 0, W, 520);
    windowBox(1360 - cam * .3, 110, 300, 200); ctx.fillStyle = '#cfe0d8'; ctx.fillRect(0, fy - 90, W, 94);
    ctx.fillStyle = '#e9e1cc'; ctx.fillRect(0, fy, W, H - fy); ctx.fillStyle = '#ddd3b8'; ctx.fillRect(0, fy, W, 16);
    stroke('#ddd3b8', 3); for (let x = -300 - mod(cam, 300); x < W + 400; x += 240) line(x + 100, fy + 16, x - 80, H);
    return { fy };
  }
  if (name === 'office') {
    ctx.fillStyle = '#eef2f4'; ctx.fillRect(0, 0, W, fy + 4);
    grad(0, 600, 'rgba(255,255,255,0)', 'rgba(195,215,230,0.35)'); ctx.fillRect(0, 0, W, 600);
    for (const x of [200 - cam * .4, 1180 - cam * .4]) windowBox(x, 120, 460, 330);
    fillRR('#dfe7ea', 0, fy - 40, W, 44, 0); // skirting
    whiteboard(840 - cam * .4, 250, 300, 190);
    ctx.fillStyle = '#e4dccb'; ctx.fillRect(0, fy, W, H - fy); ctx.fillStyle = '#d8cfba'; ctx.fillRect(0, fy, W, 14);
    stroke('#d8cfba', 3); for (let x = -300 - mod(cam, 300); x < W + 400; x += 300) line(x + 120, fy + 14, x - 90, H);
    plant(1760, fy, 1.1);
    return { fy };
  }
  if (name === 'warehouse') {
    ctx.fillStyle = '#e9edea'; ctx.fillRect(0, 0, W, fy + 4);
    grad(0, 500, 'rgba(255,255,255,0)', 'rgba(190,210,200,0.4)'); ctx.fillRect(0, 0, W, 500);
    ctx.fillStyle = '#d3dad7'; for (let x = -mod(cam * .5, 240); x < W; x += 240) ctx.fillRect(x, 0, 6, fy);
    for (const [x, y, w] of [[100, 150, 380], [1500, 150, 400]]) { fillRR(C.steelD, x, y, w, 12, 4); }
    // racks
    for (let k = 0; k < 3; k++) { const rx = 80 + k * 640 - cam * .3; for (const ux of [rx, rx + 520]) fillRR(C.blue, ux, 330, 14, fy - 330, 0); for (const yy of [440, 600, 760]) { fillRR('#e8a33c', rx, yy, 534, 14, 4); box(rx + 90, yy, 110, 70, '#c99a5e'); box(rx + 250, yy, 130, 90, '#d6ab70'); box(rx + 420, yy, 100, 60, '#c99a5e'); } }
    ctx.fillStyle = '#cfd4cf'; ctx.fillRect(0, fy, W, H - fy); ctx.fillStyle = '#e8c53a'; ctx.fillRect(0, fy + 10, W, 8); ctx.fillRect(0, fy + 40, W, 0);
    return { fy };
  }
  if (name === 'outdoor') {
    grad(0, fy, '#bfe3f2', '#e9f6ee'); ctx.fillRect(0, 0, W, fy + 4);
    for (const [x, y, r] of [[300, 180, 60], [360, 160, 80], [430, 186, 56], [1400, 120, 50], [1460, 100, 70], [1530, 128, 46]]) circ('rgba(255,255,255,0.85)', x - cam * .2, y, r);
    poly('#cfe7d9', [[0, fy - 200], [500, fy - 330], [1000, fy - 190], [1500, fy - 300], [1920, fy - 200], [1920, fy], [0, fy]]);
    fillRR('#f4f1e6', 1100 - cam * .6, fy - 420, 640, 420, 8); fillRR('#c9482c', 1080 - cam * .6, fy - 460, 680, 50, 6); for (let i = 0; i < 4; i++) fillRR('#bcd3e6', 1150 - cam * .6 + i * 150, fy - 330, 100, 120, 8);
    ctx.fillStyle = '#b6dfa2'; ctx.fillRect(0, fy, W, H - fy); ctx.fillStyle = '#a2d38e'; ctx.fillRect(0, fy, W, 14);
    return { fy };
  }
  // plain: soft green-white gradient with dots
  grad(0, H, '#eaf6ef', '#d7eee2'); ctx.fillRect(0, 0, W, H);
  circ('rgba(255,255,255,0.55)', 1020, 470, 470); circ('rgba(47,179,122,0.10)', 1020, 470, 380);
  const r = rng(5); for (let i = 0; i < 6; i++) circ(i % 2 ? C.hivis : 'rgba(47,179,122,0.14)', r() * W, r() * H, 10 + r() * 16);
  return { fy: o.fy || FY };
}
