// Theme = data (styles/<name>/theme.json) + optional styles/<name>/theme.js. See styles/README.md.
const pool = [];
function canvas(i) { if (!pool[i]) { pool[i] = document.createElement('canvas'); pool[i].width = 1920; pool[i].height = 1080; } return pool[i]; }
const dst = src => (src === canvas(2) ? canvas(4) : canvas(2));
const grainCache = {};
function grain(size, seed) { const k = size + ':' + seed; if (grainCache[k]) return grainCache[k]; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), id = x.createImageData(256, 256); let s = seed; for (let i = 0; i < id.data.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const v = 128 + ((s >>> 24) - 128) * 0.9; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } x.putImageData(id, 0, 0); return grainCache[k] = c; }
const ring = (px, n = 16) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.2832) * px, Math.sin(i / n * 6.2832) * px]);

// ops take (src canvas, params) and return a canvas (may be a pool canvas). Pool slots 0..3 are scratch.
const OPS = {
  filter: (src, o) => { const c = dst(src), x = c.getContext('2d'); x.clearRect(0, 0, 1920, 1080); x.filter = o.css; x.drawImage(src, 0, 0); x.filter = 'none'; return c; },
  alpha: (src, o) => { const c = dst(src), x = c.getContext('2d'); x.clearRect(0, 0, 1920, 1080); x.globalAlpha = o.a; x.drawImage(src, 0, 0); x.globalAlpha = 1; return c; },
  under: (src, o) => { const c = dst(src), x = c.getContext('2d'); x.clearRect(0, 0, 1920, 1080); x.fillStyle = o.color; x.fillRect(0, 0, 1920, 1080); x.drawImage(src, 0, 0); return c; },
  // silhouette dilated by px in colour, original on top
  outline: (src, o) => {
    const sil = canvas(3), s = sil.getContext('2d'); s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, 1920, 1080); s.drawImage(src, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = o.color; s.fillRect(0, 0, 1920, 1080);
    const c = dst(src), x = c.getContext('2d'); x.clearRect(0, 0, 1920, 1080);
    for (const [dx, dy] of [...ring(o.px), ...ring(o.px * .55, 10)]) x.drawImage(sil, dx, dy);
    x.drawImage(src, 0, 0); return c;
  },
  // outline ring only (line drawing); keep = alpha of the original inside
  line: (src, o) => {
    const sil = canvas(3), s = sil.getContext('2d'); s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, 1920, 1080); s.drawImage(src, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = o.color; s.fillRect(0, 0, 1920, 1080);
    const c = dst(src), x = c.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 1920, 1080);
    for (const [dx, dy] of ring(o.px, 12)) x.drawImage(sil, dx, dy);
    x.globalCompositeOperation = 'destination-out'; x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-over';
    if (o.keep) { x.globalAlpha = o.keep; x.drawImage(src, 0, 0); x.globalAlpha = 1; }
    return c;
  },
  shadow: (src, o) => { const c = dst(src), x = c.getContext('2d'); x.clearRect(0, 0, 1920, 1080); x.shadowColor = o.color; x.shadowBlur = o.blur ?? 10; x.shadowOffsetX = o.dx ?? 0; x.shadowOffsetY = o.dy ?? 8; x.drawImage(src, 0, 0); x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetX = x.shadowOffsetY = 0; return c; },
};
// post ops draw straight on the output context
const POST = {
  grid: (x, o) => { x.save(); x.strokeStyle = o.color; x.globalAlpha = o.alpha ?? 0.25; x.lineWidth = 1.5; const st = o.step || 60; x.beginPath(); for (let i = 0; i <= 1920; i += st) { x.moveTo(i, 0); x.lineTo(i, 1080); } for (let j = 0; j <= 1080; j += st) { x.moveTo(0, j); x.lineTo(1920, j); } x.stroke(); x.globalAlpha = (o.alpha ?? .25) * 1.8; x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i <= 1920; i += st * 5) { x.moveTo(i, 0); x.lineTo(i, 1080); } for (let j = 0; j <= 1080; j += st * 5) { x.moveTo(0, j); x.lineTo(1920, j); } x.stroke(); x.restore(); },
  grain: (x, o) => { const g = grain(256, o.seed || 7); x.save(); x.globalAlpha = o.amount ?? 0.1; x.globalCompositeOperation = o.mode || 'overlay'; x.fillStyle = x.createPattern(g, 'repeat'); x.fillRect(0, 0, 1920, 1080); x.restore(); },
  vignette: (x, o) => { const g = x.createRadialGradient(960, 540, 400, 960, 540, 1150); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${o.amount ?? .25})`); x.fillStyle = g; x.fillRect(0, 0, 1920, 1080); },
  tint: (x, o) => { x.save(); x.globalCompositeOperation = o.mode || 'multiply'; x.globalAlpha = o.alpha ?? 1; x.fillStyle = o.color; x.fillRect(0, 0, 1920, 1080); x.restore(); },
  scanlines: (x, o) => { x.save(); x.globalAlpha = o.alpha ?? .06; x.fillStyle = '#000'; for (let j = 0; j < 1080; j += 4) x.fillRect(0, j, 1920, 2); x.restore(); },
};
export async function loadTheme(name, C) {
  const theme = await (await fetch(`/styles/${name}/theme.json`)).json();
  if (theme.palette) Object.assign(C, theme.palette);
  let custom = null; if (theme.module) { try { custom = await import(`/styles/${name}/${theme.module}`); } catch (e) { console.warn('theme module failed', e.message); } }
  return { ...theme, custom };
}
const run = (cv, ops) => { let c = cv; for (const o of ops || []) { const f = OPS[o.op]; if (f) c = f(c, o); } return c; };
// compose bg + fg canvases onto out ctx
export function compose(out, bgCv, fgCv, theme, t, info) {
  out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over'; out.filter = 'none';
  if (theme.custom?.compose) { theme.custom.compose({ out, bg: bgCv, fg: fgCv, t, OPS, POST, run, theme, info }); return; }
  // bg ops run in pool slot 2/3; copy result into slot 0 before running fg ops (they reuse slots)
  const b0 = canvas(0), bx = b0.getContext('2d'); bx.clearRect(0, 0, 1920, 1080); bx.drawImage(run(bgCv, theme.bg), 0, 0);
  const f1 = canvas(1), fx = f1.getContext('2d'); fx.clearRect(0, 0, 1920, 1080); fx.drawImage(run(fgCv, theme.fg), 0, 0);
  out.drawImage(b0, 0, 0); out.drawImage(f1, 0, 0);
  for (const o of theme.post || []) POST[o.op]?.(out, o);
  theme.custom?.post?.({ out, t, POST });
}
