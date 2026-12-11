// Paper cut-out puppets for the THEME_HOOKS.drawPerson hook (see library/people.js poseState).
// Cardstock pieces joined with brads (hips, shoulders, elbows), small cut shadows, grain on every piece, calm arms (the elbow
// always hangs down towards the body, the hand still reaches the flat model's target), mitten hands, a quick paper flip from the
// front puppet to a profile puppet when walking, head nods. Pure function of the pose state; jitter is seeded and cached.
import { ik2 } from '/library/people.js';

const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
function prng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
let GRAIN = null;
function grain(ctx) {
  if (GRAIN) return GRAIN;
  const t = document.createElement('canvas'); t.width = t.height = 256; const g = t.getContext('2d'), id = g.createImageData(256, 256), r = prng(11);
  for (let i = 0; i < 65536; i++) { const v = r(); let a = 0, c = 255; if (v < .2) { c = 255; a = 14 + r() * 24; } else if (v < .32) { c = 50; a = 7 + r() * 12; } id.data[i * 4] = c; id.data[i * 4 + 1] = c < 100 ? 40 : 250; id.data[i * 4 + 2] = c < 100 ? 20 : 235; id.data[i * 4 + 3] = a; }
  g.putImageData(id, 0, 0); g.lineWidth = 1;
  for (let i = 0; i < 90; i++) { g.strokeStyle = r() < .5 ? 'rgba(255,255,255,.12)' : 'rgba(80,60,30,.06)'; const x = r() * 256, y = r() * 256, l = 5 + r() * 16, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return GRAIN = ctx.createPattern(t, 'repeat');
}
const JC = new Map();
function jit(key, pts, amp) {
  let r = JC.get(key); if (r) return r; const rnd = prng(hash(key)); r = []; const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, k = Math.max(1, Math.round(len / 60));
    for (let j = 0; j < k; j++) { const u = j / k, o = j === 0 ? 0 : (rnd() - .5) * amp * 1.3, jx = j === 0 ? (rnd() - .5) * amp * 1.5 : 0, jy = j === 0 ? (rnd() - .5) * amp * 1.5 : 0; r.push([a[0] + dx * u - dy / len * o + jx, a[1] + dy * u + dx / len * o + jy]); }
  }
  JC.set(key, r); return r;
}
const DARK = c => { if (typeof c !== 'string' || c[0] !== '#' || c.length !== 7) return c; const n = parseInt(c.slice(1), 16), f = v => Math.round(v * 0.84).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };

export function drawPerson(ctx, st) {
  const L = st.look, d = st.dir, turn = st.turn, G = grain(ctx);
  // ---------- piece helpers ----------
  const path = p => { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.closePath(); };
  function cut(id, pts, fill, o = {}) {
    const key = id + '|' + pts.length + '|' + (pts[0][0] | 0) + ',' + (pts[0][1] | 0) + ',' + (pts[pts.length >> 1][1] | 0), p = jit(key, pts, o.j ?? 1.2);
    path(p);
    if (!o.flat) { ctx.shadowColor = `rgba(30,35,40,${o.sa ?? .3})`; ctx.shadowBlur = o.sb ?? 5; ctx.shadowOffsetY = o.so ?? 3; ctx.shadowOffsetX = o.sx ?? 2; }
    ctx.fillStyle = fill; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.shadowOffsetX = 0;
    if (!o.nograin) { ctx.fillStyle = G; ctx.fill(); }
    if (!o.noedge) { ctx.lineWidth = o.lw ?? 1.3; ctx.strokeStyle = o.edge ?? 'rgba(255,255,255,.32)'; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  const ellP = (cx, cy, rx, ry, n = 20) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  const ell = (id, cx, cy, rx, ry, f, o = {}) => cut(id, ellP(cx, cy, rx, ry, o.n || 20), f, { j: Math.min(1.1, Math.min(rx, ry) * .07), ...o });
  const rrP = (x, y, w, h, r) => { const q = []; const cr = (cx, cy, a0) => { for (let i = 0; i <= 3; i++) { const a = a0 + i * Math.PI / 6; q.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } }; cr(x + r, y + r, Math.PI); cr(x + w - r, y + r, 1.5 * Math.PI); cr(x + w - r, y + h - r, 0); cr(x + r, y + h - r, .5 * Math.PI); return q; };
  const capP = (len, w) => { const r = w / 2, q = []; for (let i = 0; i <= 4; i++) { const a = Math.PI + i * Math.PI / 4; q.push([Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 0; i <= 4; i++) { const a = i * Math.PI / 4; q.push([Math.cos(a) * r, len + Math.sin(a) * r]); } return q; };
  // capsule piece whose end centres sit exactly on a and b
  function limb(id, a, b, w, fill, o) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.round(Math.hypot(dx, dy) / 2) * 2;
    ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2); cut(id + len, capP(len, w), fill, { j: .9, ...o }); ctx.restore();
  }
  const brad = (x, y, r = 6) => { ctx.save(); ctx.translate(x, y); ell('brad', 0, 0, r, r, '#e2d4a2', { n: 10, sb: 2, so: 1, sx: 0, sa: .3, noedge: 1, j: .2 }); ctx.restore(); };
  const flatEll = (cx, cy, rx, ry, f) => ell('f', cx, cy, rx, ry, f, { flat: 1, nograin: 1, noedge: 1, j: .2, n: 14 });

  // ---------- view: front puppet <-> profile puppet (quick paper flip) ----------
  // quick paper-turn: hard switch front <-> profile at turn .7, only the torso and head go thin for a moment (arms, legs and held props keep their proportions)
  const prof = turn >= 0.7, fl = Math.abs(turn - 0.7) < 0.1 ? sm(1 - Math.abs(turn - 0.7) / 0.1) : 0, sxT = 1 - 0.78 * fl, sxH = 1 - 0.45 * fl;
  const X = prof ? (x => x * d) : (x => x);                  // profile is drawn facing +x, then mirrored by d
  const shirt = L.shirt || '#2b4c9b', skin = L.skin || '#f0c6a2', trousers = L.trousers || '#25365a', hair = L.hair || '#3a2a20';
  const mitt = L.gloves ? '#3d7fd6' : skin;

  ctx.save();
  ctx.scale(prof ? d : 1, 1);
  if (!st.noShadow) { ctx.save(); ctx.globalAlpha = .2; flatEll(prof ? 8 : 0, 4, prof ? 62 : 80, 11, '#222'); ctx.restore(); }

  // ---------- legs ----------
  const shoeC = '#1b2030';
  const legs = prof ? [...st.legs].sort((a, b) => (b.far ? 1 : 0) - (a.far ? 1 : 0)) : st.legs;
  for (const lg of legs) {
    const col = lg.far ? DARK(trousers) : trousers;
    const hip = [X(lg.hip[0]), lg.hip[1]], kn = [X(lg.knee[0]), lg.knee[1]], ft = [X(lg.foot[0]), lg.foot[1]];
    const straight = !prof && st.sit < 0.05;
    if (straight) limb('lg', hip, ft, 42, col); else { limb('th', hip, kn, 44, col); limb('sh', kn, ft, 38, col); }
    const bent = !straight && Math.hypot(kn[0] - (hip[0] + ft[0]) / 2, kn[1] - (hip[1] + ft[1]) / 2) > 7;
    if (prof) ell('shoe', ft[0] + 14, ft[1] - 8, 34, 14, shoeC, { n: 16 }); else ell('shoeF', ft[0] + lg.sd * 4, ft[1] - 8, 28, 14, shoeC, { n: 16 });
    if (bent) brad(kn[0], kn[1], 5);
    brad(hip[0], hip[1] + 4, 6);
  }
  ctx.translate(0, st.upperDy);

  // ---------- arms (calm: elbow below the shoulder-hand line, close to the body) ----------
  // front view: when the flat model reaches across the body (hands crossed), the arm on the reaching side does it and the other rests
  const hr = st.hands.r, hl = st.hands.l, cross = !prof && hr[0] < hl[0] - 10 && Math.max(Math.abs(hr[0]), Math.abs(hl[0])) > 110;
  const act = cross ? (Math.abs(hr[0]) > Math.abs(hl[0]) ? 'r' : 'l') : null;
  const armGeom = sd => {
    const key = sd > 0 ? 'r' : 'l', a = st.arms[key];
    let tg = [X(a.hx), a.hy], shd = sd;
    if (cross) { if (key === act) shd = Math.sign(tg[0]) || sd; else { shd = -Math.sign((st.hands[act][0])) || sd; tg = [-tg[0], tg[1]]; } }
    const sh = prof ? [X(st.torso.x) + 2, -298] : [shd * 64, -298];
    const s1 = ik2(sh[0], sh[1], tg[0], tg[1], 82, 80, 1), s2 = ik2(sh[0], sh[1], tg[0], tg[1], 82, 80, -1);
    const pick = s1.ey > s2.ey + 0.5 ? s1 : s2.ey > s1.ey + 0.5 ? s2 : (Math.abs(s1.ex - X(st.torso.x)) < Math.abs(s2.ex - X(st.torso.x)) ? s1 : s2);
    return { sh, el: [pick.ex, pick.ey], hd: [pick.hx, pick.hy], far: a.far };
  };
  const drawArm = (g, far) => {
    const sk = far ? DARK(skin) : skin, sc = far ? DARK(shirt) : shirt;
    const dx = g.hd[0] - g.el[0], dy = g.hd[1] - g.el[1], ln = Math.hypot(dx, dy) || 1, ux = dx / ln, uy = dy / ln;
    limb('ua', g.sh, g.el, 30, sk); limb('sl', g.sh, [g.sh[0] + (g.el[0] - g.sh[0]) * .62, g.sh[1] + (g.el[1] - g.sh[1]) * .62], 40, sc);
    const wr = [g.hd[0] - ux * 10, g.hd[1] - uy * 10];
    limb('fa', g.el, wr, 26, sk);
    ctx.save(); ctx.translate(g.hd[0] - ux * 6, g.hd[1] - uy * 6); ctx.rotate(Math.atan2(uy, ux) - Math.PI / 2);
    if (L.gloves) cut('cuff', [[-13, -28], [13, -28], [15, -16], [-15, -16]], '#3d7fd6', { j: .6, sb: 3, so: 2 });
    ell('mit', 0, 4, 16, 23, L.gloves ? '#3d7fd6' : sk, { n: 18 });
    ell('thb', (d > 0 ? 1 : -1) * 15, -2, 8, 14, L.gloves ? '#3d7fd6' : sk, { n: 12, sb: 3, so: 2 });
    ctx.restore();
    brad(g.el[0], g.el[1], 5.5); brad(g.sh[0], g.sh[1], 6.5);
  };
  const gR = armGeom(1), gL = armGeom(-1);
  const farG = prof ? (st.arms.r.far ? gR : gL) : null, nearG = prof ? (farG === gR ? gL : gR) : null;
  if (prof) drawArm(farG, true);

  // ---------- torso ----------
  const tw = prof ? 86 : 132, h2 = tw / 2;
  ctx.save(); ctx.scale(sxT, 1);
  const T = [[-h2, -318], [-h2 + 16, -336], [h2 - 16, -336], [h2, -318], [h2 - 4, -140], [-h2 + 4, -140]];
  cut('to' + (prof ? 'p' : 'f'), T, shirt);
  if (L.vest) {
    if (prof) { cut('vestp', T, '#e8f03a', { j: .8 }); cut('vbp', [[-h2, -258], [h2, -258], [h2, -240], [-h2, -240]], '#d7dcde', { flat: 1, j: .4 }); }
    else for (const s of [-1, 1]) {
      cut('vest' + s, [[s * h2, -318], [s * (h2 - 16), -336], [s * 20, -336], [s * 9, -296], [s * 12, -140], [s * (h2 - 4), -140]], '#e8f03a', { j: .8 });
      cut('vb' + s, [[s * 12, -258], [s * (h2 - 4), -258], [s * (h2 - 4), -240], [s * 12, -240]], '#d7dcde', { flat: 1, j: .4 });
    }
  }
  if (st.look.apron > 0.02) {
    const ap = Math.min(1, st.look.apron); ctx.save(); ctx.translate(0, -290); ctx.scale(1, ap); ctx.translate(0, 290); ctx.globalAlpha = Math.min(1, ap * 3);
    const P = prof ? [[0, -290], [44, -290], [50, -190], [52, -130], [-2, -130], [-2, -190]] : [[-46, -290], [46, -290], [62, -190], [66, -130], [-66, -130], [-62, -190]];
    cut('apr' + (prof ? 'p' : 'f'), P, '#fcfbf5', { sb: 5 }); if (!prof) cut('apk', [[-30, -222], [30, -222], [30, -184], [-30, -184]], 'rgba(0,0,0,.05)', { flat: 1, nograin: 1, noedge: 1, j: .5 });
    ctx.restore();
  }
  cut('neck', [[-14, -352], [14, -352], [14, -324], [-14, -324]], skin, { j: .5, sb: 3, so: 2 });
  ctx.restore();
  if (st.holdBack) st.holdBack(st.hands);

  // ---------- near arm(s) ----------
  if (prof) drawArm(nearG, false); else { drawArm(gL, false); drawArm(gR, false); }
  // a phone held up at the face (photo / ear pose) is drawn over the head, otherwise it is cut by the face edge
  const hiHand = Math.min(st.hands.r[1], st.hands.l[1]) < -330;
  if (st.holdFront && !hiHand) st.holdFront(st.hands);

  // ---------- head ----------
  const f = st.face, hx = prof ? X(st.head.x) * 0 : 0, hy = st.head.y;
  ctx.save(); ctx.translate(0, hy + 0); ctx.rotate(f.nod * 0.012 * d + (prof ? 0 : f.lookX * 0.01)); ctx.scale(sxH, 1);
  // head origin = head centre. profile: shifted by 4 so the nose side has room
  const lookSh = prof ? 0 : d * turn * 16 + f.lookX * 3;   // front puppet: features slide towards the facing side
  const hh = 'hd';
  if (prof) {
    if (L.hairStyle === 'long' && L.headwear === 'none') cut('lhp', [[-48, -40], [-54, 40], [-30, 58], [10, 52], [12, -40]], hair, { j: 1 });
    ell('ear', -4, 6, 10, 14, skin, { n: 12, sb: 3, so: 2 });
    ell(hh + 'p', 4, 0, 47, 58, skin, { n: 26 });
    cut('nose', [[43, -8], [62, 14], [43, 20]], skin, { j: .6, sb: 3, so: 2 });
    if (L.beard) cut('bdp', [[44, 18], [40, 46], [18, 62], [-10, 62], [-22, 36], [0, 12], [26, 14]], hair, { j: 1.1 });
    if (L.hairStyle !== 'bald') cut('hrp', [[-48, -4], [-47, -46], [-22, -66], [12, -72], [40, -62], [50, -38], [40, -30], [24, -46], [-6, -46], [-28, -26]], hair, { j: 1.1, sb: 3, so: 2 });
    flatEll(26, -6, 5, 7 * f.blink, '#2a2320');
    if (!L.beard) { ctx.save(); ctx.globalAlpha = .22; flatEll(24, 16, 10, 7, '#e0605a'); ctx.restore(); }
    ctx.strokeStyle = L.beard ? '#f3d9d2' : '#7a3b2e'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath();
    if (f.mouthOpen > .05) { ctx.ellipse(32, 28, 6, 3 + 6 * f.mouthOpen, 0, 0, 6.3); ctx.fillStyle = '#6b2b24'; ctx.fill(); } else { ctx.moveTo(24, 28); ctx.quadraticCurveTo(32, 28 + 6, 41, 26); ctx.stroke(); }
    if (L.glasses) { ctx.strokeStyle = '#1d2a4a'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(28, -6, 15, 14, 0, 0, 6.3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(13, -8); ctx.lineTo(-8, -10); ctx.stroke(); }
    headwear(true);
  } else {
    if (L.hairStyle === 'long' && L.headwear === 'none') cut('lhf', [[-62, -40], [-62, 40], [-46, 58], [46, 58], [62, 40], [62, -40]], hair, { j: 1 });
    ell('ear', -54, 4, 10, 14, skin, { n: 12, sb: 3, so: 2 }); ell('ear', 54, 4, 10, 14, skin, { n: 12, sb: 3, so: 2 });
    ell(hh + 'f', 0, 0, 55, 59, skin, { n: 26 });
    if (L.beard) cut('bdf', [[-52, 0], [-48, 34], [-28, 56], [0, 62], [28, 56], [48, 34], [52, 0], [30, 14], [0, 20], [-30, 14]], hair, { j: 1.1 });
    if (L.hairStyle !== 'bald') cut('hrf', [[-58, -4], [-56, -40], [-34, -62], [0, -68], [34, -62], [56, -40], [58, -4], [48, -26], [20, -40], [-20, -40], [-48, -26]], hair, { j: 1.1, sb: 3, so: 2 });
    for (const s of [-1, 1]) flatEll(s * 20 + lookSh, -2, 5, 7 * f.blink, '#2a2320');
    if (!L.beard) { ctx.save(); ctx.globalAlpha = .22; for (const s of [-1, 1]) flatEll(s * 34 + lookSh, 18, 10, 7, '#e0605a'); ctx.restore(); }
    ctx.strokeStyle = L.beard ? '#f3d9d2' : '#7a3b2e'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath();
    if (f.mouthOpen > .05) { ctx.ellipse(lookSh, 28, 10, 4 + 8 * f.mouthOpen, 0, 0, 6.3); ctx.fillStyle = '#6b2b24'; ctx.fill(); }
    else if (f.mouth === 'o') { ctx.ellipse(lookSh, 30, 6, 8, 0, 0, 6.3); ctx.fillStyle = '#6b2b24'; ctx.fill(); }
    else { ctx.moveTo(lookSh - 13, 25); ctx.quadraticCurveTo(lookSh, 25 + 14, lookSh + 13, 25); ctx.stroke(); }
    if (L.glasses) { ctx.strokeStyle = '#1d2a4a'; ctx.lineWidth = 3.5; for (const s of [-20, 20]) { ctx.beginPath(); ctx.ellipse(s + lookSh, -2, 16, 15, 0, 0, 6.3); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(lookSh - 4, -4); ctx.lineTo(lookSh + 4, -4); ctx.stroke(); }
    headwear(false);
  }
  ctx.restore();
  if (st.holdFront && hiHand) st.holdFront(st.hands);
  ctx.restore();

  // hairnet (translucent paper dome), cap, hard hat; coordinates relative to the head centre
  function headwear(isProf) {
    const hw = L.headwear, cx = isProf ? 4 : 0, rx = isProf ? 54 : 63;
    if (hw === 'net') {
      const dome = []; for (let i = 0; i <= 14; i++) { const a = Math.PI + i * Math.PI / 14; dome.push([cx + Math.cos(a) * rx, Math.sin(a) * 64 - 4]); } dome.push([cx + rx - 2, -2], [cx + rx * .6, -22], [cx, -29], [cx - rx * .6, -22], [cx - rx + 2, -2]);
      const solid = L.netSolid, col = solid ? (L.net || '#a3adb2') : 'rgba(214,222,227,.6)';
      ctx.save(); cut('net' + (isProf ? 'p' : 'f'), dome, col, { j: 1, nograin: !!(!solid), sb: 4, so: 2, sa: .2, edge: 'rgba(255,255,255,.7)', lw: 1.8 }); ctx.clip();
      if (!solid) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.3; for (let i = -70; i < 70; i += 17) { ctx.beginPath(); ctx.moveTo(cx + i, -74); ctx.lineTo(cx + i + 40, 26); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx + i + 40, -74); ctx.lineTo(cx + i, 26); ctx.stroke(); } }
      ctx.restore();
    } else if (hw === 'cap') {
      const cc = L.capCol || '#2b4c9b', dome = []; for (let i = 0; i <= 14; i++) { const a = Math.PI + i * Math.PI / 14; dome.push([cx + Math.cos(a) * (rx - 2), Math.sin(a) * 62 - 6]); }
      cut('cap' + (isProf ? 'p' : 'f'), dome, cc, { j: .9 }); cut('capb', isProf ? [[cx + 8, -12], [cx + 76, -4], [cx + 76, 6], [cx + 8, 2]] : [[cx - 52, -12], [cx + 52, -12], [cx + 56, 0], [cx - 56, 0]], DARK(cc), { j: .8 });
    } else if (hw === 'hardhat') {
      const hc = L.capCol || '#e8f03a', dome = []; for (let i = 0; i <= 14; i++) { const a = Math.PI + i * Math.PI / 14; dome.push([cx + Math.cos(a) * (rx + 2), Math.sin(a) * 66 - 6]); }
      cut('hat' + (isProf ? 'p' : 'f'), dome, hc, { j: .9 }); cut('hatb', [[cx - rx - 8, -12], [cx + rx + 8, -12], [cx + rx + 8, 0], [cx - rx - 8, 0]], DARK(hc), { j: .7 }); cut('hatr', [[cx - 7, -70], [cx + 7, -70], [cx + 7, -16], [cx - 7, -16]], 'rgba(255,255,255,.4)', { flat: 1, nograin: 1, noedge: 1, j: .4 });
    }
  }
}
