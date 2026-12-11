// Paper cut-out theme: layered cardstock (bg wall/floor plane + fg figures/props plane) with grain, soft cut shadows, edge relief,
// slight wobble, parallax, folded-paper plants and fold-flat / rise-up scene transitions. Pure function of t (seeded random only).
import { drawPerson } from './people.js';
globalThis.THEME_HOOKS = Object.assign(globalThis.THEME_HOOKS || {}, { drawPerson });   // cardstock puppets (styles/paper-cutout/people.js)
const W = 1920, H = 1080;
const cv = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
let S = null;
const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const seg = (t, a, b) => sm((t - a) / (b - a));
const bk = x => { if (x <= 0) return 0; if (x >= 1) return 1; const c1 = 1.05, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function prng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function init(P) {
  if (S) return S;
  S = { a: cv(), b: cv(), c: cv(), d: cv(), emb: cv() };
  // paper grain tile: sparse light specks, dark specks, short fibres
  const t = document.createElement('canvas'); t.width = t.height = 256; const g = t.getContext('2d'), id = g.createImageData(256, 256), r = prng(7);
  for (let i = 0; i < 65536; i++) { const v = r(); let a = 0, c = 255; if (v < .2) { c = 255; a = 16 + r() * 28; } else if (v < .32) { c = 50; a = 8 + r() * 14; } id.data[i * 4] = c; id.data[i * 4 + 1] = c < 100 ? 40 : 250; id.data[i * 4 + 2] = c < 100 ? 20 : 235; id.data[i * 4 + 3] = a; }
  g.putImageData(id, 0, 0); g.lineWidth = 1;
  for (let i = 0; i < 110; i++) { g.strokeStyle = r() < .5 ? 'rgba(255,255,255,.14)' : 'rgba(80,60,30,.07)'; const x = r() * 256, y = r() * 256, l = 5 + r() * 18, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  S.grain = S.a.getContext('2d').createPattern(t, 'repeat');
  // emboss filter: raised paper edges where colour changes between cut pieces
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.cssText = 'position:absolute;left:-9px;top:-9px';
  svg.innerHTML = '<filter id="pc-emb" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 1 0"/><feConvolveMatrix order="3" kernelMatrix="-2 -1 0 -1 1 1 0 1 2" divisor="1" bias="0.5" preserveAlpha="true" edgeMode="none"/></filter>';
  document.body.appendChild(svg);
  return S;
}

// horizontal + vertical strip warp: hand-cut, slightly irregular edges that breathe a little over time
function wobble(src, dst, amp, t, ph) {
  const x = dst.getContext('2d'), s = 6; x.clearRect(0, 0, W, H);
  const tt = t * 1.3 + ph;
  for (let y = 0; y < H; y += s) { const o = amp * (Math.sin(y * .031 + ph * 3 + tt * .7) * .7 + Math.sin(y * .0113 + ph + tt * .4) * .9); x.drawImage(src, 0, y, W, s, o, y, W, s); }
  const b = S.b.getContext('2d'); b.clearRect(0, 0, W, H); b.drawImage(dst, 0, 0);
  x.clearRect(0, 0, W, H);
  for (let xx = 0; xx < W; xx += s) { const o = amp * (Math.sin(xx * .027 + ph * 5 + tt * .6) * .7 + Math.sin(xx * .0097 + ph * 2 + tt * .5) * .9); x.drawImage(S.b, xx, 0, s, H, xx, o, s, H); }
  return dst;
}
function textured(c, grainA, relief, tmp) {
  const x = c.getContext('2d');
  x.save(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = grainA; x.fillStyle = S.grain; x.fillRect(0, 0, W, H); x.restore();
  if (relief > 0) {
    const e = tmp.getContext('2d'); e.clearRect(0, 0, W, H); e.filter = 'url(#pc-emb)'; e.drawImage(c, 0, 0); e.filter = 'none';
    e.globalCompositeOperation = 'destination-in'; e.drawImage(c, 0, 0); e.globalCompositeOperation = 'source-over';
    x.save(); x.globalCompositeOperation = 'overlay'; x.globalAlpha = relief; x.drawImage(tmp, 0, 0); x.restore();
  }
}
// rim light on the top-left edge of the silhouette (cut edge catching light)
function rim(c, tmp) {
  const e = tmp.getContext('2d'); e.clearRect(0, 0, W, H); e.globalCompositeOperation = 'source-over'; e.drawImage(c, 0, 0);
  e.globalCompositeOperation = 'destination-out'; e.drawImage(c, 1.6, 1.6); e.globalCompositeOperation = 'source-in'; e.fillStyle = 'rgba(255,255,248,.5)'; e.fillRect(0, 0, W, H); e.globalCompositeOperation = 'source-over';
  c.getContext('2d').drawImage(tmp, 0, 0);
}

// folded paper plant (two-tone facets)
function leaf(x, y, rot, s, light, dark, up) {
  return { x, y, rot, s, light, dark, up };
}
function drawLeaf(g, L, sway) {
  g.save(); g.translate(L.x, L.y); g.rotate(L.rot + sway); g.scale(L.s, L.s);
  const f = (pts, col) => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fillStyle = col; g.fill(); };
  f([[0, 0], [30, -70], [8, -190], [-26, -80]], L.light); f([[0, 0], [30, -70], [8, -190]], 'rgba(255,255,255,.10)');
  f([[0, 0], [56, -40], [90, -130], [30, -80]], L.dark); f([[0, 0], [56, -40], [30, -80]], 'rgba(0,0,0,.10)');
  f([[0, 0], [-62, -46], [-84, -128], [-26, -80]], L.dark); f([[0, 0], [-62, -46], [-26, -80]], 'rgba(0,0,0,.12)');
  g.restore();
}
const PLANTS = [
  [70, 1100, .1, 1.45, '#2fb37a', '#1f8a5b'], [150, 1110, -.28, 1.05, '#1f8a5b', '#2fb37a'], [18, 1110, .35, 1.0, '#46b37e', '#1a7a51'],
  [1840, 1100, -.1, 1.4, '#2fb37a', '#1f8a5b'], [1770, 1108, .26, 1.0, '#1f8a5b', '#2fb37a'], [1900, 1110, -.4, .95, '#46b37e', '#1a7a51'],
];

function sceneState(t, info) {
  const sc = info?.scenes || []; let k = 0; sc.forEach((s, i) => { if (t >= s.t0 - 1e-6) k = i; });
  const cur = sc[k], nxt = sc[k + 1]; return { k, cur, nxt };
}
// layer visibility 0..1 (scale of the layer about its base line); order: bg rises first / folds last, fg the other way round
function layerR(t, info, layer, fold) {
  const { k, cur, nxt } = sceneState(t, info); if (!cur) return 1;
  const d = layer === 'bg' ? [0, .08] : [.14, 0]; // [rise delay, fall delay]
  let r = 1;
  const rises = k > 0 ? cur.tr !== 'cut' : !info.hasChapter;
  if (rises) r = Math.min(r, bk((t - cur.t0 - d[0]) / fold));
  if (nxt && nxt.tr !== 'cut') r = Math.min(r, 1 - seg(t, cur.t1 - fold * .65 + d[1] * .5, cur.t1 - d[0] * .15));
  if (!nxt && 0) r = 1;
  return Math.max(0, r);
}

export function compose({ out, bg, fg, t, info, theme }) {
  const P = { wobble: 1.1, grain: .38, relief: .55, fold: .5, plants: true, ...(theme.params || {}) }; init(P);
  const x = out;
  // base: warm cardboard sheet
  x.fillStyle = '#efe6d2'; x.fillRect(0, 0, W, H);
  const { k, cur } = sceneState(t, info), lt = cur ? t - cur.t0 : t;
  const draw = (src, name, ph, base, o) => {
    const r = layerR(t, info, name, P.fold); if (r < .004) return r;
    let sc0 = src;
    if (o.warm) { const w = S.d.getContext('2d'); w.clearRect(0, 0, W, H); w.filter = o.warm; w.drawImage(src, 0, 0); w.filter = 'none'; w.globalCompositeOperation = 'multiply'; w.fillStyle = o.tint; w.fillRect(0, 0, W, H); w.globalCompositeOperation = 'destination-in'; w.drawImage(src, 0, 0); w.globalCompositeOperation = 'source-over'; sc0 = S.d; }
    const c = S.c; wobble(sc0, c, P.wobble, t, ph);
    textured(c, P.grain, P.relief, S.emb); if (o.rim) rim(c, S.emb);
    x.save();
    // parallax drift of the back plane
    if (o.par) { x.translate(960, 540); x.scale(1.025, 1.025); x.translate(-960 - lt * o.par, -540); }
    x.translate(0, base); x.scale(1, r); x.translate(0, -base);
    x.shadowColor = o.sc; x.shadowBlur = o.sb; x.shadowOffsetX = o.sx; x.shadowOffsetY = o.sy;
    x.drawImage(c, 0, 0); x.restore();
    if (r < .97) { x.fillStyle = `rgba(30,25,15,${.22 * (1 - r)})`; x.fillRect(0, base - 2, W, 5); }
    return r;
  };
  const rb = draw(bg, 'bg', 1.3, 880, { warm: 'saturate(1.35) sepia(.12) contrast(1.04)', tint: 'rgb(248,238,212)', par: 3.2, sc: 'rgba(30,25,15,.28)', sb: 10, sx: 0, sy: 5 });
  // plants: front parallax layer, rise with the fg plane
  const rf = layerR(t, info, 'fg', P.fold);
  const rpl = P.plants ? layerR(t, info, 'bg', P.fold) * .0 + Math.min(1, Math.max(rb, 0)) : 0;
  draw(fg, 'fg', 2.1, 930, { rim: 1, sc: 'rgba(45,32,12,.36)', sb: 8, sx: 2, sy: 5 });
  if (P.plants && rf > .004) {
    x.save(); const base = 1090; x.translate(0, base); x.scale(1, rf); x.translate(0, -base);
    x.shadowColor = 'rgba(25,30,20,.35)'; x.shadowBlur = 10; x.shadowOffsetX = 3; x.shadowOffsetY = -3;
    const g = S.a.getContext('2d'); g.clearRect(0, 0, W, H);
    PLANTS.forEach((L, i) => drawLeaf(g, leaf(L[0] - lt * (L[0] < 960 ? -1.2 : 1.2), L[1], L[2], L[3] * .9, L[4], L[5]), Math.sin(t * 1.1 + i * 1.7) * .018));
    textured(S.a, .6, 0, S.emb); x.drawImage(S.a, 0, 0); x.restore();
  }
  // overall paper: soft light falloff + fine grain
  const gr = x.createRadialGradient(960, 540, 420, 960, 540, 1250); gr.addColorStop(0, 'rgba(255,248,230,0)'); gr.addColorStop(1, 'rgba(120,90,40,.16)'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  x.save(); x.globalCompositeOperation = 'overlay'; x.globalAlpha = .12; x.fillStyle = S.grain; x.fillRect(0, 0, W, H); x.restore();
}

// ---- chapter card: a cream cardstock card on a kraft sheet (replaces the engine's green card via theme.custom.chapterCard) -----------------
const ioc = x => { x = Math.min(1, Math.max(0, x)); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const jr = prng(41);
export function chapterCard({ out: x, t, ch, end }) {
  init({}); const E = end, o1 = -(W + 360) * ioc((t - (E - 0.55)) / 0.5), o2 = -(W + 360) * ioc((t - (E - 0.42)) / 0.5);
  const gr = a => { x.save(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = S.grain; x.fillRect(0, 0, W, H); x.restore(); };
  // kraft backdrop sheet (leaves a little after the card)
  x.save(); x.translate(o2, 0); x.shadowColor = 'rgba(40,28,10,.45)'; x.shadowBlur = 28; x.shadowOffsetX = 10;
  x.fillStyle = '#d9c29a'; x.fillRect(-400, 0, W + 400, H); x.shadowColor = 'transparent';
  x.fillStyle = S.grain; x.globalAlpha = .9; x.fillRect(-400, 0, W + 400, H); x.globalAlpha = 1;
  const g = x.createRadialGradient(960, 540, 300, 960, 540, 1200); g.addColorStop(0, 'rgba(255,245,220,.25)'); g.addColorStop(1, 'rgba(120,85,40,.22)'); x.fillStyle = g; x.fillRect(-400, 0, W + 400, H);
  x.restore();
  // the card: drops in with a small overshoot and a slight tilt, then leaves to the left
  const inK = bk((t - 0.05) / 0.55), cx = 960, cy = 540, cw = 1500, chh = 690;
  x.save(); x.translate(o1, 0); x.translate(cx, cy + (1 - inK) * -140); x.rotate(-0.018 + (1 - inK) * 0.05); x.scale(.96 + .04 * inK, .96 + .04 * inK);
  x.globalAlpha = Math.min(1, inK * 2.5);
  const card = (px, py, w, h, fill, o = {}) => { x.save(); if (o.sh !== false) { x.shadowColor = 'rgba(45,30,10,.38)'; x.shadowBlur = o.sb ?? 26; x.shadowOffsetY = o.so ?? 14; x.shadowOffsetX = 4; } x.fillStyle = fill; x.beginPath(); x.roundRect(px, py, w, h, o.r ?? 10); x.fill(); x.shadowColor = 'transparent'; x.save(); x.clip(); x.globalCompositeOperation = 'source-over'; x.globalAlpha = o.g ?? .5; x.fillStyle = S.grain; x.fillRect(px, py, w, h); x.restore(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(px + .5, py + .5, w - 1, h - 1, o.r ?? 10); x.stroke(); x.restore(); };
  card(-cw / 2, -chh / 2, cw, chh, '#f8f1dc', { r: 14 });
  card(-cw / 2, -chh / 2, 118, chh, '#1f8a5b', { r: 14, sb: 10, so: 4, g: .6 });                  // green strip
  for (let i = 0; i < 5; i++) { x.save(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(-cw / 2 + 59, -chh / 2 + 70 + i * 140, 9, 0, 7); x.fill(); x.restore(); }  // punched holes
  const lx = -cw / 2 + 190;
  // kicker: small dark-green paper label, letters slightly off the line like handwriting
  const kt = String(ch.kicker || '').toUpperCase(); x.font = '700 34px Cap'; x.letterSpacing = '0px'; const kw = [...kt].reduce((a, c) => a + x.measureText(c).width + 5, 0);
  x.save(); x.translate(lx, -chh / 2 + 120); x.rotate(-0.025); card(-14, -34, kw + 70, 68, '#16724a', { r: 8, sb: 8, so: 5, g: .55 });
  x.fillStyle = '#e8f03a'; x.beginPath(); x.arc(14, 0, 8, 0, 7); x.fill(); x.fillStyle = '#fff'; x.textBaseline = 'middle'; let px = 40; const r = prng(7);
  for (const c of kt) { x.save(); x.translate(px, (r() - .5) * 5); x.rotate((r() - .5) * 0.09); x.fillText(c, 0, 2); x.restore(); px += x.measureText(c).width + 5; }
  x.restore();
  // title: paper-cut letters with a darker offset layer
  let size = 190; x.font = `800 ${size}px Cap`; const mw = x.measureText(ch.title).width; if (mw > 1180) size = Math.floor(size * 1180 / mw);
  const ta = Math.min(1, Math.max(0, (t - 0.3) / 0.45)), ty = 70 + (1 - ioc(ta)) * 70; x.save(); x.globalAlpha = ta * Math.min(1, inK * 2.5); x.font = `800 ${size}px Cap`; x.textBaseline = 'alphabetic';
  x.fillStyle = 'rgba(45,30,10,.22)'; x.fillText(ch.title, lx + 8, ty + 10); x.fillStyle = '#16724a'; x.fillText(ch.title, lx + 4, ty + 5); x.fillStyle = '#1f8a5b'; x.fillText(ch.title, lx, ty);
  x.save(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = .35; x.fillStyle = S.grain; x.fillRect(lx - 20, ty - size, 1300, size * 1.3); x.restore(); x.restore();
  // underline strip (paper strip pulled out)
  const bw = ioc((t - 0.8) / 0.45); if (bw > 0) card(lx, ty + 60, 280 * bw, 20, '#e8f03a', { r: 6, sb: 6, so: 3, g: .4 });
  // cut-paper dots in the corners of the card
  card(cw / 2 - 170, -chh / 2 + 52, 54, 54, '#2fb37a', { r: 27, sb: 6, so: 4 }); card(cw / 2 - 90, chh / 2 - 120, 38, 38, '#e8f03a', { r: 19, sb: 6, so: 4 }); card(cw / 2 - 260, chh / 2 - 82, 26, 26, '#fff', { r: 13, sb: 5, so: 3 });
  x.restore();
}
