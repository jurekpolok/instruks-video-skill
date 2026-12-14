// Sticker explainer = canvas port of "51 Sticker explainer" (deenukhan/animation-styles, MIT, see LICENSE-animation-styles + NOTES.md).
//   kit.js     drawing vocabulary: die-cut stickers (white 46-wide outline under a 10-wide ink outline, flat fills, highlight streaks, drop shadow), Lilita One word
//              stickers, burst, slap entrance, 2-frame sampling / 4-frame hops / jitter, blue paper-textured backdrop, people, props, icons
//   scenes.js  maps each skill scene type to shots (hero prop + max 2 people + word stickers; cards; screens) with the plan's data only
//   this file  binds it to the engine: THEME_HOOKS.takeover (engine skips the library scene), compose() draws backdrop + scene on its own canvas (THEME_LAYERS),
//              backdrop per scene group (blue first, then teal / pink / yellow), chapter card, sticker styling of the HTML chip + caption.
import * as O from './kit.js';
import { SCENES, chapter } from './scenes.js';
globalThis.THEME_HOOKS = Object.assign(globalThis.THEME_HOOKS || {}, { takeover: true });
await Promise.all([document.fonts.load('400 40px Lilita'), document.fonts.load('400 40px Lilita', 'ÅØÆąłŻ')]);
const st = document.createElement('style');
st.textContent = `
#cap span{font:700 46px/1.15 'Cap',sans-serif;color:#231613;background:#fff;padding:12px 30px;border-radius:26px;border:6px solid #231613;box-shadow:0 0 0 14px #fff,5px 14px 12px 14px rgba(10,22,96,.5)}
#chip i{font:400 30px/1 'Lilita','Cap',sans-serif;letter-spacing:.04em;color:#231613;background:#FFD23F;padding:9px 18px;border-radius:14px;border:5px solid #231613;box-shadow:0 0 0 8px #fff,4px 9px 9px 8px rgba(10,22,96,.5);transform:rotate(-3deg)}
#chip b{font:400 46px/1 'Lilita','Cap',sans-serif;color:#231613;background:#fff;padding:12px 24px;border-radius:18px;border:5px solid #231613;box-shadow:0 0 0 8px #fff,4px 9px 9px 8px rgba(10,22,96,.5);transform:rotate(1.5deg);margin-top:12px}
#chip{gap:6px;left:64px;top:56px}`;
document.head.appendChild(st);
const mkc = () => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; return c; };
const ocv = mkc(), octx = ocv.getContext('2d');
globalThis.THEME_LAYERS = [...(globalThis.THEME_LAYERS || []), ocv];   // scripts/check.mjs sees what is drawn on it
// backdrop sequence: blue (default, first) then other saturated flats of the same family; [colour, shadow colour]
const SEQ = [[O.BLUE, 'rgba(10,22,96,.55)'], [O.T2, 'rgba(4,60,50,.55)'], [O.BLUE, 'rgba(10,22,96,.55)'], [O.PK, 'rgba(110,10,40,.5)'], [O.BLUE, 'rgba(10,22,96,.55)'], [O.Y, 'rgba(110,70,0,.5)'], [O.BLUE, 'rgba(10,22,96,.55)'], [O.T2, 'rgba(4,60,50,.55)']];
let built = null;
function backdrops(info) {
  const key = info.scenes.map(s => s.t0.toFixed(2) + s.tr).join('|') + info.hasChapter;
  if (built === key) return; built = key;
  O.BGS.length = 0; let g = -1;
  if (info.hasChapter) O.BGS.push([0, ...SEQ[0]]);
  info.scenes.forEach((s, i) => { if (i === 0 || s.tr === 'wipe') { g++; const k = (g + (info.hasChapter ? 1 : 0)) % SEQ.length; O.BGS.push([i === 0 ? (info.hasChapter ? info.chapterEnd : 0) : s.t0, ...SEQ[k]]); } });
  O.buildBg();
}
export function compose({ out, t, info }) {
  const prep = globalThis.ENGINE_PREPARED; if (!prep) { out.fillStyle = O.BLUE; out.fillRect(0, 0, 1920, 1080); return; }
  backdrops(info);
  O.setT(t); O.setCtx(out); out.globalAlpha = 1; O.drawBg(t);
  octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalAlpha = 1; octx.clearRect(0, 0, 1920, 1080); O.setCtx(octx);
  if (info.hasChapter && t < info.chapterEnd + .1) chapter({ end: info.chapterEnd }, info.chapter);
  else {
    const i = info.idx, p = prep[i], sc = p.sc, last = i === prep.length - 1;
    const first = i === 0 && info.hasChapter, B = first ? Math.max(sc.t0, info.chapterEnd) : sc.t0;
    const params = sc.scene.params || {};
    const tq = O.T4_();   // motion in 4-frame hops
    const Q = { t: tq, sc, S: p.S, p: params, B, out: last ? 99 : sc.t1 - .3, ev: p.S.events || [], env: p.S.env, lang: p.S.lang || 'nb', propKind: id => (params.props || []).find(q => q.id === id)?.kind };
    SCENES[sc.scene.type]?.(Q);
  }
  octx.globalAlpha = 1; out.drawImage(ocv, 0, 0);
}
export const chapterCard = () => { };
