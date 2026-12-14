// Set dressing for places: pieces drawn on the FOREGROUND layer (behind people and props) so die-cut / draw-on themes (sticker, blueprint) show them
// even though they replace the flat background. Each piece = { id, box:[x0,y0,x1,y1], draw() }; actors.js draws it inside scope() (theme object hook).
// Places with decor: kitchen (hood, counters with dish racks + sink, plate trolley), changing-room (lockers, bench, shirts, hooks). Opt out: params.decor=false.
import { ctx, W, H, FY, C, fillRR, circ, ell, poly, line, stroke, rr } from '../engine/gfx.js';
import * as P from './props.js';

const BASE = (fy) => fy - 30;                       // decor stands a little behind the floor line so people overlap it
const steelTop = (x, y, w) => { fillRR('#eef2f4', x, y, w, 20, 8); fillRR('#ffffff', x + 6, y, w - 12, 6, 3); };
function cabinet(x, y, w, h) {                       // steel cabinet body with doors
  fillRR('#b8c4ca', x, y, w, h, 6); fillRR('#c8d2d6', x + 8, y + 8, w - 16, h - 16, 4);
  const n = Math.max(1, Math.round(w / 150)), dw = (w - 16) / n;
  for (let i = 0; i < n; i++) { fillRR('#dbe3e7', x + 8 + i * dw + 5, y + 14, dw - 10, h - 28, 5); fillRR(C.steelD, x + 8 + i * dw + dw / 2 - 18, y + 24, 36, 8, 4); }
}
function backsplash(x, y, w) { fillRR('#d9e8e0', x, y - 120, w, 120, 4); ctx.strokeStyle = '#bfd6ca'; ctx.lineWidth = 3; for (let i = 1; i < w / 60; i++) line(x + i * 60, y - 120, x + i * 60, y); line(x, y - 60, x + w, y - 60); }
function dishRack(x, y, w) {                         // drying rack on a counter: tilted plates in a wire frame + cups
  fillRR('#8fa0a8', x, y - 16, w, 16, 5);
  const n = Math.floor((w - 40) / 30);
  for (let i = 0; i < n; i++) { const px = x + 30 + i * 30; ctx.save(); ctx.translate(px, y - 60); ctx.rotate(-0.12); ell('#ffffff', 0, 0, 12, 52); ell(C.mint2, 0, 0, 7, 40); ctx.restore(); fillRR('#7d8d95', px - 2, y - 16, 4, 14, 0); }
  fillRR('#7d8d95', x, y - 22, w, 6, 3); fillRR('#7d8d95', x, y - 90, 6, 74, 3); fillRR('#7d8d95', x + w - 6, y - 90, 6, 74, 3);
}
function cupRack(x, y, w) { fillRR('#8fa0a8', x, y - 14, w, 14, 5); for (let i = 0; i < Math.floor(w / 46); i++) P.cup(x + 30 + i * 46, y - 14, 36, 40); }
function sink(x, y, w) {
  fillRR('#b9c6cc', x + 30, y - 6, w - 60, 8, 3); fillRR('#8c9ba2', x + 50, y, w - 100, 14, 6);
  fillRR('#7d8d95', x + w / 2 - 8, y - 110, 16, 104, 6); stroke('#7d8d95', 14); ctx.beginPath(); ctx.moveTo(x + w / 2, y - 106); ctx.quadraticCurveTo(x + w / 2, y - 150, x + w / 2 + 50, y - 140); ctx.stroke();
  circ(C.blue, x + w / 2 - 34, y - 110, 10); circ(C.red, x + w / 2 + 34, y - 110, 10);
}
function trolley(x, fy, w, h) {                       // plate trolley: 4 shelves with stacks of plates and crates
  const x0 = x - w / 2;
  fillRR('#8c9ba2', x0, fy - h, 10, h, 3); fillRR('#8c9ba2', x0 + w - 10, fy - h, 10, h, 3);
  for (let k = 0; k < 4; k++) { const yy = fy - 40 - k * (h - 60) / 3; fillRR('#b9c6cc', x0, yy, w, 12, 5); if (k % 2 === 0) { P.plateStack(x - 28, yy, 4, { w: 80 }); P.plateStack(x + 28, yy, 3, { w: 80 }); } else { P.cup(x - 34, yy, 34, 38); P.cup(x, yy, 34, 38); P.glass(x + 36, yy, 26, 46); } }
  circ('#33454f', x0 + 14, fy - 14, 14); circ('#33454f', x0 + w - 14, fy - 14, 14);
}
function hoodPiece(x, y, wallBottom) { // wide stainless extractor hood with lamp strip; a steel wall panel under it ties it to the wall behind (no floating hood)
  if (wallBottom) { fillRR('#dfe6e9', x - 10, y + 140, 596, wallBottom - y - 140, 4); fillRR('#cfd9dd', x - 10, y + 140, 596, 14, 4); ctx.strokeStyle = '#bfcbd0'; ctx.lineWidth = 3; for (let i = 1; i < 6; i++) line(x - 10 + i * 99.3, y + 154, x - 10 + i * 99.3, wallBottom); }
  poly('#aebbc1', [[x + 90, y], [x + 450, y], [x + 560, y + 130], [x - 20, y + 130]]);
  poly('#c8d2d6', [[x + 90, y], [x + 190, y], [x + 120, y + 130], [x - 20, y + 130]]);
  fillRR('#8c9ba2', x - 28, y + 122, 616, 24, 8); for (let i = 0; i < 7; i++) fillRR('#6f7f87', x + 10 + i * 78, y + 140, 50, 6, 3);
  fillRR('#fffbd0', x + 40, y + 146, 480, 6, 3);
  fillRR('#9aa8af', x + 170, y - 86, 200, 90, 0); fillRR('#8c9ba2', x + 150, y - 100, 240, 16, 5);   // duct stub with ceiling flange (stays clear of the frame edge)
}

// Lite set dressing (themes that set THEME_HOOKS.liteDecor, e.g. sticker): a few separate pieces with air between them, no hood / backsplash /
// tile wall, so each piece gets its own small die-cut outline and the people stay the main subject. Other themes keep the full set below.
function decorLite(place, b) {
  const out = [], top = b - 190;
  if (place === 'kitchen') {
    out.push({ id: 'ctr1', box: [50, top - 110, 520, b + 20], draw: () => { cabinet(60, top + 20, 450, 150); steelTop(50, top, 470); dishRack(90, top, 190); cupRack(300, top, 190); } });
    out.push({ id: 'trolley', box: [1740, b - 380, 1900, b + 40], draw: () => trolley(1830, b + 6, 150, 360) });
  } else if (place === 'changing-room') {
    const lw = 128, lh = 400, tp = b - lh, cols = ['#2b4c9b', '#1f8a5b', '#2b4c9b'];
    out.push({ id: 'lockersA', box: [50, tp - 20, 3 * lw + 70, b + 16], draw: () => {
      for (let i = 0; i < 3; i++) { const x = 60 + i * lw; fillRR(cols[i], x, tp, lw - 4, lh, 6); fillRR('rgba(255,255,255,.16)', x + 10, tp + 12, lw - 24, 10, 4);
        for (let v = 0; v < 5; v++) fillRR('rgba(0,0,0,.22)', x + 22, tp + 40 + v * 14, lw - 48, 6, 3);
        fillRR('#ffffff', x + lw / 2 - 20, tp + 150, 36, 24, 4); fillRR(C.steelD, x + lw - 38, tp + 210, 10, 40, 5); } } });
    out.push({ id: 'bench', box: [1380, b - 130, 1700, b + 40], draw: () => { ctx.save(); ctx.translate(560, 0); fillRR('#a47a45', 830, b - 70, 260, 26, 8); fillRR('#8a6838', 850, b - 44, 18, 54, 3); fillRR('#8a6838', 1052, b - 44, 18, 54, 3);
      fillRR('#ffffff', 880, b - 104, 70, 34, 6); fillRR(C.green2, 884, b - 100, 62, 8, 3); fillRR('#ffffff', 960, b - 96, 60, 26, 6); fillRR(C.blue, 964, b - 92, 52, 7, 3); ctx.restore(); } });
  }
  return out;
}

export function decorFor(place, fy = FY) {
  const b = BASE(fy), out = [];
  if (globalThis.THEME_HOOKS?.liteDecor) return decorLite(place, b);
  if (place === 'kitchen') {
    const top = b - 190;
    out.push({ id: 'hood', box: [600, 30, 1200, top - 118], draw: () => hoodPiece(630, 170, top - 120) });   // hood hangs low enough to read as wall-mounted, panel reaches the backsplash
    out.push({ id: 'ctr1', box: [60, top - 150, 700, b + 20], draw: () => { backsplash(60, top, 640); cabinet(60, top + 20, 640, 170 - 20 + 0); steelTop(50, top, 660); dishRack(90, top, 250); cupRack(400, top, 260); } });
    out.push({ id: 'ctr2', box: [740, top - 170, 1260, b + 20], draw: () => { backsplash(740, top, 520); cabinet(740, top + 20, 520, 150); steelTop(730, top, 540); sink(760, top, 480); } });
    out.push({ id: 'ctr3', box: [1300, top - 150, 1760, b + 20], draw: () => { backsplash(1300, top, 460); cabinet(1300, top + 20, 460, 150); steelTop(1290, top, 480); dishRack(1330, top, 220); P.plateStack(1640, top, 5, { w: 110 }); P.plateStack(1710, top, 4, { w: 80 }); } });
    out.push({ id: 'trolley', box: [1740, b - 380, 1900, b + 40], draw: () => trolley(1830, b + 6, 150, 360) });
  } else if (place === 'changing-room') {
    const lw = 128, lh = 400, top = b - lh, cols = ['#2b4c9b', '#1f8a5b', '#2b4c9b', '#1f8a5b', '#2b4c9b', '#1f8a5b'];
    const row = (x0, n, id) => out.push({ id, box: [x0 - 10, top - 20, x0 + n * lw + 10, b + 16], draw: () => {
      for (let i = 0; i < n; i++) { const x = x0 + i * lw, col = cols[(i + (id === 'lockersB' ? 1 : 0)) % cols.length]; fillRR('rgba(0,0,0,.18)', x + 4, top + 4, lw - 4, lh, 6); fillRR(col, x, top, lw - 4, lh, 6); fillRR('rgba(255,255,255,.16)', x + 10, top + 12, lw - 24, 10, 4);
        for (let v = 0; v < 5; v++) fillRR('rgba(0,0,0,.22)', x + 22, top + 40 + v * 14, lw - 48, 6, 3);
        fillRR('#ffffff', x + lw / 2 - 20, top + 150, 36, 24, 4); fillRR(C.steelD, x + lw - 38, top + 210, 10, 40, 5); fillRR('rgba(255,255,255,.22)', x + 10, top + 290, lw - 24, 4, 2); } } });
    row(60, 6, 'lockersA'); row(1090, 6, 'lockersB');
    out.push({ id: 'bench', box: [820, b - 130, 1100, b + 40], draw: () => { fillRR('#a47a45', 830, b - 70, 260, 26, 8); fillRR('#8a6838', 850, b - 44, 18, 54, 3); fillRR('#8a6838', 1052, b - 44, 18, 54, 3);
      fillRR('#ffffff', 880, b - 104, 70, 34, 6); fillRR(C.green2, 884, b - 100, 62, 8, 3); fillRR('#ffffff', 960, b - 96, 60, 26, 6); fillRR(C.blue, 964, b - 92, 52, 7, 3); } });
    out.push({ id: 'hooks', box: [830, 200, 1100, 440], draw: () => { P.hookRail(840, 1090, 250); for (let i = 0; i < 3; i++) { const x = 870 + i * 90; fillRR(i % 2 ? C.green2 : C.blue, x - 24, 282, 48, 90, [10, 10, 6, 6]); fillRR('rgba(255,255,255,.3)', x - 14, 292, 8, 60, 4); } } });
  }
  return out;
}
export const DECOR_PLACES = ['kitchen', 'changing-room'];
