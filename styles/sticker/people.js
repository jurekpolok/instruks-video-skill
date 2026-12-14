// Sticker people for the THEME_HOOKS.drawPerson hook (see library/people.js poseState). Port of the approved sticker preview figures
// (style-previews-2/sticker-explainer-v2): big round friendly head with rosy cheeks, eyes with a highlight and a smile (mouth opens
// when the person talks), chunky blue shirt, white bib apron with a pocket, white hairnet (solid grey for the supervisor), blue
// gloves, hi-vis vest with reflective stripes, a pointing finger when the arm reaches out. The die-cut border is NOT drawn here:
// theme.js gives every person its own white border through THEME_HOOKS.object. No face mask: a beard is a real beard (only when
// the look asks for one, never on the supervisor), it leaves the mouth free and never covers the nose.
// Pure function of the pose state. Preview drawing units are scaled by K into the flat figure's units (feet at 0,0, up = negative).
const K = 0.6, CX = 260, PY0 = 786;           // preview coordinates: body centre x 260, feet y 786
const HI = '#e8f03a', HIS = '#e3e9ec', GLOVE = '#2f8fc9';
const DARK = c => { if (typeof c !== 'string' || c[0] !== '#' || c.length !== 7) return c; const n = parseInt(c.slice(1), 16), f = v => Math.round(v * 0.84).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };

function ik(sx, sy, tx, ty, side, L1, L2) {
  let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy); const dm = (L1 + L2) * 0.965;
  if (d > dm) { dx *= dm / d; dy *= dm / d; d = dm; } if (d < 30) { dx *= 30 / (d || 1); dy *= 30 / (d || 1); d = 30; }
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), ux = dx / d, uy = dy / d, px = -uy, py = ux;
  const e1 = [sx + ux * a + px * h, sy + uy * a + py * h], e2 = [sx + ux * a - px * h, sy + uy * a - py * h];
  const sc = e => e[1] * .8 + side * (e[0] - sx) * .6; return { e: sc(e1) > sc(e2) ? e1 : e2, h: [sx + dx, sy + dy] };
}

export function drawPerson(ctx, st) {
  const L = st.look, d = st.dir, turn = st.turn, f = st.face;
  const shirt = L.shirt || '#2b4c9b', skin = L.skin || '#f0c6a2', pants = L.trousers || '#3a4452', hair = L.hair || '#3a2a20', bald = L.hairStyle === 'bald', long = L.hairStyle === 'long';
  const sup = L.role === 'supervisor', hw = L.headwear || 'none', apron = Math.min(1, L.apron || 0);
  const sxT = 1 - 0.3 * turn, shd = 1 - 0.45 * turn;
  const circ = (x, y, r, fl) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fl; ctx.fill(); };
  const ell = (x, y, rx, ry, fl) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fillStyle = fl; ctx.fill(); };
  const rr = (x, y, w, h, r, fl) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fl; ctx.fill(); };
  const line = (x0, y0, x1, y1, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  const prev = fn => { ctx.save(); ctx.scale(K * sxT, K); ctx.translate(-CX, -PY0); fn(); ctx.restore(); };   // draw in preview coordinates
  const headAt = (fn, sx = 1) => { ctx.save(); ctx.translate(st.head.x, st.head.y - 14); ctx.rotate(f.nod * 0.012 * d); ctx.scale(K * sx, K); ctx.translate(-CX, -130); fn(); ctx.restore(); };

  ctx.save();
  // ---------- legs ----------
  const legs = [...st.legs].sort((a, b) => (b.far ? 1 : 0) - (a.far ? 1 : 0));
  for (const lg of legs) {
    const col = lg.far ? DARK(pants) : pants, [hx, hy] = lg.hip, [kx, ky] = lg.knee, [fx, fy] = lg.foot;
    line(hx, hy, kx, ky, 50, col); line(kx, ky, fx, fy - 6, 46, col);
    ell(fx + lg.sd * 3 + d * turn * 12, fy - 11, 34, 15, '#1b222c');
  }
  ctx.translate(0, st.upperDy);

  // ---------- geometry of the arms ----------
  const L1 = 88, L2 = 86, SY = -312, arm = {};
  for (const [key, sd] of [['r', 1], ['l', -1]]) {
    const a = st.arms[key], sh = [sd * 66 * (1 - 0.55 * turn) + d * turn * 4, SY], tg = st.hands[key], r = ik(sh[0], sh[1], tg[0], tg[1], sd, L1, L2);
    arm[key] = { sh, e: r.e, h: r.h, far: a.far, sd };
  }
  const drawArm = g => {
    const sk = g.far ? DARK(skin) : skin, sc = g.far ? DARK(shirt) : shirt, [hx, hy] = g.h, ux0 = hx - g.e[0], uy0 = hy - g.e[1], ul = Math.hypot(ux0, uy0) || 1, ux = ux0 / ul, uy = uy0 / ul;
    line(g.sh[0], g.sh[1], g.e[0], g.e[1], 38, sc); line(g.e[0], g.e[1], hx, hy, 25, sk);
    if (L.gloves) line(hx - ux * 22, hy - uy * 22, hx - ux * 13, hy - uy * 13, 29, GLOVE);
    circ(g.sh[0], g.sh[1], 19, sc);
    const sdx = hx - g.sh[0], sdy = hy - g.sh[1], ext = Math.hypot(sdx, sdy), pointing = ext > 150 && Math.abs(sdy) < ext * 0.55 && !g.far;   // arm held out sideways = pointing
    if (pointing) { const px = Math.sign(sdx) || 1; ctx.save(); ctx.translate(hx, hy); ctx.beginPath(); ctx.roundRect(px > 0 ? 3 : -34, -7, 31, 14, 7); ctx.fillStyle = L.gloves ? GLOVE : sk; ctx.fill(); ctx.restore(); }
    circ(hx, hy, L.gloves ? 20 : 18, L.gloves ? GLOVE : sk);
    if (L.gloves) circ(hx - 5, hy - 6, 6, 'rgba(255,255,255,.35)');
  };
  const farG = ['r', 'l'].map(k => arm[k]).find(g => g.far);
  if (farG) drawArm(farG);

  // ---------- long hair behind the body ----------
  if (long && !bald) headAt(() => { rr(CX - 92, 56, 184, 220, 76, hair); }, shd);

  // ---------- torso ----------
  prev(() => {
    ctx.fillStyle = skin; ctx.fillRect(CX - 30, 176, 60, 70);
    rr(CX - 122, 212, 244, 272, [74, 74, 14, 14], shirt);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.moveTo(CX - 36, 210); ctx.lineTo(CX + 36, 210); ctx.lineTo(CX, 262); ctx.closePath(); ctx.fill();
    if (L.vest) {
      rr(CX - 116, 218, 232, 262, [68, 68, 10, 10], HI);
      ctx.fillStyle = shirt; ctx.beginPath(); ctx.moveTo(CX - 46, 216); ctx.lineTo(CX + 46, 216); ctx.lineTo(CX, 304); ctx.closePath(); ctx.fill();
      ctx.fillStyle = skin; ctx.beginPath(); ctx.moveTo(CX - 32, 212); ctx.lineTo(CX + 32, 212); ctx.lineTo(CX, 266); ctx.closePath(); ctx.fill();
      ctx.fillStyle = HIS;
      ctx.beginPath(); ctx.moveTo(CX - 100, 232); ctx.lineTo(CX - 76, 232); ctx.lineTo(CX - 26, 480); ctx.lineTo(CX - 50, 480); ctx.fill();
      ctx.beginPath(); ctx.moveTo(CX + 100, 232); ctx.lineTo(CX + 76, 232); ctx.lineTo(CX + 26, 480); ctx.lineTo(CX + 50, 480); ctx.fill(); ctx.fillRect(CX - 116, 392, 232, 22);
    }
    if (apron > 0.02) {
      ctx.save(); ctx.translate(0, 236); ctx.scale(1, apron); ctx.translate(0, -236); ctx.globalAlpha = Math.min(1, apron * 3);
      ctx.fillStyle = '#f9fbfb'; ctx.strokeStyle = '#cbd6d9'; ctx.lineWidth = 4;
      if (L.vest) { ctx.beginPath(); ctx.roundRect(CX - 118, 424, 236, 242, [8, 8, 30, 30]); ctx.fill(); ctx.stroke(); rr(CX - 118, 424, 236, 24, 8, '#e8eef0'); }
      else {
        ctx.beginPath(); ctx.moveTo(CX - 62, 236); ctx.lineTo(CX + 62, 236); ctx.lineTo(CX + 80, 410); ctx.lineTo(CX + 116, 424); ctx.lineTo(CX + 118, 640); ctx.quadraticCurveTo(CX + 118, 666, CX + 92, 666); ctx.lineTo(CX - 92, 666); ctx.quadraticCurveTo(CX - 118, 666, CX - 118, 640); ctx.lineTo(CX - 116, 424); ctx.lineTo(CX - 80, 410); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#d7e1e4'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(CX - 58, 238); ctx.lineTo(CX - 24, 206); ctx.moveTo(CX + 58, 238); ctx.lineTo(CX + 24, 206); ctx.stroke();
      }
      ctx.strokeStyle = '#cbd6d9'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(CX - 60, 520, 120, 72, 10); ctx.stroke();
      ctx.restore();
    }
  });
  if (st.holdBack) st.holdBack(st.hands);

  // ---------- near arms ----------
  for (const k of ['r', 'l']) if (!arm[k].far) drawArm(arm[k]);
  const hiHand = Math.min(st.hands.r[1], st.hands.l[1]) < -330;
  if (st.holdFront && !hiHand) st.holdFront(st.hands);

  // ---------- head ----------
  const lk = f.lookX * 3 + d * turn * 22;
  headAt(() => {
    const cx = CX;
    if (!bald && !long) circ(cx, 118, 84, hair);
    circ(cx - 77, 140, 17, skin); circ(cx + 77, 140, 17, skin); circ(cx, 130, 78, skin);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, 130, 78, 0, 7); ctx.clip();
    if (!bald) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(cx, 70, 84, 40, 0, 0, 7); ctx.fill(); }
    if (L.beard && !sup) { ctx.fillStyle = hair; ctx.beginPath(); ctx.moveTo(cx - 80, 150); ctx.quadraticCurveTo(cx - 70, 172, cx - 38, 176); ctx.lineTo(cx + 38, 176); ctx.quadraticCurveTo(cx + 70, 172, cx + 80, 150); ctx.lineTo(cx + 90, 236); ctx.lineTo(cx - 90, 236); ctx.closePath(); ctx.fill(); ell(cx + lk * .6, 178, 30, 15, skin); }
    ctx.restore();
    if (hw === 'net') {
      const net = L.net || '#ffffff', solid = L.netSolid, na = solid ? .94 : .62;
      ctx.save(); ctx.globalAlpha = na; ctx.fillStyle = net; ctx.beginPath(); ctx.ellipse(cx, 98, 88, 64, 0, Math.PI, 0); ctx.lineTo(cx + 88, 100); ctx.ellipse(cx, 100, 88, 20, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, 98, 86, 62, 0, Math.PI, 0); ctx.lineTo(cx + 86, 100); ctx.lineTo(cx - 86, 100); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = solid ? 'rgba(60,70,74,.45)' : 'rgba(150,170,180,.6)'; ctx.lineWidth = 2.5;
      for (let i = -8; i < 12; i++) { ctx.beginPath(); ctx.moveTo(cx - 100 + i * 20, 30); ctx.lineTo(cx - 20 + i * 20, 110); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx + 100 - i * 20, 30); ctx.lineTo(cx + 20 - i * 20, 110); ctx.stroke(); }
      ctx.restore(); line(cx - 84, 100, cx + 84, 100, 8, solid ? '#7c868a' : '#c5d2d8');
    } else if (hw === 'cap' || hw === 'hardhat') {
      const cc = L.capCol || (hw === 'cap' ? '#2b4c9b' : HI), r = hw === 'cap' ? 86 : 92;
      ctx.fillStyle = cc; ctx.beginPath(); ctx.ellipse(cx, 100, r, 68, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
      rr(cx - r - 4, 94, 2 * r + 8, 16, 8, DARK(cc)); if (hw === 'cap') rr(cx + lk * .5 - 4, 98, 96, 15, 8, DARK(cc)); else rr(cx - 10, 36, 20, 60, 8, 'rgba(255,255,255,.4)');
    }
    // face
    const ey = 140, er = 12 * Math.max(.12, f.blink);
    ell(cx - 28 + lk, ey, 9, er, '#1c2420'); ell(cx + 28 + lk, ey, 9, er, '#1c2420'); circ(cx - 25 + lk, ey - 5, 3, '#fff'); circ(cx + 31 + lk, ey - 5, 3, '#fff');
    if (!L.beard || sup) { circ(cx - 48 + lk * .5, 166, 13, L.cheek || 'rgba(230,100,100,.26)'); circ(cx + 48 + lk * .5, 166, 13, L.cheek || 'rgba(230,100,100,.26)'); }
    const my = L.beard && !sup ? 180 : 160, mc = L.beard && !sup ? '#f2dccb' : '#3a2418';
    ctx.strokeStyle = mc; ctx.fillStyle = '#6b2b24'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    if (f.mouthOpen > .05) { ctx.beginPath(); ctx.ellipse(cx + lk, my + 4, 17, 5 + 15 * f.mouthOpen, 0, 0, 7); ctx.fill(); }
    else if (f.mouth === 'o') { ctx.beginPath(); ctx.ellipse(cx + lk, my + 6, 10, 13, 0, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(cx + lk, my, 24, .18 * Math.PI, .82 * Math.PI); ctx.stroke(); }
    if (L.glasses) { ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = 7; for (const s of [-32, 32]) { ctx.beginPath(); ctx.arc(cx + s + lk * .5, ey, 25, 0, 7); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(cx - 8 + lk * .5, ey - 2); ctx.lineTo(cx + 8 + lk * .5, ey - 2); ctx.stroke(); }
  }, shd);
  ctx.restore();
  if (st.holdFront && hiHand) st.holdFront(st.hands);
  void sxT;
}
