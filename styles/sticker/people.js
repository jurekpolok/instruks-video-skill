// Sticker people for THEME_HOOKS.drawPerson (see library/people.js poseState).
// DIRECT COPY of the approved figure code of style-previews-2/styles/sticker-explainer-v2 (drawPerson, ik, POSE legs 'S'/'A'/'B'):
// same geometry, same numbers (limb widths 60/40, legs 86 wide with 58x24 shoes, hands 30/34/42, head 78 with 17 ears, eyes 9x12,
// cheeks 13, smile r 24, hairnet 62 % white / solid grey for the supervisor, bib apron with pocket, hi-vis vest with reflex stripes).
// Everything is drawn in the PREVIEW coordinate system (feet y 786, body centre x 260) scaled uniformly by K into the engine's units.
// Only the interface differs: arm targets come from the engine pose (st.hands) instead of POSE presets (scaled to the shorter preview
// arms), legs use the preview's three stances (stand / stride A / stride B) driven by the walk phase, held props are drawn by the
// engine through st.holdBack / st.holdFront at the real hand positions. The die-cut border is NOT drawn here (theme.js object hook).
const K = 0.6, CX = 260, FEET = 786;
const BCC = { shirt: '#2b4c9b', hivis: '#e8f03a' };
const ARM_R = 0.76;                           // engine arm reach (162) -> preview reach (L1 108 + L2 100 = 208), in preview units
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const circ = (g, x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); };
const ell = (g, x, y, rx, ry, f) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = f; g.fill(); };

function ik(sx, sy, tx, ty, side) {            // verbatim from the preview
  const L1 = 108, L2 = 100; let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy); const dm = L1 + L2 - 3;
  if (d > dm) { dx *= dm / d; dy *= dm / d; d = dm; } if (d < 40) { dx *= 40 / (d || 1); dy *= 40 / (d || 1); d = 40; }
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), ux = dx / d, uy = dy / d, px = -uy, py = ux;
  const e1 = [sx + ux * a + px * h, sy + uy * a + py * h], e2 = [sx + ux * a - px * h, sy + uy * a - py * h];
  const s = e => e[1] * .8 + side * (e[0] - sx) * .6; const e = s(e1) > s(e2) ? e1 : e2;
  return { e, h: [sx + dx, sy + dy] };
}

export function drawPerson(ctx, st) {
  const L = st.look, g = ctx, o = st.o || {};
  const skin = L.skin || '#f0c6a2', shirt = L.shirt || BCC.shirt, pants = o.trousers || '#3a4452', hair = L.hair || '#3a2a20', bald = L.hairStyle === 'bald', long = L.hairStyle === 'long';
  const sup = L.role === 'supervisor', hw = L.headwear || 'none', apron = Math.min(1, L.apron || 0), glove = !!L.gloves;
  const cx = CX, f = st.face, lk = (f.lookX || 0) * 5 + st.dir * st.turn * 8;
  const P = fn => { g.save(); g.scale(K, K); g.translate(-CX, -FEET); fn(); g.restore(); };   // draw in preview coordinates
  const toFlat = (x, y) => [(x - CX) * K, (y - FEET) * K];

  // ground shadow (preview gshadow(130)): handed to theme.js, which draws it under the die-cut (not inside the sticker)
  if (!st.noShadow && globalThis.THEME_FRAME) (globalThis.THEME_FRAME.gshadow = globalThis.THEME_FRAME.gshadow || []).push({ m: g.getTransform(), rx: 130 * K, ry: 20 * K, dy: -6 * K });

  g.save();
  // whole-figure idle bob (preview actor(): sin(T*2.1+ph)*3)
  if (!st.amp) g.translate(0, Math.sin(st.t * 2.1 + (st.seed || 0)) * 3 * K);
  // ---------- legs (stances S / A / B of the preview) ----------
  P(() => {
    const leg = (x0, x1, y1) => { g.lineCap = 'round'; g.strokeStyle = pants; g.lineWidth = 86; g.beginPath(); g.moveTo(cx + x0, 470); g.lineTo(cx + x1, y1 - 30); g.stroke(); ell(g, cx + x1 + (x1 < x0 ? -8 : 8), y1, 58, 24, '#1b222c'); };
    if (st.sit > 0.3) {   // seated: bend through the engine's knee (the preview had no seated figure)
      for (const lg of st.legs) { const [hx, hy] = lg.hip, [kx, ky] = lg.knee, [fx, fy] = lg.foot, T = (x, y) => [x / K + CX, y / K + FEET];
        const a = T(hx, hy), b = T(kx, ky), c = T(fx, fy); g.lineCap = 'round'; g.strokeStyle = pants; g.lineWidth = 86; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1] - 30); g.stroke(); ell(g, c[0] + 10, c[1], 58, 24, '#1b222c'); }
    } else if (st.amp > 0.04) { const A = Math.sin(st.ph) > 0; if (A) { leg(-44, -76, 786); leg(44, 62, 736); } else { leg(-44, -62, 736); leg(44, 76, 786); } }
    else { leg(-44, -52, 786); leg(44, 52, 786); }
  });
  g.translate(0, st.upperDy);

  // ---------- arms: engine pose -> preview IK ----------
  const S = { l: [cx - 112, 254], r: [cx + 112, 254] }, arm = {}, handsFlat = {};
  for (const [key, sd] of [['r', 1], ['l', -1]]) {
    const a = st.arms[key], vx = (st.hands[key][0] - a.sx) / K * ARM_R, vy = (st.hands[key][1] - a.sy) / K * ARM_R;
    const hang = Math.abs(vy) > Math.abs(vx) * 3, { e, h } = ik(S[key][0], S[key][1], S[key][0] + vx * (hang ? 1.5 : 1), S[key][1] + vy, sd);   // hanging arms hang slightly out like the preview's idle (hand 34 beside the shoulder)
    arm[key] = { e, h, sd, sh: S[key] }; handsFlat[key] = toFlat(h[0], h[1]);
  }
  // long hair behind the body
  if (long && !bald) P(() => { rr(g, cx - 92, 56, 184, 220, 76); g.fillStyle = hair; g.fill(); });
  // ---------- torso ----------
  P(() => {
    g.fillStyle = skin; g.fillRect(cx - 30, 176, 60, 70);
    g.fillStyle = shirt; rr(g, cx - 122, 212, 244, 272, [74, 74, 14, 14]); g.fill();
    g.fillStyle = skin; g.beginPath(); g.moveTo(cx - 36, 210); g.lineTo(cx + 36, 210); g.lineTo(cx, 262); g.closePath(); g.fill();
    if (L.vest) {
      g.fillStyle = BCC.hivis; rr(g, cx - 116, 218, 232, 262, [68, 68, 10, 10]); g.fill();
      g.fillStyle = shirt; g.beginPath(); g.moveTo(cx - 46, 216); g.lineTo(cx + 46, 216); g.lineTo(cx, 304); g.closePath(); g.fill();
      g.fillStyle = skin; g.beginPath(); g.moveTo(cx - 32, 212); g.lineTo(cx + 32, 212); g.lineTo(cx, 266); g.closePath(); g.fill();
      g.fillStyle = '#e3e9ec'; g.beginPath(); g.moveTo(cx - 100, 232); g.lineTo(cx - 76, 232); g.lineTo(cx - 26, 480); g.lineTo(cx - 50, 480); g.fill();
      g.beginPath(); g.moveTo(cx + 100, 232); g.lineTo(cx + 76, 232); g.lineTo(cx + 26, 480); g.lineTo(cx + 50, 480); g.fill(); g.fillRect(cx - 116, 392, 232, 22);
    } else if (apron < 0.02) { g.fillStyle = '#fff'; g.font = '800 30px Cap'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BCC', cx - 62, 300); }
    if (apron > 0.02) {
      g.save(); g.translate(0, 236); g.scale(1, apron); g.translate(0, -236); g.globalAlpha = Math.min(1, apron * 3);
      g.fillStyle = '#f9fbfb'; g.strokeStyle = '#cbd6d9'; g.lineWidth = 4;
      if (L.vest) { rr(g, cx - 118, 424, 236, 242, [8, 8, 30, 30]); g.fill(); g.stroke(); g.fillStyle = '#e8eef0'; rr(g, cx - 118, 424, 236, 24, 8); g.fill(); }
      else { g.beginPath(); g.moveTo(cx - 62, 236); g.lineTo(cx + 62, 236); g.lineTo(cx + 80, 410); g.lineTo(cx + 116, 424); g.lineTo(cx + 118, 640); g.quadraticCurveTo(cx + 118, 666, cx + 92, 666); g.lineTo(cx - 92, 666); g.quadraticCurveTo(cx - 118, 666, cx - 118, 640); g.lineTo(cx - 116, 424); g.lineTo(cx - 80, 410); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = '#d7e1e4'; g.lineWidth = 10; g.beginPath(); g.moveTo(cx - 58, 238); g.lineTo(cx - 24, 206); g.moveTo(cx + 58, 238); g.lineTo(cx + 24, 206); g.stroke(); }
      g.strokeStyle = '#cbd6d9'; g.lineWidth = 4; g.beginPath(); g.roundRect(cx - 60, 520, 120, 72, 10); g.stroke();
      g.restore();
    }
  });
  if (st.holdBack) st.holdBack(handsFlat);
  // ---------- arms (limbs), held item, hands ----------
  P(() => {
    for (const k of ['r', 'l']) { const A = arm[k];
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = shirt; g.lineWidth = 60; g.beginPath(); g.moveTo(A.sh[0], A.sh[1]); g.lineTo(A.e[0], A.e[1]); g.stroke();
      g.strokeStyle = skin; g.lineWidth = 40; g.beginPath(); g.moveTo(A.e[0], A.e[1]); g.lineTo(A.h[0], A.h[1]); g.stroke();
      if (glove) { g.strokeStyle = '#2f8fc9'; g.lineWidth = 46; const ux = A.h[0] - A.e[0], uy = A.h[1] - A.e[1], dl = Math.hypot(ux, uy) || 1; g.beginPath(); g.moveTo(A.h[0] - ux / dl * 34, A.h[1] - uy / dl * 34); g.lineTo(A.h[0] - ux / dl * 24, A.h[1] - uy / dl * 24); g.stroke(); }
      circ(g, A.sh[0], A.sh[1], 30, shirt);
    }
  });
  const hiHand = Math.min(st.hands.r[1], st.hands.l[1]) < -330;
  if (st.holdFront && !hiHand) st.holdFront(handsFlat);
  P(() => {
    for (const k of ['r', 'l']) { const A = arm[k], [hx, hy] = A.h;
      if (glove) { circ(g, hx, hy, 34, '#2f8fc9'); circ(g, hx - 8, hy - 10, 10, 'rgba(255,255,255,.35)'); } else circ(g, hx, hy, 30, skin);
      const sdx = hx - A.sh[0], sdy = hy - A.sh[1], ext = Math.hypot(sdx, sdy);
      if (ext > 190 && Math.abs(sdy) < ext * 0.55) { const dd = Math.sign(sdx) || 1; g.fillStyle = glove ? '#2f8fc9' : skin; g.save(); g.translate(hx, hy); g.beginPath(); g.roundRect(dd > 0 ? 6 : -58, -12, 52, 24, 12); g.fill(); g.restore(); }   // pointing finger
    }
  });
  // ---------- head ----------
  g.save(); g.translate(0, (f.nod || 0) * 0.6); P(() => {
    if (!bald && !long) circ(g, cx, 118, 84, hair);
    circ(g, cx - 77, 140, 17, skin); circ(g, cx + 77, 140, 17, skin); circ(g, cx, 130, 78, skin);
    g.save(); g.beginPath(); g.arc(cx, 130, 78, 0, 7); g.clip();
    if (!bald) { g.fillStyle = hair; g.beginPath(); g.ellipse(cx, 70, 84, 40, 0, 0, 7); g.fill(); }
    if (L.beard && !sup) { g.fillStyle = hair; g.fillRect(cx - 90, 156, 180, 80); ell(g, cx, 168, 34, 19, skin); }
    g.restore();
    if (hw === 'net') {
      const net = L.net || '#ffffff', na = L.netSolid ? .94 : .62;
      g.save(); g.globalAlpha = na; g.fillStyle = net; g.beginPath(); g.ellipse(cx, 98, 88, 64, 0, Math.PI, 0); g.lineTo(cx + 88, 100); g.ellipse(cx, 100, 88, 20, 0, 0, Math.PI); g.closePath(); g.fill(); g.restore();
      g.save(); g.beginPath(); g.ellipse(cx, 98, 86, 62, 0, Math.PI, 0); g.lineTo(cx + 86, 100); g.lineTo(cx - 86, 100); g.closePath(); g.clip();
      g.strokeStyle = L.netSolid ? 'rgba(60,70,74,.45)' : 'rgba(150,170,180,.6)'; g.lineWidth = 2.5;
      for (let i = -8; i < 12; i++) { g.beginPath(); g.moveTo(cx - 100 + i * 20, 30); g.lineTo(cx - 20 + i * 20, 110); g.stroke(); g.beginPath(); g.moveTo(cx + 100 - i * 20, 30); g.lineTo(cx + 20 - i * 20, 110); g.stroke(); }
      g.restore();
      g.strokeStyle = L.netSolid ? '#7c868a' : '#c5d2d8'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 84, 100); g.quadraticCurveTo(cx, 112, cx + 84, 100); g.stroke();
    } else if (hw === 'cap' || hw === 'hardhat') {
      const cc = L.capCol || (hw === 'cap' ? '#2b4c9b' : BCC.hivis), r = hw === 'cap' ? 86 : 92;
      g.fillStyle = cc; g.beginPath(); g.ellipse(cx, 100, r, 68, 0, Math.PI, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)'; rr(g, cx - r - 4, 94, 2 * r + 8, 16, 8); g.fill(); if (hw === 'cap') { rr(g, cx + lk * .5 - 4, 98, 96, 15, 8); g.fill(); }
    }
    const ey = 140, er = 12 * Math.max(.12, f.blink);
    ell(g, cx - 28 + lk, ey, 9, er, '#1c2420'); ell(g, cx + 28 + lk, ey, 9, er, '#1c2420'); circ(g, cx - 25 + lk, ey - 5, 3, '#fff'); circ(g, cx + 31 + lk, ey - 5, 3, '#fff');
    circ(g, cx - 48, 166, 13, 'rgba(230,100,100,.26)'); circ(g, cx + 48, 166, 13, 'rgba(230,100,100,.26)');
    g.strokeStyle = '#3a2418'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(cx, 160, 24, .18 * Math.PI, .82 * Math.PI); g.stroke();
    if (L.glasses) { g.strokeStyle = '#2a2a30'; g.lineWidth = 7; g.beginPath(); g.arc(cx - 32 + lk * .5, ey, 25, 0, 7); g.stroke(); g.beginPath(); g.arc(cx + 32 + lk * .5, ey, 25, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - 8, ey - 2); g.lineTo(cx + 8, ey - 2); g.stroke(); }
  }); g.restore();
  g.restore();
  if (st.holdFront && hiHand) st.holdFront(handsFlat);
}
