// Loads project data + theme, exposes window.renderAt(t) (pure function of t) and window.ready.
import * as G from './gfx.js';
import { loadTheme, compose } from './theme.js';
import { buildTimeline, captionChunks } from './timeline.js';

const q = new URLSearchParams(location.search), base = (q.get('project') || '/project').replace(/\/$/, '');
const get = async (f, opt) => { const r = await fetch(`${base}/${f}`); if (!r.ok) { if (opt) return null; throw new Error(`cannot load ${f}`); } return r.json(); };
const out = document.getElementById('out').getContext('2d');

window.ready = (async () => {
  const [scenesDoc, timing, project, script] = await Promise.all([get('scenes.json'), get('timing.json'), get('project.json'), get('script.json', true)]);
  const styleName = q.get('style') || project.style || 'flat-vector';
  const theme = await loadTheme(styleName, G.C);
  const { SCENE_TYPES } = await import('/library/scenes.js');
  const { drawCard } = await import('/library/ui.js');
  await Promise.all([600, 700, 800].map(w => Promise.all([document.fonts.load(`${w} 40px Cap`), document.fonts.load(`${w} 40px Cap`, 'ąłŻ')])));
  const scenes = scenesDoc.scenes, tl = buildTimeline(scenes, timing, scenesDoc.chapter);
  // images
  const names = new Set(); (function walk(o) { if (typeof o === 'string') { if (/\.(png|jpe?g|webp|svg|gif)$/i.test(o)) names.add(o); } else if (o && typeof o === 'object') Object.values(o).forEach(walk); })(scenes.map(s => s.params));
  const images = {}; await Promise.all([...names].map(n => new Promise(res => { const im = new Image(); im.onload = () => { images[n] = im; res(); }; im.onerror = () => res(); im.src = `${base}/${n}`; })));
  const lang = project.lang || 'nb';
  const prepared = tl.scenes.map(sc => { const T = SCENE_TYPES[sc.scene.type]; if (!T) throw new Error('unknown scene type ' + sc.scene.type); const env = { sc, lang, images, project }; return { sc, T, S: T.prepare(sc.scene.params || {}, env) }; });
  globalThis.ENGINE_PREPARED = prepared;   // scenes with their resolved params/events, for themes that draw whole scenes themselves (sticker)
  const chunks = script ? captionChunks(script, timing) : [];
  // chip spans: consecutive scenes with the same chip merge
  const chips = []; prepared.forEach(({ sc }) => { const c = sc.scene.chip; if (!c) return; const last = chips[chips.length - 1]; if (last && last.tag === c.tag && last.title === c.title && Math.abs(last.end - sc.t0) < 0.01) last.end = sc.t1; else chips.push({ tag: c.tag, title: c.title, start: sc.chipStart, end: sc.t1 }); });
  const cap = document.querySelector('#cap span'), capBox = document.getElementById('cap'), chip = document.getElementById('chip'), ci = chip.children[0], cb = chip.children[1];
  const ch = scenesDoc.chapter;

  function wipe(t, t0, d = 0.34) {
    const a = G.seg(t, t0 - d, t0), b = G.seg(t, t0, t0 + d); if (a <= 0 || b >= 1) return;
    G.setCtx(out); G.wipe(t, t0, d);
  }
  function chapterCard(t) {
    if (!ch || t > tl.chapterEnd + 0.1) return; G.setCtx(out);
    if (theme.custom?.chapterCard) { theme.custom.chapterCard({ out, t, ch, end: tl.chapterEnd }); return; }   // optional theme-drawn chapter card (paper-cutout: cardstock card)
    const { W, H, seg, ioc, ctx } = G; const E = tl.chapterEnd;
    const o1 = -(W + 320) * ioc(seg(t, E - 0.46, E + .04)), o2 = -(W + 320) * ioc(seg(t, E - .38, E + .07));
    if (t < 0.08) { ctx.fillStyle = G.C.green; ctx.fillRect(0, 0, W, H); return; }
    const shape = () => { ctx.beginPath(); ctx.moveTo(-400, 0); ctx.lineTo(W, 0); ctx.quadraticCurveTo(W + 220, H / 2, W, H); ctx.lineTo(-400, H); ctx.closePath(); };
    ctx.save(); ctx.translate(o2, 0); ctx.fillStyle = G.C.green2; shape(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(o1, 0); shape(); ctx.clip(); drawCard(t, 0.08, ch.kicker, ch.title, null); ctx.restore();
  }
  const sceneAt = t => { let k = 0; prepared.forEach((p, i) => { if (t >= p.sc.t0 - 1e-6) k = i; }); return prepared[k]; };

  const sceneTr = i => { const q = prepared[i], pc = prepared[i - 1]?.sc.scene.chip, cc = q.sc.scene.chip, same = cc && pc && cc.title === pc.title && cc.tag === pc.tag; return q.sc.scene.transition || (same ? 'cut' : 'wipe'); };
  window.renderAt = t => {
    const { W, H } = G;
    globalThis.THEME_FRAME = { n: (globalThis.THEME_FRAME?.n || 0) + 1, t, objs: [], labels: [] };   // per-frame registry for theme hooks (objects, labels), see library/items.js themeLabel and actors.js scope
    for (const c of [G.ctxBg, G.ctxFg]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); }
    const p = sceneAt(t), prog = G.clamp((t - p.sc.t0) / Math.max(1, p.sc.t1 - p.sc.t0));
    const cam = p.T.camera?.(p.S, t) || { z: 1, fx: 960, fy: 560 }, z = cam.z * (1 + 0.035 * G.io(prog));   // idle drift keeps held scenes alive
    for (const c of [G.ctxBg, G.ctxFg]) { c.save(); c.translate(cam.fx, cam.fy); c.scale(z, z); c.translate(-cam.fx, -cam.fy); }
    G.setCtx(G.ctxFg); if (!globalThis.THEME_HOOKS?.takeover) p.T.draw(p.S, t);   // takeover: the theme's compose draws the scene itself
    for (const c of [G.ctxBg, G.ctxFg]) c.restore();
    compose(out, G.cvBg, G.cvFg, theme, t, { scenes: prepared.map((q, i) => ({ t0: q.sc.t0, t1: q.sc.t1, tr: sceneTr(i) })), chapterEnd: tl.chapterEnd, hasChapter: !!ch, chapter: ch, idx: prepared.indexOf(p) });
    prepared.forEach((q, i) => { const pc = prepared[i - 1]?.sc.scene.chip, cc = q.sc.scene.chip, same = cc && pc && cc.title === pc.title && cc.tag === pc.tag, tr = q.sc.scene.transition || (same ? 'cut' : 'wipe'); if (i > 0 && tr === 'wipe' && !theme.noWipe) wipe(t, q.sc.t0); });
    chapterCard(t);
    G.setCtx(G.ctxFg);
    const c = chunks.find(c => t >= c.start && t < c.end);
    if (!c) capBox.style.opacity = 0; else { cap.textContent = c.text; capBox.style.opacity = Math.max(0, Math.min(1, (t - c.start) / 0.12, (c.end - t) / 0.12)); }
    const k = chips.find(k => t >= k.start && t < k.end);
    if (!k) chip.style.opacity = 0; else { ci.textContent = k.tag; cb.textContent = k.title; chip.style.opacity = Math.max(0, Math.min(1, (t - k.start) / 0.25, (k.end - t) / 0.25)); }
  };
  import('./debug.js').then(m => m.installLayout({ prepared, sceneAt, renderAt: window.renderAt })).catch(() => { });   // layout report for scripts/check.mjs (inert unless window.layoutAt is called)
  window.engineInfo = { duration: tl.duration, scenes: tl.scenes.map(s => ({ id: s.id, t0: s.t0, t1: s.t1, len: s.len, hold: s.hold })), chapterEnd: tl.chapterEnd };
})().catch(e => { window.initError = String(e.stack || e); console.error(window.initError); });
