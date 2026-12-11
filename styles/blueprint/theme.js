// Blueprint theme: blue sheet + grid, fg art turned into line art (edge detect) with duotone fills, draw-on sweep at scene start,
// sheet frame with zone ticks and a title block. Everything is a pure function of t.
import * as G from '/engine/gfx.js';
import { drawPerson } from './people.js';
globalThis.THEME_HOOKS = Object.assign(globalThis.THEME_HOOKS || {}, { drawPerson });   // light line figures (styles/blueprint/people.js)
const W = 1920, H = 1080;
const q = new URLSearchParams(location.search), base = (q.get('project') || '/project').replace(/\/$/, '');
let doc = null; try { doc = await (await fetch(`${base}/scenes.json`)).json(); } catch (e) { }
let P = { sheet: '#1a56a0', sheetDark: '#0f3a73', line: '#eaf4ff', edge: 62, revealSec: 1.5, fillKeep: 0.45, bgEdgeAlpha: 0.2, grid: 24 };
try { const th = await (await fetch('/styles/blueprint/theme.json')).json(); Object.assign(P, th.params || {}); } catch (e) { }
const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const sheet = mk(), work = mk(), outFg = mk(), outBg = mk();
(function () {
  const x = sheet.getContext('2d'); const g = x.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 1250); g.addColorStop(0, P.sheet); g.addColorStop(1, P.sheetDark); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const lines = (st, a, w) => { x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = w; x.beginPath(); for (let i = 0; i <= W; i += st) { x.moveTo(i + .5, 0); x.lineTo(i + .5, H); } for (let j = 0; j <= H; j += st) { x.moveTo(0, j + .5); x.lineTo(W, j + .5); } x.stroke(); };
  lines(P.grid, .06, 1); lines(P.grid * 5, .16, 1.5);
})();
// reveal order field: sweep left->right/top->bottom with ragged front so it reads as many strokes drawing on
const U = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { U[y * W + x] = x / W * 0.8 + y / H * 0.2 + 0.045 * (1 + Math.sin(x / 41 + Math.sin(y / 67) * 2) * Math.cos(y / 53 + x / 190)); }
const eo = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const hexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const LINE = hexRGB(P.line), DK = [18, 58, 120], LT = [226, 238, 255];

// ---- per object draw-on --------------------------------------------------------------------------------------------------------
// library/actors.js draws every person / prop inside THEME_HOOKS.object(meta, fn). Objects that appear after the scene start (show events) are
// drawn a second time as a flat silhouette into `mask` (red channel = object index); lineArt() then gives those pixels their own sweep front
// that starts at the object's own event time, so the element draws itself when its event fires.
const mask = mk(), maskT = mk(); let late = [], lateN = -1;
const sceneIdx = t => { const info = window.engineInfo; let k = 0; if (info) info.scenes.forEach((s, i) => { if (t >= s.t0 - 1e-6) k = i; }); return k; };
const bu = (x, y) => x / W * 0.8 + y / H * 0.2;
function object(meta, fn) {
  const F = globalThis.THEME_FRAME; if (lateN !== F.n) { lateN = F.n; late = []; mask.getContext('2d').clearRect(0, 0, W, H); }
  fn();
  const info = window.engineInfo, t0 = info ? info.scenes[sceneIdx(F.t)].t0 : 0;
  if (meta.T0 == null || meta.T0 <= t0 + 0.25 || late.length >= 12) return;
  const k = late.length + 1, m = G.ctxFg.getTransform(), prev = G.ctx, a = maskT.getContext('2d');
  a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, W, H); a.setTransform(m); G.setCtx(a); try { fn(); } finally { G.setCtx(prev); }
  a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-in'; a.fillStyle = `rgb(${k * 20},0,0)`; a.fillRect(0, 0, W, H); a.globalCompositeOperation = 'source-over';
  mask.getContext('2d').drawImage(maskT, 0, 0);
  const [x0, y0, x1, y1] = aabb(meta.box, m); late.push({ k, T0: meta.T0, lo: bu(x0, y0) - 0.01, sp: bu(x1, y1) - bu(x0, y0) + 0.13 });
}
function aabb(b, m) { const p = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(([x, y]) => m.transformPoint({ x, y })); return [Math.min(...p.map(q => q.x)), Math.min(...p.map(q => q.y)), Math.max(...p.map(q => q.x)), Math.max(...p.map(q => q.y))]; }
const ownerMap = new Uint8Array(W * H);
function buildOwners() {
  if (lateN !== globalThis.THEME_FRAME?.n || !late.length) return null;
  const d = mask.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  for (let i = 0, n = W * H; i < n; i++) ownerMap[i] = d[i * 4 + 3] > 100 ? Math.round(d[i * 4] / 20) : 0;
  return ownerMap;
}
globalThis.THEME_HOOKS = Object.assign(globalThis.THEME_HOOKS || {}, { object, labels: true });
const isLine = (d, p) => d[p + 3] > 200 && d[p] > 190 && d[p] < 248 && d[p + 1] > 222 && d[p + 2] > 240;   // the figure's own light strokes (#eaf4ff): kept as one line, no second edge next to them

// turn flat art into line art. mode 'fg' = fills + edges, 'bg' = faint edges only. prog = draw-on progress 0..1.2 (scene sweep);
// late objects (own[]) get their own front from their own event time.
function lineArt(src, dstCv, mode, prog, own, objs, t) {
  const sx = work.getContext('2d', { willReadFrequently: true }); sx.clearRect(0, 0, W, H); sx.drawImage(src, 0, 0);
  const id = sx.getImageData(0, 0, W, H), d = id.data;
  const out = new Uint8ClampedArray(d.length), thr = mode === 'fg' ? P.edge : P.edge * 1.3, keep = P.fillKeep;
  const fr = new Float32Array(16), sps = new Float32Array(16);
  if (own) for (const o of objs) { fr[o.k] = o.lo + eo(Math.min(1, Math.max(0, (t - o.T0 - 0.05) / (P.revealSec * 0.75)))) * 1.25 * o.sp; sps[o.k] = o.sp / 1.09; }
  for (let y = 0; y < H - 2; y++) {
    for (let x = 0; x < W - 2; x++) {
      const i = y * W + x, p = i * 4, a = d[p + 3], u = U[i];
      let front = prog, sc = 1; if (own) { const k = own[i]; if (k) { front = fr[k]; sc = sps[k]; } }
      if (u > front + 0.02 * sc) continue;
      const head = Math.max(0, 1 - (front - u) / (0.025 * sc));
      if (mode === 'fg' && isLine(d, p)) { out[p] = head > 0 ? 255 : LINE[0]; out[p + 1] = head > 0 ? 244 : LINE[1]; out[p + 2] = head > 0 ? 150 : LINE[2]; out[p + 3] = 255; continue; }
      const pa = a / 255, ia = (i + 2) * 4, ib = (i + 2 * W) * 4;
      const aa = d[ia + 3] / 255, ab = d[ib + 3] / 255;
      let e = (Math.abs(d[p] * pa - d[ia] * aa) + Math.abs(d[p + 1] * pa - d[ia + 1] * aa) + Math.abs(d[p + 2] * pa - d[ia + 2] * aa) + Math.abs(a - d[ia + 3]) * 1.2
        + Math.abs(d[p] * pa - d[ib] * ab) + Math.abs(d[p + 1] * pa - d[ib + 1] * ab) + Math.abs(d[p + 2] * pa - d[ib + 2] * ab) + Math.abs(a - d[ib + 3]) * 1.2) * 0.5;
      const ea = Math.abs(a - d[ia + 3]) + Math.abs(a - d[ib + 3]);
      const Lp = (0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2]) / 255;
      const nearLine = mode === 'fg' && (isLine(d, ia) || isLine(d, ib));
      if (e > thr && !nearLine && !(mode === 'fg' && ea < 40 && Lp < 0.4)) {   // dark pixels inside art (text, face details) stay as fill so small text remains readable
        const al = (mode === 'fg' ? (ea >= 40 ? 255 : 190) : 255 * P.bgEdgeAlpha * 1.5);
        const o = p, o2 = p + 4, v = al;
        out[o] = LINE[0]; out[o + 1] = LINE[1]; out[o + 2] = LINE[2]; out[o + 3] = v;
        if (head > 0 && mode === 'fg') { out[o] = 255; out[o + 1] = 244; out[o + 2] = 150; }
        out[o2] = out[o]; out[o2 + 1] = out[o + 1]; out[o2 + 2] = out[o + 2]; out[o2 + 3] = v * .9;
        if (mode === 'fg' && ea >= 40) { const o3 = p + W * 4; out[o3] = out[o]; out[o3 + 1] = out[o + 1]; out[o3 + 2] = out[o + 2]; out[o3 + 3] = v * .8; }
        continue;
      }
      const fillFront = front - 0.2 * sc;
      if (mode === 'fg' && a > 8 && u <= fillFront + 0.18 * sc) {
        const r = d[p], g = d[p + 1], b = d[p + 2], L = (0.3 * r + 0.59 * g + 0.11 * b) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), chroma = mx - mn;
        const tt = Math.pow(L, 1.1);
        let s = keep;
        if (chroma > 60) { if (r >= b && r >= g - 10) s = 0.85; else if (g > r && g > b) s = 0.65; }   // warm (skin, red, yellow) and green stay
        const dr = DK[0] + (LT[0] - DK[0]) * tt, dg = DK[1] + (LT[1] - DK[1]) * tt, db = DK[2] + (LT[2] - DK[2]) * tt;
        const fa = Math.min(1, Math.max(0, (fillFront + 0.18 * sc - u) / (0.18 * sc)));
        let hs = 1; if (chroma < 40 && L > .45 && L < .85 && ((x + y) % 11) < 2) hs = .78;   // engineering hatch on metal
        out[p] = (dr + (r - dr) * s) * hs; out[p + 1] = (dg + (g - dg) * s) * hs; out[p + 2] = (db + (b - db) * s) * hs; out[p + 3] = a * (0.94 * fa);
      }
    }
  }
  dstCv.getContext('2d').putImageData(new ImageData(out, W, H), 0, 0);
  return dstCv;
}

// ---- crisp overlays on top of the line art: auto dimension lines, numbered callouts; floor-zone hatching goes under the fg line art ----------------
const MONO = s => `700 ${s}px ui-monospace, Menlo, monospace`, LC = 'rgba(234,244,255,.95)';
const epr = (t, T, d = .5) => eo(Math.min(1, Math.max(0, (t - T) / d)));
function hatchZones(out, t, objs, t0) {
  for (const o of objs) {
    if (!o.zone) continue; const [zx0, zx1, zy0, zy1] = o.zone, m = o.m, T = (o.T0 ?? t0) + 0.15, k = epr(t, T, 1.1); if (k <= 0) continue;
    const pts = [[zx0 + 30, zy0], [zx1 - 30, zy0], [zx1, zy1], [zx0, zy1]].map(([x, y]) => { const q = m.transformPoint({ x, y }); return [q.x, q.y]; });
    out.save(); out.beginPath(); pts.forEach(([x, y], i) => i ? out.lineTo(x, y) : out.moveTo(x, y)); out.closePath(); out.clip();
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys), w = bx1 - bx0, h = by1 - by0;
    out.strokeStyle = 'rgba(234,244,255,.34)'; out.lineWidth = 1.6; out.beginPath();
    for (let dx = -h; dx < w * k; dx += 16) { out.moveTo(bx0 + dx, by1); out.lineTo(bx0 + dx + h, by0); }
    out.stroke(); out.restore();
  }
}
const DIM_KINDS = { table: 'w', desk: 'w', machine: 'w', door: 'h' }, PXM = 246;   // person ~430 px = 1,75 m
function dims(out, t, objs, t0) {
  let n = 0;
  for (const o of objs) {
    if (n >= 3) break; const ax = DIM_KINDS[o.kind]; if (!ax || !o.bb || !o.floor) continue;
    const m = o.m, [x0, y0, x1, y1] = o.bb, T = (o.T0 ?? t0) + 0.6 + n * 0.25, k = epr(t, T, .55); n++; if (k <= 0) continue;
    const P2 = (x, y) => { const q = m.transformPoint({ x, y }); return [q.x, q.y]; };
    const len = ax === 'w' ? x1 - x0 : y1 - y0, val = (len / PXM).toFixed(1).replace('.', ',') + ' m';
    let a, b, e1, e2, lab;
    if (ax === 'w') { const yy = y1 + 24; a = P2(x0, yy); b = P2(x1, yy); e1 = [P2(x0, y1 + 4), P2(x0, yy + 9)]; e2 = [P2(x1, y1 + 4), P2(x1, yy + 9)]; lab = [(a[0] + b[0]) / 2, a[1]]; }
    else { const xx = x0 - 34; a = P2(xx, y0); b = P2(xx, y1); e1 = [P2(x0 - 4, y0), P2(xx - 9, y0)]; e2 = [P2(x0 - 4, y1), P2(xx - 9, y1)]; lab = [a[0], (a[1] + b[1]) / 2]; }
    if (Math.max(a[1], b[1]) > 905) continue;
    out.save(); out.strokeStyle = LC; out.fillStyle = LC; out.lineWidth = 1.6; out.globalAlpha = Math.min(1, k * 1.4);
    out.beginPath(); for (const [p, q] of [e1, e2]) { out.moveTo(p[0], p[1]); out.lineTo(q[0], q[1]); } out.stroke();
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, A = [mx + (a[0] - mx) * k, my + (a[1] - my) * k], B = [mx + (b[0] - mx) * k, my + (b[1] - my) * k];
    out.beginPath(); out.moveTo(A[0], A[1]); out.lineTo(B[0], B[1]); out.stroke();
    for (const [pt, ot] of [[A, B], [B, A]]) { const an = Math.atan2(ot[1] - pt[1], ot[0] - pt[0]); out.beginPath(); out.moveTo(pt[0], pt[1]); out.lineTo(pt[0] + Math.cos(an + .3) * 13, pt[1] + Math.sin(an + .3) * 13); out.lineTo(pt[0] + Math.cos(an - .3) * 13, pt[1] + Math.sin(an - .3) * 13); out.closePath(); out.fill(); }
    out.font = MONO(18); const tw = out.measureText(val).width + 16; out.fillStyle = "#143f7e"; out.fillRect(lab[0] - tw / 2, lab[1] - 13, tw, 26); out.fillStyle = LC; out.textAlign = 'center'; out.textBaseline = 'middle'; out.fillText(val, lab[0], lab[1] + 1);
    out.restore();
  }
}
// numbered callout: circled number + thin leader to the object + mono caps text on a drawing plate
function callouts(out, labs) {
  labs.forEach((r, idx) => {
    const k = Math.max(0, r.k); if (k <= 0.02) return; const n = r.n || idx + 1, txt = String(r.text).toUpperCase(), rad = 23, fs = 20;
    out.save(); out.font = MONO(fs); out.letterSpacing = '1px'; const tw = out.measureText(txt).width, total = rad * 2 + 12 + tw + 10, x0 = Math.min(W - 40 - total, Math.max(40, r.px - total / 2)), cx = x0 + rad, cy = r.py;
    out.translate(cx, cy); out.scale(k, k); out.translate(-cx, -cy); out.globalAlpha = Math.min(1, k * 1.5);
    if (r.ax != null) { const th = Math.atan2(r.ay - cy, r.ax - cx), dist = Math.hypot(r.ax - cx, r.ay - cy); if (dist > rad + 8) { out.strokeStyle = LC; out.lineWidth = 1.6; out.beginPath(); out.moveTo(cx + Math.cos(th) * rad, cy + Math.sin(th) * rad); out.lineTo(r.ax, r.ay); out.stroke(); out.fillStyle = LC; out.beginPath(); out.arc(r.ax, r.ay, 4.5, 0, 7); out.fill(); out.strokeStyle = LC; out.lineWidth = 1.4; out.beginPath(); out.arc(r.ax, r.ay, 9, 0, 7); out.stroke(); } }
    out.fillStyle = 'rgba(12,42,88,.95)'; out.strokeStyle = LC; out.lineWidth = 1.8; out.beginPath(); out.roundRect(cx, cy - 18, total - rad, 36, 4); out.fill(); out.stroke();
    out.beginPath(); out.arc(cx, cy, rad, 0, 7); out.fill(); out.lineWidth = 2.2; out.stroke();
    out.fillStyle = LC; out.textAlign = 'center'; out.textBaseline = 'middle'; out.font = MONO(22); out.letterSpacing = "0px"; out.fillText(String(n), cx, cy + 1);
    out.font = MONO(fs); out.letterSpacing = '1px'; out.textAlign = 'left'; out.fillText(txt, cx + rad + 12, cy + 1); out.restore();
  });
}

const FONT = '600 {s}px ui-monospace, Menlo, monospace';
function frame(out, t, ctxInfo) {
  out.save(); out.strokeStyle = 'rgba(234,244,255,.9)'; out.fillStyle = 'rgba(234,244,255,.75)';
  out.lineWidth = 2.5; out.strokeRect(24, 24, W - 48, H - 48); out.lineWidth = 1; out.strokeRect(14, 14, W - 28, H - 28);
  out.font = FONT.replace('{s}', 11); out.textAlign = 'center'; out.textBaseline = 'middle';
  const zx = (W - 48) / 8, zy = (H - 48) / 4;
  for (let i = 0; i < 8; i++) { const x = 24 + zx * (i + .5); out.fillText(String(i + 1), x, 19); out.fillText(String(i + 1), x, H - 19); if (i) { const l = 24 + zx * i; out.beginPath(); out.moveTo(l, 14); out.lineTo(l, 24); out.moveTo(l, H - 24); out.lineTo(l, H - 14); out.stroke(); } }
  for (let j = 0; j < 4; j++) { const y = 24 + zy * (j + .5), L = 'ABCD'[j]; out.fillText(L, 19, y); out.fillText(L, W - 19, y); if (j) { const l = 24 + zy * j; out.beginPath(); out.moveTo(14, l); out.lineTo(24, l); out.moveTo(W - 24, l); out.lineTo(W - 14, l); out.stroke(); } }
  // corner registration marks
  for (const [cx, cy] of [[24, 24], [W - 24, 24], [24, H - 24], [W - 24, H - 24]]) { out.beginPath(); out.arc(cx, cy, 6, 0, 6.283); out.stroke(); }
  // title block bottom right (sits right of the caption pill)
  const bx = 1600, by = 968, bw = 276, bh = 76; out.fillStyle = 'rgba(12,42,88,.92)'; out.fillRect(bx, by, bw, bh); out.strokeStyle = 'rgba(234,244,255,.9)'; out.lineWidth = 2; out.strokeRect(bx, by, bw, bh);
  out.lineWidth = 1; out.beginPath(); out.moveTo(bx, by + 46); out.lineTo(bx + bw, by + 46); out.moveTo(bx + 176, by + 46); out.lineTo(bx + 176, by + bh); out.stroke();
  out.textAlign = 'left'; out.fillStyle = 'rgba(190,215,250,.85)'; out.font = FONT.replace('{s}', 9); out.letterSpacing = '1.5px';
  out.fillText((ctxInfo.kicker || 'INSTRUKSJON').toUpperCase().slice(0, 34), bx + 10, by + 12);
  out.fillStyle = '#fff'; out.font = '800 19px Cap, sans-serif'; out.letterSpacing = '1px'; out.fillText((ctxInfo.title || '').toUpperCase().slice(0, 22), bx + 10, by + 31);
  out.fillStyle = 'rgba(234,244,255,.9)'; out.font = FONT.replace('{s}', 10); out.letterSpacing = '1px';
  out.fillText((ctxInfo.sub || '').toUpperCase().slice(0, 20), bx + 10, by + 61); out.fillText(ctxInfo.sheet, bx + 186, by + 61);
  out.fillStyle = '#2fb37a'; out.fillRect(bx, by + bh - 5, bw, 5);
  out.letterSpacing = '0px'; out.restore();
}

export function compose({ out, bg, fg, t }) {
  const info = window.engineInfo, F = globalThis.THEME_FRAME; let k = 0;
  if (info) info.scenes.forEach((s, i) => { if (t >= s.t0 - 1e-6) k = i; });
  const s = info?.scenes[k], t0 = s ? s.t0 : 0;
  const prog = eo(Math.min(1, Math.max(0, (t - t0 - 0.12) / P.revealSec))) * 1.25;
  out.drawImage(sheet, 0, 0);
  const full = prog > 1.2, objs = F && F.n === lateN ? late : [], own = objs.length ? buildOwners() : null, all = F?.objs || [];
  out.drawImage(lineArt(bg, outBg, 'bg', full ? 9 : prog, null, null, t), 0, 0);
  hatchZones(out, t, all, t0);
  out.drawImage(lineArt(fg, outFg, 'fg', full ? 9 : prog, own, objs, t), 0, 0);
  dims(out, t, all, t0);
  callouts(out, F?.labels || []);
  const sc = doc?.scenes?.[k], ch = doc?.chapter;
  frame(out, t, { kicker: sc?.chip?.tag || ch?.kicker, title: ch?.title || sc?.chip?.title, sub: sc?.chip?.title, sheet: `ARK ${String(k + 1).padStart(2, '0')} / ${String(doc?.scenes?.length || 1).padStart(2, '0')}` });
}
