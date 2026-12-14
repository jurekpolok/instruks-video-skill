// Sticker explainer = the approved original (style-previews-3/styles/sticker-explainer-v2) run as the renderer.
//   original.js  verbatim drawing layer of the original (people, props, word stickers, pop-in, backdrops + peel wipe)
//   scenes.js    maps each skill scene type to the original's shot layouts (hero prop + 1-2 people + word stickers; line-up; phone) with the plan's data
//   this file    binds the original to the engine: THEME_HOOKS.takeover = the engine does not draw the library scene, compose() does (original canvas pipeline),
//                backdrops per scene group (green, cream, green, navy ...) with the original's peel wipe, chapter card = the original's chapter().
import * as O from './original.js';
import { SCENES, chapter } from './scenes.js';
const { BCC, NAVY, CREAM, DEEP, CHAR } = O;
globalThis.THEME_HOOKS = Object.assign(globalThis.THEME_HOOKS || {}, { takeover: true });
const mkc = () => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; return c; };
const ocv = mkc(), octx = ocv.getContext('2d');
globalThis.THEME_LAYERS = [...(globalThis.THEME_LAYERS || []), ocv];   // scripts/check.mjs sees what is drawn on it (word stickers, shadows, cards)
const SEQ = [[BCC.green, 'rgba(255,255,255,.07)'], [CREAM, 'rgba(120,90,30,.07)'], [BCC.green, 'rgba(255,255,255,.07)'], [NAVY, 'rgba(255,255,255,.06)'], [CREAM, 'rgba(120,90,30,.07)'],
  [DEEP, 'rgba(255,255,255,.06)'], [CREAM, 'rgba(120,90,30,.07)'], [NAVY, 'rgba(255,255,255,.06)'], [CHAR, 'rgba(255,255,255,.05)'], [BCC.green, 'rgba(255,255,255,.07)']];   // the original's backdrop order
let built = null;
function backdrops(info) {
  const key = info.scenes.map(s => s.t0.toFixed(2) + s.tr).join('|') + info.hasChapter;
  if (built === key) return; built = key;
  O.BGS.length = 0; let g = -1;
  if (info.hasChapter) O.BGS.push([0, ...SEQ[0]]);
  const group = [];
  info.scenes.forEach((s, i) => { if (i === 0 || s.tr === 'wipe') { g++; const k = (g + (info.hasChapter ? 1 : 0)) % SEQ.length; O.BGS.push([i === 0 ? (info.hasChapter ? info.chapterEnd : 0) : s.t0, ...SEQ[k]]); } });
  O.buildBg();
}
const LAB = { sc: null };
export function compose({ out, t, info }) {
  const prep = globalThis.ENGINE_PREPARED; if (!prep) { out.fillStyle = BCC.green; out.fillRect(0, 0, 1920, 1080); return; }
  backdrops(info);
  O.setT(t); O.setCtx(out); out.globalAlpha = 1; O.drawBg(t);
  octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalAlpha = 1; octx.clearRect(0, 0, 1920, 1080); O.setCtx(octx);
  if (info.hasChapter && t < info.chapterEnd + .1) chapter({ end: info.chapterEnd }, info.chapter);
  else {
    const i = info.idx, p = prep[i], sc = p.sc, last = i === prep.length - 1;
    const first = i === 0 && info.hasChapter, B = first ? Math.max(sc.t0, info.chapterEnd) : sc.t0;
    const params = sc.scene.params || {};
    const Q = { t, sc, S: p.S, p: params, B, out: last ? 99 : sc.t1 - .3, ev: p.S.events || [], env: p.S.env, lang: p.S.lang || 'nb', propKind: id => (params.props || []).find(q => q.id === id)?.kind };
    SCENES[sc.scene.type]?.(Q);
  }
  octx.globalAlpha = 1; out.drawImage(ocv, 0, 0);
}
export const chapterCard = () => { };   // chapter drawn inside compose (needs the backdrop under it)
