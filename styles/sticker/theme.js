// Sticker explainer: flat BCC backdrops (green / navy / cream, one per scene group) with a dot pattern, every fg object a die-cut
// sticker (white border + soft shadow, made by the fg ops in theme.json), fg scaled to 87 % about the floor line for air,
// peel wipe between scene groups (replaces the engine wipe via theme.noWipe).
// Per object die-cut: library/actors.js draws every person / prop inside THEME_HOOKS.object(meta, fn); the hook renders it alone, cuts the faint
// pixels, scales it like the rest, gives it its OWN white border + shadow and stacks it on objCv (draw order = depth), so touching people / tables
// keep separate borders. Labels are not drawn by the library: THEME_HOOKS.labels = true hands them over as records and compose() draws bold word stickers.
import * as G from '/engine/gfx.js';
import { drawPerson } from './people.js';
// calm backdrops as in the approved preview: cream and navy mostly, BCC green now and then (one per scene group)
const BG = [['#f3ead3', 'rgba(120,90,30,.07)'], ['#17284f', 'rgba(255,255,255,.06)'], ['#f3ead3', 'rgba(120,90,30,.07)'], ['#1f8a5b', 'rgba(255,255,255,.07)']];
const CHIPY = 185, GS = 1.0, PX = 960, PY = 870, PEEL = 0.45;
const q = new URLSearchParams(location.search), base = (q.get('project') || '/project').replace(/\/$/, '');
let groups = null, crowd = null, places = null; // per scene index -> group number (consecutive scenes with the same chip and no wipe share a backdrop)
try {
  const doc = await (await fetch(`${base}/scenes.json`)).json(); let g = -1, prev = null;
  places = doc.scenes.map(s => s.params?.place || null);
  crowd = doc.scenes.map(s => ((s.params?.cast || s.params?.people || []).length) + (s.params?.leader ? 1 : 0));
  groups = doc.scenes.map((s, i) => { const c = s.chip, same = c && prev && c.tag === prev.tag && c.title === prev.title, tr = s.transition || (same ? 'cut' : 'wipe'); if (i === 0 || tr === 'wipe') g++; prev = c; return g; });
} catch (e) { console.warn('sticker: scenes.json', e.message); }
const cache = {};
function bgCanvas(g) {
  const k = g % BG.length; if (cache[k]) return cache[k];
  const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d');
  x.fillStyle = BG[k][0]; x.fillRect(0, 0, 1920, 1080); x.fillStyle = BG[k][1];
  for (let y = 0, j = 0; y < 1140; y += 60, j++) for (let px = (j % 2) * 30; px < 1980; px += 60) { x.beginPath(); x.arc(px, y, 4, 0, 7); x.fill(); }
  return cache[k] = c;
}
const scaled = document.createElement('canvas'); scaled.width = 1920; scaled.height = 1080;
// drop faint pixels (alpha < ~.12): the engine's soft floor shadows would otherwise become smeared stickers
const CUT = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'><filter id='a'><feComponentTransfer><feFuncA type='linear' slope='8' intercept='-1'/></feComponentTransfer></filter></svg>#a")`;

const mkc = () => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; return c; };
const objCv = mkc(), tmp = mkc(), tmp2 = mkc(), sil = mkc(), lab = mkc();
let frameN = -1; globalThis.THEME_LAYERS = [...(globalThis.THEME_LAYERS || []), tmp];
const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const ring = B => Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * 6.2832) * B, Math.sin(i / 16 * 6.2832) * B]).concat(Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * 6.2832) * B * .55, Math.sin(i / 10 * 6.2832) * B * .55]));
const BORDER = 14, RING = ring(BORDER), RING_DECOR = ring(9);   // set dressing gets a thinner border than people and props
// crowded scenes (5+ people) are drawn a bit smaller so the stickers keep air between them
function gsAt(t) {
  const info = window.engineInfo; if (!info || !crowd) return GS;
  let i = 0; info.scenes.forEach((s, k) => { if (t >= s.t0 - 1e-6) i = k; });
  return crowd[i] >= 5 ? GS * 0.92 : GS;
}
function object(meta, fn) {
  const F = globalThis.THEME_FRAME, gs = gsAt(F.t), prev = G.ctx;
  if (frameN !== F.n) { objCv.getContext('2d').clearRect(0, 0, 1920, 1080); frameN = F.n; }
  const m = G.ctxFg.getTransform(), [x0, y0, x1, y1] = meta.box;
  const pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => { const p = m.transformPoint({ x, y }); return [PX + (p.x - PX) * gs, PY + (p.y - PY) * gs]; });
  const M = 90, rx = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0])) - M)), ry = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1])) - M));
  const rw = Math.min(1920, Math.ceil(Math.max(...pts.map(p => p[0])) + M)) - rx, rh = Math.min(1080, Math.ceil(Math.max(...pts.map(p => p[1])) + M)) - ry;
  if (rw <= 0 || rh <= 0) { return; }
  const a = tmp.getContext('2d'); a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, 1920, 1080); a.setTransform(m);
  G.setCtx(a); try { fn(); } finally { G.setCtx(prev); }
  a.setTransform(1, 0, 0, 1, 0, 0);
  if (meta.kind === 'hang') {   // ceiling banner: strings would run through the scene chip; cut them below the chip zone and tape them to the "wall"
    const yc = PY + (CHIPY - PY) / gs; a.clearRect(0, 0, 1920, yc);
    for (const sd of [-1, 1]) { const p = m.transformPoint({ x: meta.x + sd * 117, y: 0 }); a.save(); a.translate(p.x, yc + 6); a.rotate(sd * .35); a.fillStyle = 'rgba(247,236,190,.96)'; a.fillRect(-34, -17, 68, 34); a.fillStyle = 'rgba(0,0,0,.07)'; a.fillRect(-34, 8, 68, 9); a.restore(); }
  }
  const b = tmp2.getContext('2d'); b.clearRect(rx, ry, rw, rh); b.save(); b.beginPath(); b.rect(rx, ry, rw, rh); b.clip();
  b.translate(PX, PY); b.scale(gs, gs); b.translate(-PX, -PY); b.filter = CUT; b.drawImage(tmp, 0, 0); b.filter = 'none'; b.restore();
  const s = sil.getContext('2d'); s.globalCompositeOperation = 'source-over'; s.clearRect(rx, ry, rw, rh); s.drawImage(tmp2, rx, ry, rw, rh, rx, ry, rw, rh);
  s.globalCompositeOperation = 'source-in'; s.fillStyle = '#fff'; s.fillRect(rx, ry, rw, rh); s.globalCompositeOperation = 'source-over';
  a.clearRect(rx, ry, rw, rh); for (const [dx, dy] of (meta.kind === 'decor' ? RING_DECOR : RING)) a.drawImage(sil, rx, ry, rw, rh, rx + dx, ry + dy, rw, rh);
  a.drawImage(tmp2, rx, ry, rw, rh, rx, ry, rw, rh);
  const o = objCv.getContext('2d'); o.save(); o.shadowColor = 'rgba(8,20,30,0.32)'; o.shadowBlur = 22; o.shadowOffsetY = 10; o.drawImage(tmp, rx, ry, rw, rh, rx, ry, rw, rh); o.restore();
}
// bold word sticker: thick white border, slight tilt, pop-in (k from the label event), tail (bubble) or leader (callout / device label) to the target
function wordSticker(x, r, gs) {
  const tr = p => [PX + (p[0] - PX) * gs, PY + (p[1] - PY) * gs], text = r.text, size = Math.round((r.size || 38) * (r.kind === 'bubble' ? 1.25 : 1.05)), tilt = (hash(text) - .5) * .09;
  const col = r.bg && r.bg !== '#ffffff' && r.bg !== '#1f8a5b' ? r.bg : STICK[Math.floor(hash(text + 'c') * STICK.length)], label = String(text).toUpperCase();
  x.font = `800 ${size}px Cap`; x.letterSpacing = '1px'; const w = x.measureText(label).width + 76, h = size * 1.95;
  let c = tr([r.px, r.py]); const an = r.ax == null ? null : tr([r.ax, r.ay]);
  if (r.kind !== 'bubble') { const wd = (r.w || 0) * gs, left = c[0] < (an ? an[0] : c[0]); const inner = left ? c[0] + wd / 2 : c[0] - wd / 2; c = [left ? inner - w / 2 : inner + w / 2, c[1]]; }
  c[0] = Math.min(1920 - 40 - w / 2, Math.max(40 + w / 2, c[0]));
  const k = Math.max(0.001, r.k);
  x.save(); x.lineCap = 'round';
  if (r.kind !== 'bubble' && an && r.k > .05) { const kk = Math.min(1, r.k); x.strokeStyle = '#fff'; x.lineWidth = 20; x.beginPath(); x.moveTo(c[0], c[1]); x.lineTo(c[0] + (an[0] - c[0]) * kk, c[1] + (an[1] - c[1]) * kk); x.stroke(); x.strokeStyle = col; x.lineWidth = 8; x.stroke(); }
  x.translate(c[0], c[1]); x.rotate(tilt); x.scale(k, k);
  x.shadowColor = 'rgba(8,20,30,0.34)'; x.shadowBlur = 20; x.shadowOffsetY = 9;
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-w / 2 - 15, -h / 2 - 15, w + 30, h + 30, h / 2 + 15); x.fill();
  if (r.kind === 'bubble') { x.beginPath(); x.moveTo(-26, h / 2 + 6); x.lineTo(26, h / 2 + 6); x.lineTo(0, h / 2 + 42); x.closePath(); x.fill(); }
  x.shadowColor = 'transparent'; x.fillStyle = col; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, h / 2); x.fill();
  if (r.kind === 'bubble') { x.beginPath(); x.moveTo(-20, h / 2 - 2); x.lineTo(20, h / 2 - 2); x.lineTo(0, h / 2 + 30); x.closePath(); x.fill(); }
  x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.roundRect(-w / 2 + 14, -h / 2 + 9, w - 28, h * .16, h * .08); x.fill();
  x.fillStyle = INKC[col] || '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 1, size * 0.05); x.restore(); x.letterSpacing = '0px';
  if (r.kind !== 'bubble' && an && r.k > .3) { x.save(); x.fillStyle = '#fff'; x.beginPath(); x.arc(an[0], an[1], 15, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(an[0], an[1], 8.5, 0, 7); x.fill(); x.restore(); }
}
const STICK = ['#ffd23f', '#ff7a59', '#5fd3a1', '#7fb5ff'], INKC = { '#ff7a59': '#fff', '#5fd3a1': '#0f2a1f', '#7fb5ff': '#0f2a1f', '#ffd23f': '#0f2a1f', '#1f8a5b': '#fff' };
const sceneAt = t => { const info = window.engineInfo; if (!info) return -1; let i = 0; info.scenes.forEach((s, k) => { if (t >= s.t0 - 1e-6) i = k; }); return i; };
globalThis.THEME_HOOKS = Object.assign(globalThis.THEME_HOOKS || {}, {
  object, labels: true, drawPerson, liteDecor: true,   // drawPerson: styles/sticker/people.js; liteDecor: library/decor.js draws fewer, separate pieces
  // kitchen scenes: everybody wears the white apron and blue gloves of the preview (flags / wear events still win when they set them)
  person(o) {
    const F = globalThis.THEME_FRAME, i = F ? sceneAt(F.t) : -1;
    if (i < 0 || !places || places[i] !== 'kitchen' || o.role === 'office') return o;
    return { ...o, apron: Math.max(o.apron || 0, 1), gloves: o.role === 'supervisor' ? o.gloves : true };
  },
  // big sign / sign-label scene: one huge word sticker (same colour logic, thicker border)
  signBoard(ctx, cx, cy, text, o, w, h, size, ic, icon) {
    const col = o.color || '#1f8a5b', fg = o.fg || '#fff', label = String(text).toUpperCase(), tilt = (hash(text) - .5) * .06;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt); ctx.font = `800 ${size}px Cap`; ctx.letterSpacing = '3px'; const tw = ctx.measureText(label).width, W2 = tw + 120 + ic, H2 = size * 2.05; ctx.letterSpacing = '0px';
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-W2 / 2 - 22, -H2 / 2 - 22, W2 + 44, H2 + 44, H2 / 2 + 22); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-W2 / 2, -H2 / 2, W2, H2, H2 / 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.roundRect(-W2 / 2 + 22, -H2 / 2 + 14, W2 - 44, H2 * .13, H2 * .06); ctx.fill();
    if (o.icon) icon(o.icon, -W2 / 2 + 44 + ic / 2, 0, size * 0.62, col, fg);
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.letterSpacing = '3px'; ctx.fillText(label, ic / 2 + 4, size * 0.05); ctx.letterSpacing = '0px'; ctx.restore();
    return { w: W2, h: H2 };
  },
});
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

export function compose({ out, fg, t, run, theme }) {
  const info = window.engineInfo; if (!info || !groups) { out.fillStyle = BG[0][0]; out.fillRect(0, 0, 1920, 1080); return; }
  let i = 0; info.scenes.forEach((s, k) => { if (t >= s.t0 - 1e-6) i = k; });
  const gs = gsAt(t), sx = scaled.getContext('2d'); sx.clearRect(0, 0, 1920, 1080);
  sx.save(); sx.translate(PX, PY); sx.scale(gs, gs); sx.translate(-PX, -PY); sx.filter = CUT; sx.drawImage(fg, 0, 0); sx.filter = 'none'; sx.restore();
  const stickers = run(scaled, theme.fg);
  out.drawImage(bgCanvas(groups[i]), 0, 0);
  if (frameN === globalThis.THEME_FRAME?.n) out.drawImage(objCv, 0, 0);   // per object die-cuts (people, props), depth order
  out.drawImage(stickers, 0, 0);                                           // everything else on the fg layer (UI cards, ticks, counters)
  const labs = globalThis.THEME_FRAME?.labels || [];
  if (labs.length) {
    const lx = lab.getContext('2d'); lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, 1920, 1080);
    for (const r of labs) wordSticker(lx, r, gs);
    out.drawImage(lab, 0, 0);
  }
  // peel: the next group's backdrop slides in from the right and fully covers the old scene at its start
  const j = i + 1, n = info.scenes[j];
  if (n && groups[j] !== groups[i] && t > n.t0 - PEEL) {
    const p = Math.min(1, (t - (n.t0 - PEEL)) / PEEL), xe = 1920 + 260 - eio(p) * (1920 + 520);
    out.save(); out.fillStyle = '#fff'; out.shadowColor = 'rgba(0,0,0,.25)'; out.shadowBlur = 30;
    out.beginPath(); out.moveTo(xe - 16, 0); out.lineTo(2320, 0); out.lineTo(2320, 1080); out.lineTo(xe - 216, 1080); out.closePath(); out.fill(); out.restore();
    out.save(); out.beginPath(); out.moveTo(xe, 0); out.lineTo(2320, 0); out.lineTo(2320, 1080); out.lineTo(xe - 200, 1080); out.closePath(); out.clip(); out.drawImage(bgCanvas(groups[j]), 0, 0); out.restore();
  }
}
