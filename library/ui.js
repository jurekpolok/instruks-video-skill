// UI-style scene types: device-screen, picture-insert, sign-label, warning, steps-overview, summary, title-card, checklist.
import { ctx, W, H, FY, C, clamp, lerp, seg, io, outBack, outCubic, mod, win, kf, rr, fillRR, circ, ell, poly, line, stroke, txt, pill, check, sparkle, onBg, onFg } from '../engine/gfx.js';
import * as I from './items.js';
import * as P from './props.js';
import { place } from './places.js';
import { resolveEvents } from '../engine/timeline.js';

const COL = { green: C.green, red: C.red, yellow: C.yellow, blue: C.blue, orange: C.orange, ink: C.ink };
const pc = c => COL[c] || c || C.green;
export function fit(s, maxW, size, weight = 800) { ctx.font = `${weight} ${size}px Cap`; const w = ctx.measureText(s).width; return w > maxW ? Math.max(14, size * maxW / w) : size; }
export function wrap(s, maxW, size, weight = 700) { ctx.font = `${weight} ${size}px Cap`; const out = []; let cur = ''; for (const w of String(s).split(' ')) { const t2 = cur ? cur + ' ' + w : w; if (ctx.measureText(t2).width > maxW && cur) { out.push(cur); cur = w; } else cur = t2; } if (cur) out.push(cur); return out; }
const base = (params, env, extra = {}) => ({ params, env, sc: env.sc, lang: env.lang, events: resolveEvents(params.events, env.sc).map(e => ({ dur: 1, ...e })), ...extra });
const evsOf = (S, d, f = () => true) => S.events.filter(e => e.do === d && f(e));
// reveal time of element key (id | index): first matching reveal/show event, else scene start + stagger
function appear(S, key, idx, t, stagger = 0.14) {
  const ev = S.events.find(e => (e.do === 'reveal' || e.do === 'show') && (e.target === key || e.target === idx + 1 || e.target === 'item' + (idx + 1) || e.target === 'step' + (idx + 1)));
  const anyReveal = S.events.some(e => e.do === 'reveal' && (e.target !== undefined));
  const T = ev ? ev.T : (anyReveal ? 1e9 : S.sc.chipStart + 0.25 + idx * stagger);
  return outBack(seg(t, T, T + 0.45), 1.3);
}
const tid = (id, i) => [id, i + 1, 'item' + (i + 1), 'step' + (i + 1), 'row' + (i + 1)];
const hit = (e, id, i) => e.target !== undefined && tid(id, i).includes(e.target);
const tickK = (S, id, i, t, d = 'tick') => { const e = S.events.find(e => e.do === d && hit(e, id, i)); return e ? seg(t, e.T, e.T + 0.35) : 0; };
const bg = (S, name = 'plain') => onBg(() => place(S.params.place || name, 0, {}));
const sh = I.sh;

// -------------------------------------------------- device + screens
const DEV = { phone: { w: 470, h: 820, sw: 470, sh: 820 }, tablet: { w: 980, h: 700, sw: 980, sh: 700 }, laptop: { w: 1060, h: 640, sw: 1060, sh: 640 } };
// shared app chrome: status strip (time, signal, battery), title bar with avatar dot and subtitle; returns the bar height
function appBar(sp, w, h, t, sub) {
  const bar = Math.min(150, h * .17); fillRR(C.green, 0, 0, w, bar, 0); fillRR('rgba(0,0,0,0.12)', 0, 0, w, 30, 0);
  txt('09:41', 24, 16, 17, 'rgba(255,255,255,0.9)', 800, 'left', 'middle');
  for (let i = 0; i < 3; i++) fillRR('rgba(255,255,255,0.85)', w - 96 + i * 8, 22 - i * 4, 5, 6 + i * 4, 1); fillRR('rgba(255,255,255,0.9)', w - 60, 10, 34, 15, 4); fillRR(C.hivis, w - 57, 13, 22, 9, 2);
  const ty = 30 + (bar - 30) / 2; circ('rgba(255,255,255,0.28)', 46, ty, Math.min(26, (bar - 30) * .32));
  if (sp.title) { const x0 = 90, sz = fit(sp.title, w - x0 - 30, Math.min(40, bar * .3), 800); txt(sp.title, x0, ty - (sub ? 11 : 0) + 1, sz, '#fff', 800, 'left', 'middle'); }
  else fillRR('rgba(255,255,255,0.3)', 90, ty - 8, 180, 14, 7);
  if (sub) txt(sub, 90, ty + 20, 20, 'rgba(255,255,255,0.78)', 700, 'left', 'middle');
  return bar;
}
function tabBar(w, h) { const th = 70; fillRR('#ffffff', 0, h - th, w, th, 0); fillRR('rgba(15,42,31,0.08)', 0, h - th, w, 3, 0); for (let i = 0; i < 4; i++) { const cx = w * (i + .5) / 4; circ(i === 0 ? C.green : '#c9d6cf', cx, h - th / 2 - 5, 13); fillRR(i === 0 ? C.green : '#d4ded9', cx - 20, h - 16, 40, 5, 2.5); } return th; }
const ghostRow = (x, y, w, h, a) => { ctx.save(); ctx.globalAlpha = a; fillRR('#ffffff', x, y, w, h, 20); circ('#dde8e2', x + 20 + h * .3, y + h / 2, h * .26); fillRR('#dde8e2', x + 40 + h * .6, y + h * .3, (w - 120 - h) * .55, 12, 6); fillRR('#e8f0ec', x + 40 + h * .6, y + h * .55, (w - 120 - h) * .36, 10, 5); ctx.restore(); };
function screenRows(S, sp, w, h, t, layout) {
  const kind = sp.kind || 'checklist', items = sp.items || sp.rows || [];
  fillRR('#f1f7f4', 0, 0, w, h, 0);
  const hdrH = appBar(sp, w, h, t, sp.subtitle), tabH = sp.button ? 0 : 70, btnH = sp.button ? 104 : 0, top = hdrH + 12;
  const minRows = h > 700 ? 6 : h > 500 ? 5 : 4, nRows = Math.max(items.length, minRows), avail = h - top - btnH - tabH - 12, rowH = Math.min(124, avail / nRows), gap = 12;
  layout.rows = []; layout.hdrH = hdrH;
  for (let i = items.length; i < nRows; i++) ghostRow(24, top + i * rowH, w - 48, rowH - gap, 0.6);   // filler rows: a screen is never mostly empty
  items.forEach((it, i) => {
    const text = typeof it === 'string' ? it : it.text, y = top + i * rowH, k = appear(S, it.id, i, t, 0.12), tk = tickK(S, it.id, i, t), pop = outBack(tk, 1.6);
    const hl = S.events.find(e => e.do === 'highlight' && hit(e, it.id, i)), hv = hl ? win(t, hl.T, hl.T + hl.dur, 0.2) : 0;
    layout.rows.push({ x: w / 2, y: y + (rowH - gap) / 2, w, h: rowH - gap });
    if (k <= 0.01) { ghostRow(24, y, w - 48, rowH - gap, 0.6); return; }
    ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate((1 - k) * 40, 0);
    fillRR('rgba(15,42,31,0.08)', 24, y + 5, w - 48, rowH - gap, 22); fillRR(tk > 0.3 ? '#e3f4ec' : hv > 0.1 ? '#fff6c2' : '#ffffff', 24, y, w - 48, rowH - gap, 22);
    const r = Math.min(30, (rowH - gap) * .32), cx = 24 + 20 + r, cy = y + (rowH - gap) / 2;
    if (kind === 'checklist') {
      circ(tk > 0.05 ? C.green2 : '#ffffff', cx, cy, r); if (tk <= 0.05) { stroke(C.steel3, 5); ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, 7); ctx.stroke(); }
      if (tk > 0.05) { stroke('#fff', 7); ctx.beginPath(); ctx.moveTo(cx - 14, cy); ctx.lineTo(cx - 4, cy + 12); ctx.lineTo(cx + 16, cy - 12 + (1 - pop) * 4); ctx.stroke(); }
    } else I.icon(it.icon || 'info', cx, cy, r, pc(it.color) === C.green ? C.green : pc(it.color));
    const tx = cx + r + 22, sub = typeof it === 'object' ? it.sub : null, sz = fit(text, w - tx - 90, Math.min(32, rowH * .32), 700); txt(text, tx, cy + (sub ? -10 : 2), sz, C.ink, 700, 'left', 'middle');
    if (sub) txt(sub, tx, cy + 20, 20, C.steelDD, 600, 'left', 'middle'); else fillRR('#e3ece7', tx, cy + sz * .75, Math.min(w - tx - 120, 160 + text.length * 5), 8, 4);   // secondary line (skeleton)
    stroke('#b6c4bd', 5); ctx.beginPath(); ctx.moveTo(w - 62, cy - 12); ctx.lineTo(w - 48, cy); ctx.lineTo(w - 62, cy + 12); ctx.stroke();   // chevron
    ctx.restore();
  });
  if (sp.button) {
    const press = S.events.find(e => e.do === 'press'); const bp = press ? win(t, press.T, press.T + 0.4, 0.1) : 0, bk = appear(S, 'button', 99, t, 0);
    const by = lerp(h + 30, h - btnH / 2 - 14, clamp(bk)), sc = 1 - 0.05 * bp;
    layout.button = { x: w / 2, y: by, w: w - 72, h: 80 };
    ctx.save(); ctx.translate(w / 2, by); ctx.scale(sc, sc);
    fillRR('rgba(15,42,31,0.2)', -w / 2 + 36 + 5, -40 + 8, w - 72, 80, 40); fillRR(bp > 0.2 ? C.dgreen : C.green, -w / 2 + 36, -40, w - 72, 80, 40);
    txt(sp.button, 0, 2, fit(sp.button, w - 130, 30, 800), '#fff', 800); ctx.restore();
  } else tabBar(w, h);
}
function screenForm(S, sp, w, h, t, layout) {
  fillRR('#f4faf7', 0, 0, w, h, 0); const hdrH = Math.min(120, h * .15); fillRR(C.green, 0, 0, w, hdrH, 0); txt(sp.title || '', 36, hdrH / 2 + 2, fit(sp.title || '', w - 80, 38, 800), '#fff', 800, 'left', 'middle');
  const fields = sp.fields || [], n = Math.max(1, fields.length), btnH = sp.button ? 104 : 0, rowH = Math.min(150, (h - hdrH - btnH - 30) / n); layout.rows = [];
  fields.forEach((f, i) => {
    const y = hdrH + 24 + i * rowH, k = appear(S, f.id, i, t, 0.12), label = f.label || '', val = f.value || '';
    layout.rows.push({ x: w / 2, y: y + rowH / 2 - 10, w, h: rowH - 20 }); if (k <= .01) return;
    const typed = (() => { const e = S.events.find(e => e.do === 'type' && hit(e, f.id, i)); return e ? Math.floor(val.length * seg(t, e.T, e.T + Math.max(0.6, val.length * 0.05))) : val.length; })();
    ctx.save(); ctx.globalAlpha = clamp(k);
    txt(label, 36, y + 14, 22, C.steelDD, 700, 'left', 'middle');
    fillRR('#ffffff', 28, y + 34, w - 56, rowH - 70, 16); stroke(C.mint, 3); rr(28, y + 34, w - 56, rowH - 70, 16); ctx.stroke();
    txt(val.slice(0, typed), 50, y + 34 + (rowH - 70) / 2 + 2, fit(val, w - 110, 28, 700), C.ink, 700, 'left', 'middle'); ctx.restore();
  });
  if (sp.button) { const press = S.events.find(e => e.do === 'press'); const bp = press ? win(t, press.T, press.T + 0.4, 0.1) : 0; layout.button = { x: w / 2, y: h - 62, w: w - 72, h: 80 }; fillRR(bp > .2 ? C.dgreen : C.green, 36, h - 102, w - 72, 80, 40); txt(sp.button, w / 2, h - 60, fit(sp.button, w - 130, 30, 800), '#fff', 800); }
}
const T_INPUT = { nb: 'Skriv en melding', no: 'Skriv en melding', en: 'Type a message', sv: 'Skriv ett meddelande', da: 'Skriv en besked', de: 'Nachricht schreiben', fr: 'Écrire un message', nl: 'Typ een bericht', es: 'Escribe un mensaje', it: 'Scrivi un messaggio', pt: 'Escreva uma mensagem', pl: 'Napisz wiadomość', fi: 'Kirjoita viesti' };
function screenMessage(S, sp, w, h, t, layout) {
  fillRR('#e6f1ec', 0, 0, w, h, 0); const hdrH = appBar(sp, w, h, t, sp.subtitle || (S.lang === 'en' ? 'online' : S.lang === 'nb' || S.lang === 'no' ? 'aktiv nå' : ''));
  const inH = 84, ms = sp.messages || [], bot = h - inH - 18; layout.rows = []; layout.hdrH = hdrH;
  // input bar: field + send button, always visible
  fillRR('#ffffff', 0, h - inH - 10, w, inH + 10, 0); fillRR('rgba(15,42,31,0.08)', 0, h - inH - 10, w, 3, 0);
  fillRR('#eef4f1', 22, h - inH + 4, w - 120, 58, 29); txt(T_INPUT[String(S.lang || 'en').slice(0, 2)] || T_INPUT.en, 48, h - inH + 33, 24, '#93a59c', 600, 'left', 'middle'); circ(C.green, w - 52, h - inH + 33, 31); poly('#ffffff', [[w - 64, h - inH + 20], [w - 36, h - inH + 33], [w - 64, h - inH + 46], [w - 60, h - inH + 33]]);
  // measure: bubbles get the width and font size that fill the thread; older context bubbles (grey) stand above when the thread is short
  const maxBW = w * .86, room0 = bot - hdrH - 20; let big = 6;   // text 6 px larger when the thread still fits, else the smaller sizes (readable at 1080p, never overflowing)
  const sizeFor = (m) => { const L = String(m.text || '').length; return (L <= 24 ? 48 : L <= 50 ? 42 : L <= 90 ? 36 : 32) + big; };
  const measure = () => ms.map((m) => { let sz = sizeFor(m), lines = wrap(m.text, maxBW - 56, sz); while (sz > 20 && lines.some(l => { ctx.font = `700 ${sz}px Cap`; return ctx.measureText(l).width > maxBW - 56; })) { sz -= 2; lines = wrap(m.text, maxBW - 56, sz); }   // long words shrink the font instead of overflowing
    const bw = Math.min(maxBW, Math.max(...lines.map(l => { ctx.font = `700 ${sz}px Cap`; return ctx.measureText(l).width; }), 150) + 56), bh = 36 + 30 + big * .6 + lines.length * (sz * 1.22) + 14; return { m, sz, lines, bw, bh }; });
  let meas = measure(); if (meas.reduce((a, q) => a + q.bh + 16, 0) > room0 * .9) { big = 0; meas = measure(); }
  const ghosts = []; let need = meas.reduce((a, q) => a + q.bh + 16, 0); const room = bot - hdrH - 20;
  for (let g = 0; g < 3 && need + 90 * (ghosts.length + 1) < room * .8; g++) ghosts.push(g);
  const total = need + ghosts.length * 106, scale = total > room ? room / total : 1;
  let y = hdrH + 18 + Math.max(0, (room - total * scale) * 0);
  ghosts.forEach((g, gi) => { const me = gi % 2 === 1, bw = w * (.5 - gi * .05); ctx.save(); ctx.globalAlpha = .6; fillRR(me ? '#cfe9dc' : '#ffffff', me ? w - 24 - bw : 24, y, bw, 78, 22); fillRR(me ? '#b3d8c5' : '#dde8e2', (me ? w - 24 - bw : 24) + 22, y + 24, bw * .7, 12, 6); fillRR(me ? '#b3d8c5' : '#e8f0ec', (me ? w - 24 - bw : 24) + 22, y + 46, bw * .45, 10, 5); ctx.restore(); y += 94; });
  meas.forEach((q, i) => { const { m, sz, lines, bw, bh } = q, k = appear(S, m.id, i, t, 0.5), me = m.from !== 'them', bx = me ? w - 24 - bw : 24, name = m.name || (me ? (S.lang === 'en' ? 'You' : S.lang === 'sv' ? 'Du' : 'Deg') : sp.title || ''), time = m.time || `09:${String(12 + i * 3).padStart(2, '0')}`;
    layout.rows.push({ x: w / 2, y: y + bh / 2, w, h: bh });
    if (k > 0.01) { ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate(0, (1 - k) * 24);
      fillRR('rgba(15,42,31,0.08)', bx + 3, y + 5, bw, bh, 24); fillRR(me ? '#d2f1e2' : '#ffffff', bx, y, bw, bh, 24);
      txt(name, bx + 26, y + 26, 21, me ? C.dgreen : C.blue, 800, 'left', 'middle');
      lines.forEach((l, j) => txt(l, bx + 26, y + 36 + 26 + big * .6 + j * sz * 1.22, sz, C.ink, 700, 'left', 'middle'));
      txt(time, bx + bw - 22, y + bh - 20, 19, '#8a9b93', 700, 'right', 'middle');
      const sk = S.events.find(e => e.do === 'press' || e.do === 'tick'); if (me && sk && t > sk.T) check(bx - 6, y + bh - 6, 20 * outBack(seg(t, sk.T, sk.T + .4), 1.6)); ctx.restore(); }
    y += bh + 16; });
}
function screenImage(S, sp, w, h, t, layout) {
  const im = S.env.images?.[sp.image];
  fillRR('#dfe8e4', 0, 0, w, h, 0);
  if (im) { const k = Math.max(w / im.width, h / im.height); ctx.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); } else placeholder(0, 0, w, h);
  layout.rows = [];
}
export function placeholder(x, y, w, h, label) {
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#cfe9f5'); g.addColorStop(1, '#e8f5ea'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  circ('#fff3b0', x + w * .78, y + h * .26, Math.min(w, h) * .09); poly('#bfe3cf', [[x, y + h], [x, y + h * .62], [x + w * .3, y + h * .45], [x + w * .6, y + h * .64], [x + w * .8, y + h * .5], [x + w, y + h * .66], [x + w, y + h]]);
  poly('#a2d3b8', [[x, y + h], [x, y + h * .82], [x + w * .35, y + h * .7], [x + w * .7, y + h * .84], [x + w, y + h * .76], [x + w, y + h]]);
  if (label) txt(label, x + w / 2, y + h * .5, Math.min(40, w * .08), 'rgba(15,42,31,0.45)', 800);
}
function deviceFrame(kind, w, h, drawScreen) {
  if (kind === 'phone') { fillRR('rgba(15,42,31,0.2)', 12, 14, w, h, w * .13); fillRR('#1c2a2f', 0, 0, w, h, w * .13); ctx.save(); rr(w * .035, w * .035, w * .93, h - w * .07, w * .1); ctx.clip(); ctx.translate(w * .035, w * .035); drawScreen(w * .93, h - w * .07); ctx.restore(); fillRR('#1c2a2f', w * .37, w * .05, w * .26, w * .045, w * .02); }
  else if (kind === 'tablet') { fillRR('rgba(15,42,31,0.2)', 12, 14, w, h, 46); fillRR('#1c2a2f', 0, 0, w, h, 46); ctx.save(); rr(26, 26, w - 52, h - 52, 24); ctx.clip(); ctx.translate(26, 26); drawScreen(w - 52, h - 52); ctx.restore(); circ('#33454f', w - 13, h / 2, 4); }
  else { fillRR('rgba(15,42,31,0.2)', 12, 14, w, h, 26); fillRR('#1c2a2f', 0, 0, w, h - 40, [26, 26, 0, 0]); ctx.save(); rr(26, 26, w - 52, h - 92, 10); ctx.clip(); ctx.translate(26, 26); drawScreen(w - 52, h - 92); ctx.restore(); poly('#b9c6cc', [[-60, h - 40], [w + 60, h - 40], [w + 20, h], [-20, h]]); fillRR('#9eacb2', w / 2 - 70, h - 40, 140, 10, 5); }
}
export const deviceScreen = {
  prepare: (p, env) => base(p, env),
  draw(S, t) {
    const p = S.params, dev = DEV[p.device || 'phone'], sp = p.screen || { kind: 'checklist', items: [] }, kind = p.device || 'phone';
    bg(S);
    const sc = p.scale ?? (kind === 'phone' ? 1 : kind === 'tablet' ? 1.08 : 0.95), cx = (p.x ?? 0.5) * W, cy = 520;
    const dw = dev.w, dh = dev.h, inW = kind === 'phone' ? dw * .93 : kind === 'tablet' ? dw - 52 : dw - 52, inH = kind === 'phone' ? dh - dw * .07 : kind === 'tablet' ? dh - 52 : dh - 92;
    const intro = outBack(seg(t, S.sc.chipStart, S.sc.chipStart + 0.5), 1.0), bob = Math.sin(t * 1.3) * 5;
    const layout = {};
    onFg(() => {
      ctx.save(); ctx.translate(cx, cy + bob); ctx.scale(sc * intro, sc * intro); ctx.translate(-dw / 2, -dh / 2);
      const f = sp.kind === 'form' ? screenForm : sp.kind === 'message' ? screenMessage : sp.kind === 'image' ? screenImage : screenRows;
      deviceFrame(kind, dw, dh, (w, h) => f(S, sp, w, h, t, layout));
      // highlight boxes on image screens + zoom-free overlays
      const off = kind === 'phone' ? dw * .035 : 26;
      const toW = (lx, ly) => [cx + (off + lx - dw / 2) * sc, cy + bob + (off + ly - dh / 2) * sc];
      ctx.restore();
      // events in screen space
      for (const e of S.events) {
        const tgt = e.target; let pos = null;
        if (tgt === 'button' && layout.button) pos = toW(layout.button.x, layout.button.y);
        else if (tgt !== undefined && layout.rows) { const rows = layout.rows; const i = typeof tgt === 'number' ? tgt - 1 : parseInt(String(tgt).replace(/\D/g, '')) - 1; const it = (sp.items || sp.rows || sp.fields || sp.messages || [])[i]; const j = (sp.items || sp.rows || sp.fields || sp.messages || []).findIndex(x => x && x.id === tgt); const idx = j >= 0 ? j : i; if (rows[idx]) pos = toW(rows[idx].x, rows[idx].y); void it; }
        else if (e.x !== undefined) pos = toW(e.x * inW, e.y * inH);
        if (!pos) continue;
        if (e.do === 'tap' || (e.do === 'press' && tgt === undefined)) { tapMark(pos[0] + 60 * sc, pos[1] + 10, t, e.T, sc); }
        if (e.do === 'press') tapMark(pos[0] + 120 * sc, pos[1], t, e.T, sc);
        if (e.do === 'tick' || e.do === 'tap') { if (e.do === 'tick') tapMark(pos[0] + 150 * sc, pos[1] + 16, t, e.T - 0.15, sc); }
        if (e.do === 'highlight') { const k = win(t, e.T, e.T + e.dur, 0.25); if (k > 0) { ctx.save(); ctx.globalAlpha = k; stroke(C.hivis, 9); const rw = (e.w ?? 0.9) * inW * sc, rh = (e.h ?? 0.12) * inH * sc; if (e.x !== undefined) { rr(pos[0], pos[1], (e.w ?? .3) * inW * sc, (e.h ?? .1) * inH * sc, 14); } else rr(pos[0] - (layout.rows?.[0]?.w ?? inW) * sc * .46, pos[1] - (layout.rows?.[0]?.h ?? 80) * sc / 2 - 4, (layout.rows?.[0]?.w ?? inW) * sc * .92, (layout.rows?.[0]?.h ?? 80) * sc + 8, 22); void rw; void rh; ctx.stroke(); ctx.restore(); } }
        if (e.do === 'label') labelAt(S, e, pos, t, cx, dw * sc);
      }
      for (const e of S.events) if (e.do === 'label' && e.target === undefined && e.x === undefined) labelAt(S, e, [cx, cy - 100], t, cx, dw * sc);
    });
  },
  camera(S, t) { const e = S.events.filter(e => e.do === 'zoom'); if (!e.length) return null; let z = 1, fx = 960, fy = 540; for (const q of e) { const k = io(seg(t, q.T, q.T + 1.2)); z = lerp(z, q.zoom ?? 1.4, k); fx = lerp(fx, (q.x ?? 0.5) * W, k); fy = lerp(fy, (q.y ?? 0.5) * H, k); } return { z, fx, fy }; },
};
function tapMark(x, y, t, T, sc) { const k = seg(t, T, T + 0.6); if (k <= 0 || k >= 1) return; ctx.save(); ctx.globalAlpha = 1 - k; stroke('#ffffff', 8); ctx.beginPath(); ctx.arc(x, y, 20 + 70 * k, 0, 7); ctx.stroke(); stroke(C.hivis, 5); ctx.beginPath(); ctx.arc(x, y, 14 + 56 * k, 0, 7); ctx.stroke(); circ('rgba(255,255,255,0.9)', x, y, 22 * (1 - k * .5)); ctx.restore(); }
function labelAt(S, e, pos, t, cx, devW) {
  const k = outBack(seg(t, e.T, e.T + 0.35), 1.3) * (1 - io(seg(t, e.T + e.dur - 0.3, e.T + e.dur))); if (k <= 0.01 || t > e.T + e.dur) return;
  const side = e.side || (pos[0] > cx ? 'right' : 'left'); const lx = side === 'right' ? cx + devW / 2 + 40 : cx - devW / 2 - 40;
  ctx.save(); const size = fit(e.text || '', 460, e.size || 38); ctx.font = `800 ${size}px Cap`; const tw = ctx.measureText(e.text || '').width + 56, h = size * 1.8;
  const bx = side === 'right' ? lx : lx - tw;
  ctx.restore(); if (I.themeLabel({ kind: 'dev', text: e.text || '', k, px: bx + tw / 2, py: pos[1], ax: pos[0] + (side === 'right' ? 70 : -70), ay: pos[1], w: tw, h, n: S.events.filter(q => q.do === 'label').indexOf(e) + 1 })) return; ctx.save();
  ctx.translate(lx, pos[1]); ctx.scale(k, k); ctx.translate(-lx, -pos[1]);
  I.arrow(side === 'right' ? lx : lx, pos[1], pos[0] + (side === 'right' ? 70 : -70), pos[1], C.green, 8, 1);
  sh(bx, pos[1] - h / 2, tw, h, h / 2, 7); fillRR('#ffffff', bx, pos[1] - h / 2, tw, h, h / 2); txt(e.text || '', bx + tw / 2, pos[1] + 2, size, C.ink, 800); ctx.restore();
}

// -------------------------------------------------- checklist (large card)
export const checklist = {
  prepare: (p, env) => base(p, env),
  draw(S, t) {
    const p = S.params, items = p.items || []; bg(S);
    onFg(() => {
      const n = Math.max(1, items.length), rowH = Math.min(120, 700 / n), w = 1100, h = 140 + n * rowH + 40, x0 = (W - w) / 2, y0 = Math.max(60, (H - 170 - h) / 2 + 10), kIn = outBack(seg(t, S.sc.chipStart, S.sc.chipStart + .5), 1.0);
      ctx.save(); ctx.translate(W / 2, y0 + h / 2 + Math.sin(t * 1.7) * 8); ctx.scale(kIn, kIn); ctx.translate(-W / 2, -(y0 + h / 2));   // gentle bob keeps a waiting card alive
      sh(x0, y0, w, h, 34, 14); fillRR('#ffffff', x0, y0, w, h, 34); fillRR(C.green, x0, y0, w, 110, [34, 34, 0, 0]); txt(p.title || '', x0 + 50, y0 + 56, fit(p.title || '', w - 100, 52, 800), '#fff', 800, 'left', 'middle');
      let done = 0;
      items.forEach((it, i) => {
        const text = typeof it === 'string' ? it : it.text, id = it.id, k = appear(S, id, i, t, 0.12), tk = tickK(S, id, i, t); if (tk > 0.3) done++;
        const y = y0 + 130 + i * rowH; if (k <= .01) return; const pop = outBack(tk, 1.6), hl = S.events.find(e => e.do === 'highlight' && hit(e, id, i)), hv = hl ? win(t, hl.T, hl.T + hl.dur, .2) : 0;
        ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate((1 - k) * 60, 0);
        fillRR(tk > .3 ? '#e3f4ec' : hv > .1 ? '#fff6c2' : '#f4faf7', x0 + 30, y, w - 60, rowH - 14, 22);
        const r = Math.min(32, (rowH - 14) * .34), cx = x0 + 30 + 26 + r, cy = y + (rowH - 14) / 2;
        circ(tk > .05 ? C.green2 : '#ffffff', cx, cy, r); if (tk <= .05) { stroke(C.steel3, 5); ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, 7); ctx.stroke(); } else { stroke('#fff', 8); ctx.beginPath(); ctx.moveTo(cx - r * .45, cy); ctx.lineTo(cx - r * .1, cy + r * .36); ctx.lineTo(cx + r * .5, cy - r * .35 - (1 - pop) * 5); ctx.stroke(); }
        txt(text, cx + r + 28, cy + 2, fit(text, w - 60 - r * 2 - 120, Math.min(42, rowH * .4), 700), C.ink, 700, 'left', 'middle'); ctx.restore();
      });
      if (done === n && n > 0) { const T = Math.max(...items.map((it, i) => (S.events.find(e => e.do === 'tick' && hit(e, it.id, i)) || { T: 0 }).T)); const k = outBack(seg(t, T + .4, T + .9), 1.6); ctx.save(); ctx.translate(x0 + w - 70, y0 + 56); ctx.scale(k, k); check(0, 0, 40, 1, C.hivis); ctx.restore(); }
      ctx.restore();
    });
  },
};

// -------------------------------------------------- picture-insert
export const pictureInsert = {
  prepare: (p, env) => base(p, env),
  draw(S, t) {
    const p = S.params, im = S.env.images?.[p.image]; bg(S);
    onFg(() => {
      const frame = p.frame || 'photo', fw = p.w ?? 1060, ar = im ? im.height / im.width : (p.ratio || 0.62), fh = Math.min(fw * ar, 640), iw = fh / ar > fw ? fw : fh / ar, ih = fh;
      const kIn = outBack(seg(t, S.sc.chipStart, S.sc.chipStart + .55), 1.0), cx = (p.x ?? 0.5) * W, cy = 500 + Math.sin(t * 1.1) * 4, pad = frame === 'photo' ? 26 : 0, top = frame === 'browser' ? 54 : 0, bot = frame === 'photo' ? 70 : 0;
      const FW = iw + pad * 2, FH = ih + pad * 2 + top + bot - (frame === 'photo' ? pad : 0);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(kIn, kIn); if (frame === 'photo') ctx.rotate(-0.015 * kIn);
      ctx.translate(-FW / 2, -FH / 2);
      sh(0, 0, FW, FH, frame === 'plain' ? 14 : 22, 14); fillRR(frame === 'browser' ? '#e9eff0' : '#ffffff', 0, 0, FW, FH, frame === 'plain' ? 14 : 22);
      if (frame === 'browser') { for (let i = 0; i < 3; i++) circ(['#ef6a4c', '#f5c542', '#46b37e'][i], 30 + i * 28, 27, 9); fillRR('#ffffff', 130, 14, FW - 170, 26, 13); }
      // zoom
      let z = 1, zx = .5, zy = .5; for (const e of S.events) if (e.do === 'zoom') { const k = io(seg(t, e.T, e.T + 1.1)); z = lerp(z, e.zoom ?? 1.6, k); zx = lerp(zx, e.x ?? .5, k); zy = lerp(zy, e.y ?? .5, k); }
      const ix = pad, iy = pad + top - (frame === 'photo' ? 0 : pad);
      ctx.save(); rr(ix, iy, iw, ih, frame === 'plain' ? 10 : 12); ctx.clip(); ctx.translate(ix + iw * zx, iy + ih * zy); ctx.scale(z, z); ctx.translate(-iw * zx, -ih * zy);
      if (im) ctx.drawImage(im, 0, 0, iw, ih); else placeholder(0, 0, iw, ih, p.placeholder || '');
      // highlights drawn in image space
      for (const e of S.events) if (e.do === 'highlight' && e.box) { const k = win(t, e.T, e.T + e.dur, .25); if (k > 0) { ctx.globalAlpha = k; stroke(C.hivis, 9 / z); const [bx, by, bw, bh] = e.box; rr(bx * iw, by * ih, bw * iw, bh * ih, 14); ctx.stroke(); ctx.globalAlpha = 1; } }
      ctx.restore();
      if (p.caption && frame === 'photo') txt(p.caption, FW / 2, FH - 36, fit(p.caption, FW - 60, 34, 800), C.ink, 800);
      // callouts in frame space
      (p.callouts || []).forEach((c, i) => {
        const ev = S.events.find(e => (e.do === 'callout' || e.do === 'reveal') && (e.target === c.id || e.target === i + 1)); const T = ev ? ev.T : 1e9, k = outBack(seg(t, T, T + .4), 1.4); if (k <= .01) return;
        const px = ix + ((c.x - zx) * z + zx) * iw, py = iy + ((c.y - zy) * z + zy) * ih, side = c.side || (c.x > .5 ? 'right' : 'left');
        const size = fit(c.text, 420, 36), lw = (() => { ctx.font = `800 ${size}px Cap`; return ctx.measureText(c.text).width + 52; })(), lh = size * 1.8;
        const lx = side === 'right' ? FW + 30 : -30 - lw, ly = py - lh / 2 + (c.dy || 0);
        ctx.save(); ctx.globalAlpha = clamp(k); circ(C.hivis, px, py, 16 * k); stroke(C.hivis, 6); ctx.beginPath(); ctx.arc(px, py, 26 * k, 0, 7); ctx.stroke();
        if (!I.themeLabel({ kind: 'callout', text: c.text, k, px: lx + lw / 2, py: ly + lh / 2, ax: px, ay: py, w: lw, h: lh, n: i + 1, bg: C.green, fg: '#fff' })) {
        stroke(C.green, 7); line(px, py, side === 'right' ? lx : lx + lw, ly + lh / 2);
        sh(lx, ly, lw, lh, lh / 2, 7); fillRR(C.green, lx, ly, lw, lh, lh / 2); txt(c.text, lx + lw / 2, ly + lh / 2 + 2, size, '#fff', 800); }
        ctx.restore();
      });
      ctx.restore();
    });
  },
};

// -------------------------------------------------- sign-label
export const signLabel = {
  prepare: (p, env) => base(p, env),
  draw(S, t) {
    const p = S.params; bg(S);
    onFg(() => {
      const k = outBack(seg(t, S.sc.chipStart, S.sc.chipStart + .6), 1.4), sw = Math.sin(t * 1.4) * 0.012 * (1 - seg(t, S.sc.chipStart, S.sc.chipStart + 1.5) * .5);
      let pulse = 1, shake = 0; for (const e of S.events) { if (e.do === 'pulse') pulse *= 1 + 0.1 * win(t, e.T, e.T + e.dur, .25); if (e.do === 'shake') shake += Math.sin((t - e.T) * 40) * 12 * win(t, e.T, e.T + e.dur, .1); }
      ctx.save(); ctx.translate(W / 2 + shake, 440); ctx.rotate(sw + (1 - k) * -0.2); ctx.scale(k * pulse, k * pulse);
      const style = p.style || 'sign', size = p.size || (p.text.length > 14 ? 90 : 120);
      if (style === 'sticker') { ctx.rotate(-0.04); I.signBoard(0, 0, p.text, { size, color: pc(p.color || 'yellow'), fg: C.ink, icon: p.icon }); }
      else I.signBoard(0, 0, p.text, { size, color: pc(p.color), icon: p.icon });
      ctx.restore();
      for (const e of S.events) if (e.do === 'sub' || (e.do === 'reveal' && e.text)) {}
      if (p.sub) { const e = S.events.find(e => e.do === 'sub' || e.do === 'reveal'); const T = e ? e.T : S.sc.chipStart + .8, kk = outBack(seg(t, T, T + .45), 1.2); if (kk > .01) { ctx.save(); ctx.translate(W / 2, 700); ctx.scale(kk, kk); pill(p.sub, 0, 0, fit(p.sub, 1300, 52), '#ffffff', C.ink, 50, 800, true, 1); ctx.restore(); } }
      for (const e of S.events) if (e.do === 'tick' || e.do === 'cross') { const kk = outBack(seg(t, e.T, e.T + .45), 1.8); if (kk > 0) check(W / 2 + 560, 440, 54 * kk, 1, e.do === 'cross' ? C.red : C.green2); }
      for (const e of S.events) if (e.do === 'underline') { const kk = seg(t, e.T, e.T + .6); stroke(C.hivis, 14); line(W / 2 - 520, 580, W / 2 - 520 + 1040 * kk, 580); }
    });
  },
};

// -------------------------------------------------- warning
export const warning = {
  prepare: (p, env) => base(p, env),
  draw(S, t) {
    const p = S.params, col = pc(p.severity === 'info' ? 'blue' : p.severity === 'caution' ? 'yellow' : p.severity === 'ok' ? 'green' : 'red'); bg(S);
    onFg(() => {
      const k = outBack(seg(t, S.sc.chipStart, S.sc.chipStart + .55), 1.5); let shake = 0, pulse = 0;
      for (const e of S.events) { if (e.do === 'shake') shake += Math.sin((t - e.T) * 40) * 10 * win(t, e.T, e.T + e.dur, .1); if (e.do === 'pulse') pulse += win(t, e.T, e.T + e.dur, .25); }
      const w = 1240, h = 520, x0 = (W - w) / 2, y0 = 180;
      ctx.save(); ctx.translate(W / 2 + shake, y0 + h / 2); ctx.scale(k * (1 + 0.04 * pulse), k * (1 + 0.04 * pulse)); ctx.translate(-W / 2, -(y0 + h / 2));
      for (let i = 0; i < 2; i++) { const ph = mod(t * .9 + i * .5, 1); ctx.globalAlpha = .35 * (1 - ph); stroke(col, 8); rr(x0 - ph * 50, y0 - ph * 50, w + ph * 100, h + ph * 100, 50 + ph * 30); ctx.stroke(); ctx.globalAlpha = 1; }
      sh(x0, y0, w, h, 44, 16); fillRR('#ffffff', x0, y0, w, h, 44); fillRR(col, x0, y0, 330, h, [44, 0, 0, 44]);
      I.icon(p.icon || 'warning', x0 + 165, y0 + h / 2, 108, col, '#ffffff');
      const tx = x0 + 380, tw = w - 380 - 50; txt(p.title || '', tx, y0 + 130, fit(p.title || '', tw, 78, 800), col === C.yellow ? C.ink : col, 800, 'left', 'middle');
      const lines = wrap(p.text || '', tw, 44).slice(0, 4); lines.forEach((l, i) => { const T = (S.events.find(e => e.do === 'reveal' && (e.target === i + 1)) || { T: S.sc.chipStart + .6 }).T; const kk = clamp(seg(t, T, T + .4)); ctx.globalAlpha = kk; txt(l, tx, y0 + 250 + i * 62 + (1 - kk) * 14, 44, C.ink, 700, 'left', 'middle'); ctx.globalAlpha = 1; });
      ctx.restore();
    });
  },
};

// -------------------------------------------------- steps-overview / summary
function listCards(S, t, items, o) {
  const n = items.length, cols = n > 4 ? 2 : 1, per = Math.ceil(n / cols), rowH = Math.min(150, 640 / per), cw = cols === 1 ? 1200 : 860, gx = cols === 1 ? (W - cw) / 2 : 90;
  const top = o.title ? 270 : 210; if (o.title) { const k = outBack(seg(t, S.sc.chipStart, S.sc.chipStart + .5), 1.2); ctx.save(); ctx.globalAlpha = clamp(k); txt(o.title, W / 2, 190 - (1 - k) * 20, fit(o.title, 1500, 84), C.ink, 800); fillRR(C.green2, W / 2 - 90, 232, 180, 12, 6); ctx.restore(); }
  const activeI = (() => { let a = -1; items.forEach((it, i) => { const e = S.events.find(e => (e.do === 'reveal' || e.do === 'highlight') && hit(e, it.id, i)); if (e && e.T <= t) a = Math.max(a, i); }); return a; })();
  items.forEach((it, i) => {
    const col = Math.floor(i / per), row = i % per, x = gx + col * (cw + 60), y = top + row * rowH, k = appear(S, it.id, i, t, .22), text = typeof it === 'string' ? it : it.text; if (k <= .01) return;
    const hl = S.events.find(e => e.do === 'highlight' && hit(e, it.id, i)), hv = hl ? win(t, hl.T, hl.T + hl.dur, .25) : 0, act = i === activeI ? .5 + .5 * Math.sin(t * 4) : 0;
    ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate((1 - k) * -80, 0); sh(x, y, cw, rowH - 16, 26, 8); fillRR(hv > .1 ? '#fffbe0' : '#ffffff', x, y, cw, rowH - 16, 26);
    const r = Math.min(46, (rowH - 16) * .36), cy = y + (rowH - 16) / 2;
    if (o.kind === 'steps') { circ(C.green, x + 28 + r, cy, r); txt(String(i + 1), x + 28 + r, cy + 3, r * 1.1, '#fff', 800); } else check(x + 28 + r, cy, r, 1, C.green2);
    if (act > 0 && o.kind === 'steps') { ctx.globalAlpha = act * .5 * clamp(k); stroke(C.hivis, 6); ctx.beginPath(); ctx.arc(x + 28 + r, cy, r + 8, 0, 7); ctx.stroke(); ctx.globalAlpha = clamp(k); }
    const tx = x + 28 + r * 2 + 30, ic = it.icon ? 90 : 0, tw = cw - (tx - x) - 40 - ic;
    const lines = wrap(text, tw, Math.min(40, rowH * .32)); const sz = Math.min(40, rowH * .32); lines.slice(0, 2).forEach((l, j) => txt(l, tx, cy + (j - (lines.slice(0, 2).length - 1) / 2) * sz * 1.2 + 2, sz, C.ink, 700, 'left', 'middle'));
    if (it.icon) I.icon(it.icon, x + cw - 70, cy, 38, C.green2);
    ctx.restore();
  });
}
export const stepsOverview = { prepare: (p, env) => base(p, env), draw(S, t) { bg(S); onFg(() => listCards(S, t, (S.params.steps || []).map((s, i) => (typeof s === 'string' ? { text: s } : s)), { title: S.params.title, kind: 'steps' })); } };
export const summary = { prepare: (p, env) => base(p, env), draw(S, t) { bg(S); onFg(() => listCards(S, t, (S.params.points || []).map(s => (typeof s === 'string' ? { text: s } : s)), { title: S.params.title, kind: 'points' })); } };

// -------------------------------------------------- title-card
export function drawCard(t, T0, kicker, title, sub, o = {}) {
  const pop = k => outBack(seg(t, T0 + k, T0 + .55 + k), 1.0);
  ctx.fillStyle = C.green; ctx.fillRect(-400, 0, W + 800, H);
  circ(C.green2, 1650, 160, 470 * pop(0)); circ(C.dgreen, 120, 1040, 330 * pop(.08)); circ('rgba(255,255,255,0.10)', 1100, 1010, 220 * pop(.12));
  circ(C.hivis, 1180, 120, 26 * pop(.2)); circ('#ffffff', 80, 190, 14 * pop(.25)); circ(C.hivis, 1830, 860, 20 * pop(.18));
  const sp = pop(.25), cx = 1480, by = 800;
  ctx.save(); ctx.translate(cx, by); ctx.scale(sp, sp); ell('rgba(15,42,31,0.18)', 40, 24, 210, 40);
  for (let k = 0; k < 6; k++) { const y = -k * 30; ell(k % 2 ? C.mint : '#e8f0ee', 0, y + 10, 190, 38); ell('#ffffff', 0, y, 190, 38); ell(k % 2 ? C.mint2 : C.mint, 0, y + 2, 140, 24); } ctx.restore();
  for (let i = 0; i < 3; i++) { const ph = mod(t / 2.2 + i / 3, 1); circ(`rgba(255,255,255,${(0.75 * Math.sin(Math.PI * ph) * sp).toFixed(3)})`, cx - 60 + i * 60 + Math.sin(ph * 5 + i) * 18, by - 240 - ph * 150, 24 + ph * 28); }
  const ku = outCubic(seg(t, T0 + .15, T0 + .6)); ctx.font = '700 30px Cap'; ctx.letterSpacing = '5px'; const kw = ctx.measureText(kicker || '').width;
  if (kicker) { ctx.save(); ctx.globalAlpha = ku; ctx.translate(0, (1 - ku) * 24); fillRR('rgba(255,255,255,0.16)', 160, 342, kw + 70, 64, 32); circ(C.hivis, 190, 374, 9); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(kicker, 216, 376); ctx.restore(); }
  ctx.letterSpacing = '0px'; ctx.textBaseline = 'alphabetic';
  const u = outBack(seg(t, T0 + .3, T0 + .9), 0.9), a = clamp(u * 2), size = fit(title, 1100, 190, 800);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - u) * 80); ctx.font = `800 ${size}px Cap`; ctx.fillStyle = C.dgreen; for (let d = 30; d >= 1; d--) ctx.fillText(title, 160 + d, 620 + d); ctx.fillStyle = '#fff'; ctx.fillText(title, 160, 620); ctx.restore();
  const bw = outCubic(seg(t, T0 + .75, T0 + 1.2)); fillRR('#ffffff', 160, 690, 260 * bw, 16, 8);
  if (sub) { const sk = clamp(seg(t, (o.subT ?? T0 + 1.2), (o.subT ?? T0 + 1.2) + .5)); ctx.save(); ctx.globalAlpha = sk; ctx.translate(0, (1 - sk) * 20); txt(sub, 160, 790, fit(sub, 1100, 50, 700), '#ffffff', 700, 'left', 'middle'); ctx.restore(); }
}
// title-card: a centred opener CARD on the scene background (kicker pill, title, accent bar, sub). Deliberately NOT the full-bleed left-aligned
// green layout of the chapter card (drawCard), so a video with a chapter card and a title-card never shows the same screen twice.
export function drawOpener(t, T0, kicker, title, sub, o = {}) {
  const k = outBack(seg(t, T0, T0 + .6), 1.0), cw = 1260, ch = sub ? 520 : 440, x0 = (W - cw) / 2, y0 = (H - 170 - ch) / 2 + 30 + Math.sin(t * 1.1) * 3;
  ctx.save(); ctx.translate(W / 2, y0 + ch / 2); ctx.scale(k, k); ctx.translate(-W / 2, -(y0 + ch / 2));
  I.sh(x0, y0, cw, ch, 44, 16); fillRR('#ffffff', x0, y0, cw, ch, 44); fillRR(C.green, x0, y0, cw, 26, [44, 44, 0, 0]); circ(C.hivis, x0 + cw - 90, y0 + 90, 26); circ(C.mint, x0 + cw - 150, y0 + 70, 14); circ(C.mint, x0 + 90, y0 + ch - 80, 18);
  const ku = outCubic(seg(t, T0 + .25, T0 + .7));
  if (kicker) { ctx.save(); ctx.globalAlpha = ku; ctx.font = '800 30px Cap'; ctx.letterSpacing = '5px'; const kw = ctx.measureText(kicker).width + 70; ctx.letterSpacing = '0px'; fillRR(C.mint2, W / 2 - kw / 2, y0 + 70 + (1 - ku) * 18, kw, 60, 30); circ(C.green2, W / 2 - kw / 2 + 28, y0 + 100 + (1 - ku) * 18, 8); ctx.font = '800 30px Cap'; ctx.letterSpacing = '5px'; ctx.fillStyle = C.dgreen; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(kicker, W / 2 + 12, y0 + 102 + (1 - ku) * 18); ctx.letterSpacing = '0px'; ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'; ctx.restore(); }
  const u = outBack(seg(t, T0 + .4, T0 + 1.0), 0.9), a = clamp(u * 2); ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - u) * 50); txt(title, W / 2, y0 + (sub ? 230 : 240), fit(title, cw - 140, 130, 800), C.ink, 800); ctx.restore();
  const bw = outCubic(seg(t, T0 + .8, T0 + 1.3)); fillRR(C.hivis, W / 2 - 110 * bw, y0 + (sub ? 320 : 330), 220 * bw, 14, 7);
  if (sub) { const sk = clamp(seg(t, (o.subT ?? T0 + 1.3), (o.subT ?? T0 + 1.3) + .5)); ctx.save(); ctx.globalAlpha = sk; ctx.translate(0, (1 - sk) * 20); txt(sub, W / 2, y0 + 410, fit(sub, cw - 160, 52, 700), C.steelDD, 700); ctx.restore(); }
  ctx.restore();
}
export const titleCard = {
  prepare: (p, env) => base(p, env),
  draw(S, t) { const e = S.events.find(e => e.do === 'reveal' || e.do === 'sub'); bg(S); onFg(() => drawOpener(t, S.sc.chipStart, S.params.kicker, S.params.title || '', S.params.sub, { subT: e ? e.T : undefined })); },
};
