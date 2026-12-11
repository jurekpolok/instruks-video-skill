// Layout report for tooling (scripts/check.mjs). Not used while rendering: the layer contexts' drawing methods are only wrapped
// for the duration of one window.layoutAt(t) call, so normal renders pay nothing.
//   window.layoutAt(t)  -> { t, scene, cam, items:[...], persons:[...], sig:[...] }   (screen space, 1920x1080)
//     items: {k:'text'|'image'|'box', layer:'fg'|'bg', x0,y0,x1,y1, a (alpha), s (text), sz (font px), w (box w), h}
//     persons: {id, x0,y0,x1,y1}  boxes of visible cast members (approx 110*s x 430*s, feet on the floor line)
//     sig: flat [x0,y0,x1,y1,alpha*100, ...] of every filled/stroked shape, drift-free, for motion comparison
//   window.layoutInfo   -> [{id,t0,t1,chipStart,type,events:[{T,do,dur}]}]
import * as G from './gfx.js';

const NAMES = ['beginPath', 'moveTo', 'lineTo', 'rect', 'roundRect', 'arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage'];
const measure = CanvasRenderingContext2D.prototype.measureText;

export function installLayout({ prepared, sceneAt, renderAt }) {
  let rec = null, path = null;
  const extra = () => globalThis.THEME_LAYERS || [];   // canvases a theme draws objects on (sticker per-object pass); count as fg
  const layerOf = c => (c.canvas === G.cvBg ? 'bg' : c.canvas === G.cvFg || extra().includes(c.canvas) ? 'fg' : null);
  const pt = (c, x, y) => { const m = c.getTransform(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; };
  const add = (c, pts) => { if (!path) return; for (const [x, y] of pts) { const q = pt(c, x, y); path.x0 = Math.min(path.x0, q[0]); path.y0 = Math.min(path.y0, q[1]); path.x1 = Math.max(path.x1, q[0]); path.y1 = Math.max(path.y1, q[1]); } };
  const box = (c, x, y, w, h) => { const p = [pt(c, x, y), pt(c, x + w, y), pt(c, x, y + h), pt(c, x + w, y + h)]; return { x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), y0: Math.min(...p.map(q => q[1])), y1: Math.max(...p.map(q => q[1])) }; };
  const W = {
    beginPath(c) { path = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, n: 0, rr: null }; },
    moveTo(c, x, y) { add(c, [[x, y]]); if (path) path.n++; },
    lineTo(c, x, y) { add(c, [[x, y]]); if (path) path.n++; },
    rect(c, x, y, w, h) { add(c, [[x, y], [x + w, y + h], [x + w, y], [x, y + h]]); if (path) path.n++; },
    roundRect(c, x, y, w, h) { add(c, [[x, y], [x + w, y + h], [x + w, y], [x, y + h]]); if (path) { path.n++; path.rr = path.rr === null && path.n === 1 ? { w, h } : false; } },
    arc(c, x, y, r) { add(c, [[x - r, y - r], [x + r, y + r]]); if (path) path.n += 2; },
    ellipse(c, x, y, rx, ry) { add(c, [[x - rx, y - ry], [x + rx, y + ry]]); if (path) path.n += 2; },
    quadraticCurveTo(c, a, b, x, y) { add(c, [[a, b], [x, y]]); if (path) path.n++; },
    bezierCurveTo(c, a, b, d, e, x, y) { add(c, [[a, b], [d, e], [x, y]]); if (path) path.n++; },
    fill(c) { shape(c, true); }, stroke(c) { shape(c, false); },
    fillRect(c, x, y, w, h) { const l = layerOf(c); if (!l || !rec) return; const b = box(c, x, y, w, h); rec.sig.push(b, c.globalAlpha); if (w >= 80 && h >= 36 && w < 1800) rec.items.push({ k: 'box', layer: l, ...b, a: c.globalAlpha }); },
    strokeRect(c, x, y, w, h) { const l = layerOf(c); if (!l || !rec) return; rec.sig.push(box(c, x, y, w, h), c.globalAlpha); },
    fillText(c, s, x, y) { text(c, s, x, y); }, strokeText() { },
    drawImage(c, im, ...a) { const l = layerOf(c); if (!l || !rec || !(im instanceof HTMLImageElement)) return; const [dx, dy, dw, dh] = a.length >= 8 ? a.slice(4) : a.length >= 4 ? a : [a[0], a[1], im.width, im.height]; rec.items.push({ k: 'image', layer: l, ...box(c, dx, dy, dw, dh), a: c.globalAlpha }); },
  };
  function shape(c, filled) {
    const l = layerOf(c); if (!l || !rec || !path || path.x1 < path.x0) return; const b = { x0: path.x0, y0: path.y0, x1: path.x1, y1: path.y1 };
    rec.sig.push(b, c.globalAlpha);
    if (filled && path.rr && path.n === 1 && path.rr.w >= 80 && path.rr.h >= 36 && b.x1 - b.x0 < 1800) rec.items.push({ k: 'box', layer: l, ...b, a: c.globalAlpha });
  }
  function text(c, s, x, y) {
    const l = layerOf(c); if (!l || !rec || !String(s).trim()) return; const m = measure.call(c, String(s));
    const b = box(c, x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, m.actualBoundingBoxLeft + m.actualBoundingBoxRight, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    const sz = +(/(\d+(?:\.\d+)?)px/.exec(c.font) || [0, 0])[1] * Math.hypot(c.getTransform().a, c.getTransform().b);
    rec.items.push({ k: 'text', layer: l, ...b, a: c.globalAlpha, s: String(s), sz }); rec.sig.push(b, c.globalAlpha);
  }
  // wrap the two layer contexts (instance level, on top of whatever a theme already patched), restore afterwards
  const saved = [];
  const patch = on => {
    if (on) for (const c of [G.ctxBg, G.ctxFg, ...extra().map(x => x.getContext('2d'))]) for (const n of NAMES) { const own = Object.prototype.hasOwnProperty.call(c, n), cur = c[n]; saved.push([c, n, own, cur]); c[n] = function (...a) { try { W[n]?.(this, ...a); } catch (e) { } return cur.apply(this, a); }; }
    else { for (const [c, n, own, cur] of saved.reverse()) { if (own) c[n] = cur; else delete c[n]; } saved.length = 0; }
  };
  const visAt = (o, t, hid) => { let v = !hid; for (const q of o.vis || []) if (q.T <= t) v = q.v; return v; };

  window.layoutInfo = prepared.map(p => ({ id: p.sc.id, type: p.sc.scene.type, t0: p.sc.t0, t1: p.sc.t1, chipStart: p.sc.chipStart, events: (p.S.events || []).map(e => ({ T: e.T, do: e.do, dur: e.dur })) }));
  window.layoutAt = t => {
    const p = sceneAt(t), prog = G.clamp((t - p.sc.t0) / Math.max(1, p.sc.t1 - p.sc.t0));
    const cam = p.T.camera?.(p.S, t) || { z: 1, fx: 960, fy: 560 }, d = 1 + 0.035 * G.io(prog), z = cam.z * d;
    rec = { items: [], sig: [] }; patch(true);
    try { renderAt(t); } finally { patch(false); }
    const R = rec; rec = null; path = null;
    const toScreen = (x, y) => [cam.fx + (x - cam.fx) * z, cam.fy + (y - cam.fy) * z];
    const persons = [];
    for (const c of p.S.cast || []) {
      const f = p.S.frames?.[c.id]; if (!f || !visAt(c, t, c.hidden)) continue;
      const hw = 55 * f.s, h = 430 * f.s, fy = p.S.fy + (c.dy || 0), a = toScreen(f.x - hw, fy - h), b = toScreen(f.x + hw, fy);
      persons.push({ id: c.id, x0: a[0], y0: a[1], x1: b[0], y1: b[1] });
    }
    const r1 = v => Math.round(v);
    const sig = []; for (let i = 0; i < R.sig.length; i += 2) { const b = R.sig[i], a = R.sig[i + 1]; const u = (x, y) => [cam.fx + (x - cam.fx) / d, cam.fy + (y - cam.fy) / d]; const q0 = u(b.x0, b.y0), q1 = u(b.x1, b.y1); sig.push(r1(q0[0]), r1(q0[1]), r1(q1[0]), r1(q1[1]), r1(a * 100)); }
    return { t, scene: p.sc.id, cam: { z: cam.z, fx: cam.fx, fy: cam.fy }, items: R.items.map(i => ({ ...i, x0: r1(i.x0), y0: r1(i.y0), x1: r1(i.x1), y1: r1(i.y1) })), persons: persons.map(q => ({ ...q, x0: r1(q.x0), y0: r1(q.y0), x1: r1(q.x1), y1: r1(q.y1) })), sig };
  };
}
