// Sticker explainer = the approved style-previews-2/styles/sticker-explainer-v2 look (drawing code copied: people.js, props.js; backdrops, peel wipe,
// word stickers, pop-in curve and border/shadow numbers below are the preview's). Flat BCC backdrops (green / navy / cream, one per scene group) with a dot pattern, every fg object a die-cut
// sticker (white border + soft shadow, made by the fg ops in theme.json), fg scaled to 87 % about the floor line for air,
// peel wipe between scene groups (replaces the engine wipe via theme.noWipe).
// Per object die-cut: library/actors.js draws every person / prop inside THEME_HOOKS.object(meta, fn); the hook renders it alone, cuts the faint
// pixels, scales it like the rest, gives it its OWN white border + shadow and stacks it on objCv (draw order = depth), so touching people / tables
// keep separate borders. Labels are not drawn by the library: THEME_HOOKS.labels = true hands them over as records and compose() draws bold word stickers.
import * as G from '/engine/gfx.js';
import { drawPerson } from './people.js';
import { drawProp } from './props.js';
// calm backdrops as in the approved preview: cream and navy mostly, BCC green now and then (one per scene group)
// preview BGS order (CREAM, green, NAVY, CREAM, DEEP, CREAM, NAVY, CHAR, green) with its dot colours
const CRM = ['#f3ead3', 'rgba(120,90,30,.07)'], GRN = ['#1f8a5b', 'rgba(255,255,255,.07)'], NAV = ['#17284f', 'rgba(255,255,255,.06)'], DEP = ['#0f5f44', 'rgba(255,255,255,.06)'], CHR = ['#1c2b2a', 'rgba(255,255,255,.05)'];
const BG = [CRM, GRN, NAV, CRM, DEP, CRM, NAV, CHR, GRN];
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
const ring = B => [1, .75, .5, .25].flatMap(f => Array.from({ length: 44 }, (_, i) => [Math.cos(i / 44 * 6.2832) * B * f, Math.sin(i / 44 * 6.2832) * B * f]));
// preview makeSticker: border 14 px in sprite units x the on-screen scale (0.8 x 0.87) = ~10 px; four rings (r, .75r, .5r, .25r) of 44 steps
const BORDER = 10, RING = ring(BORDER), RING_DECOR = ring(8);
// crowded scenes (5+ people) are drawn a bit smaller so the stickers keep air between them
function gsAt(t) {
  const info = window.engineInfo; if (!info || !crowd) return GS;
  let i = 0; info.scenes.forEach((s, k) => { if (t >= s.t0 - 1e-6) i = k; });
  return crowd[i] >= 5 ? GS * 0.92 : GS;
}
function object(meta, fn) {
  const F = globalThis.THEME_FRAME, gs = gsAt(F.t), prev = G.ctx; F.gshadow = null;
  if (frameN !== F.n) { objCv.getContext('2d').clearRect(0, 0, 1920, 1080); frameN = F.n; }
  if (meta.kind === 'hang' || meta.kind === 'sign') {   // word stickers carry their own border: no second die-cut
    const o2 = objCv.getContext('2d'), m2 = G.ctxFg.getTransform(); o2.save(); o2.translate(PX, PY); o2.scale(gs, gs); o2.translate(-PX, -PY); o2.transform(m2.a, m2.b, m2.c, m2.d, m2.e, m2.f);
    G.setCtx(o2); try { fn(); } finally { G.setCtx(prev); o2.restore(); } return;
  }
  const m = G.ctxFg.getTransform(), [x0, y0, x1, y1] = meta.box;
  const pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => { const p = m.transformPoint({ x, y }); return [PX + (p.x - PX) * gs, PY + (p.y - PY) * gs]; });
  const M = 90, rx = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0])) - M)), ry = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1])) - M));
  const rw = Math.min(1920, Math.ceil(Math.max(...pts.map(p => p[0])) + M)) - rx, rh = Math.min(1080, Math.ceil(Math.max(...pts.map(p => p[1])) + M)) - ry;
  if (rw <= 0 || rh <= 0) { return; }
  const a = tmp.getContext('2d'); a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, 1920, 1080); a.setTransform(m);
  G.setCtx(a); try { fn(); } finally { G.setCtx(prev); }
  a.setTransform(1, 0, 0, 1, 0, 0);
  const b = tmp2.getContext('2d'); b.clearRect(rx, ry, rw, rh); b.save(); b.beginPath(); b.rect(rx, ry, rw, rh); b.clip();
  b.translate(PX, PY); b.scale(gs, gs); b.translate(-PX, -PY); b.filter = CUT; b.drawImage(tmp, 0, 0); b.filter = 'none'; b.restore();
  const s = sil.getContext('2d'); s.globalCompositeOperation = 'source-over'; s.clearRect(rx, ry, rw, rh); s.drawImage(tmp2, rx, ry, rw, rh, rx, ry, rw, rh);
  s.globalCompositeOperation = 'source-in'; s.fillStyle = '#fff'; s.fillRect(rx, ry, rw, rh); s.globalCompositeOperation = 'source-over';
  a.clearRect(rx, ry, rw, rh); for (const [dx, dy] of (meta.kind === 'decor' ? RING_DECOR : RING)) a.drawImage(sil, rx, ry, rw, rh, rx + dx, ry + dy, rw, rh);
  a.drawImage(tmp2, rx, ry, rw, rh, rx, ry, rw, rh);
  const o = objCv.getContext('2d');
  const gsh = F.gshadow; F.gshadow = null;   // ground shadow ellipses (people.js), drawn under the sticker, not inside it (preview gshadow)
  const pop = meta.T0 == null ? 1 : Math.min(1, Math.max(0, (F.t - meta.T0) / 0.3)), alpha = Math.min(1, pop * 4);
  o.save(); o.globalAlpha = alpha;
  if (gsh) for (const q of gsh) { o.save(); o.translate(PX, PY); o.scale(gs, gs); o.translate(-PX, -PY); o.transform(q.m.a, q.m.b, q.m.c, q.m.d, q.m.e, q.m.f); o.fillStyle = 'rgba(10,25,20,.2)'; o.beginPath(); o.ellipse(0, q.dy, q.rx, q.ry, 0, 0, 7); o.fill(); o.restore(); }
  o.shadowColor = 'rgba(8,20,30,0.32)'; o.shadowBlur = 22; o.shadowOffsetY = 10; o.drawImage(tmp, rx, ry, rw, rh, rx, ry, rw, rh); o.restore();
}
// word sticker = the preview's word(): '800 Npx Cap', white die-cut border, rounded rect (r 28 at size 100), shadow SH(); pop-in = the preview's
// place(): scale .6 + .4 * eo3(p), spin -.12 rad -> 0, alpha min(1, 4p). No tilt animation, no gloss, no uppercase: text as written, ink on white
// (or white on the colour the plan gives, as SKITTEN red / REN green in the preview).
const INK = '#0f2a1f', eo3 = x => 1 - Math.pow(1 - x, 3);
function wordBox(x, text, size, fg, bg, p, tilt = 0) {
  const e = eo3(p), px = size * .4, py = size * .22, b = 10 + size * .02, r = size * .28;
  x.save(); x.rotate(tilt + -.12 * (1 - e)); const sc = .6 + .4 * e; x.scale(sc, sc); x.globalAlpha *= Math.min(1, p * 4);
  x.font = `800 ${size}px Cap`; const tw = x.measureText(text).width, bw = tw + px * 2, bh = size + py * 2;
  x.shadowColor = 'rgba(8,20,30,.32)'; x.shadowBlur = 22; x.shadowOffsetY = 10; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-bw / 2 - b, -bh / 2 - b, bw + 2 * b, bh + 2 * b, r + b); x.fill();
  x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
  x.fillStyle = bg; x.beginPath(); x.roundRect(-bw / 2, -bh / 2, bw, bh, r); x.fill();
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 0, size * .04); x.restore();
  return { w: bw + 2 * b, h: bh + 2 * b };
}
function wordSticker(x, r, gs) {
  const tr = p => [PX + (p[0] - PX) * gs, PY + (p[1] - PY) * gs], text = String(r.text), size = Math.round((r.size || 38) * 1.5), tilt = (hash(text) - .5) * .04;
  const bg = r.bg || '#fff', fg = r.fg || (bg === '#ffffff' || bg === '#fff' ? INK : '#fff');
  x.font = `800 ${size}px Cap`; const w = x.measureText(text).width + size * .8 + 20, h = size * 1.44 + 20;
  let c = tr([r.px, r.py]); const an = r.ax == null ? null : tr([r.ax, r.ay]);
  if (r.kind !== 'bubble') { const wd = (r.w || 0) * gs, left = c[0] < (an ? an[0] : c[0]); const inner = left ? c[0] + wd / 2 : c[0] - wd / 2; c = [left ? inner - w / 2 : inner + w / 2, c[1]]; }
  c[0] = Math.min(1920 - 40 - w / 2, Math.max(40 + w / 2, c[0]));
  const p = Math.min(1, Math.max(0.001, r.k));
  x.save(); x.lineCap = 'round';
  if (r.kind !== 'bubble' && an && r.k > .05) { const kk = Math.min(1, r.k); x.strokeStyle = '#fff'; x.lineWidth = 18; x.beginPath(); x.moveTo(c[0], c[1]); x.lineTo(c[0] + (an[0] - c[0]) * kk, c[1] + (an[1] - c[1]) * kk); x.stroke(); x.strokeStyle = bg === '#fff' ? '#1f8a5b' : bg; x.lineWidth = 7; x.stroke(); }
  x.translate(c[0], c[1]); wordBox(x, text, size, fg, bg, p, tilt); x.restore();
}
const sceneAt = t => { const info = window.engineInfo; if (!info) return -1; let i = 0; info.scenes.forEach((s, k) => { if (t >= s.t0 - 1e-6) i = k; }); return i; };
globalThis.THEME_HOOKS = Object.assign(globalThis.THEME_HOOKS || {}, {
  object, labels: true, drawPerson,   // drawPerson: styles/sticker/people.js (the preview's figure code)
  decor: false,                        // the preview had no kitchen / locker set: plain backdrop + sticker props only (library/actors.js skips library/decor.js)
  popScale: p => .6 + .4 * eo3(p),     // the preview's pop-in (place()), used for props and people (alpha in object())
  // props: the preview's own drawings (styles/sticker/props.js); hang = a plain word sticker
  prop(p, x, y, t, st, S, sz, held) {
    if (p.kind === 'hang') { const e = Math.min(1, st.k ?? 1); if (e <= 0) return true; G.ctx.save(); G.ctx.translate(x, p.y ?? 262); wordBox(G.ctx, String(p.text || ''), Math.round(((p.size || 40) * 1.7)), p.color && p.color !== 'dark' ? '#fff' : INK, p.color && p.color !== 'dark' ? (({ green: '#1f8a5b', red: '#c8362f', yellow: '#e8f03a', blue: '#2b4c9b', orange: '#e8a21f' })[p.color] || p.color) : '#fff', e, -.02); G.ctx.restore(); return true; }
    return drawProp(G.ctx, p, x, y, t, st, S, sz);
  },
  // kitchen scenes: everybody wears the white apron (and blue gloves) as in the preview (flags / wear events still win when they set them)
  person(o) {
    const F = globalThis.THEME_FRAME, i = F ? sceneAt(F.t) : -1;
    if (i < 0 || !places || places[i] !== 'kitchen' || o.role === 'office') return o;
    return { ...o, apron: Math.max(o.apron || 0, 1), gloves: o.role === 'supervisor' ? o.gloves : true };
  },
  // big sign / sign-label scene: one word sticker
  signBoard(ctx, cx, cy, text, o, w, h, size, ic, icon) {
    const col = o.color || '#1f8a5b', fg = o.fg || '#fff', label = String(text);
    ctx.save(); ctx.translate(cx, cy); const r = wordBox(ctx, label, Math.round(size * 1.05), fg, col, 1, (hash(text) - .5) * .03); ctx.restore();
    return { w: r.w, h: r.h };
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
