import { ctx, C, clamp, lerp, seg, io, outBack, mod, rr, fillRR, circ, ell, poly, line, stroke, rng } from '../engine/gfx.js';
// ============================ CHARACTERS ============================
// Arms are given in SCREEN angles (absolute): phi = 0 hangs straight down, +PI/2 points to +x, PI points up.
// arms: { r:[phi1,phi2], l:[phi1,phi2] }  (r = the arm on screen-right when facing front, l = screen-left)
export const A = {
  down: sd => [sd * 0.13, sd * 0.1],
  out: (sd, k = 1.0) => [sd * k, sd * (k + .15)],
  up: (sd, k = 2.7) => [sd * k, sd * (k + .1)],
};
const L1 = 82, L2 = 80;

function footCycle(p, A_, lift) {
  p = mod(p, Math.PI * 2);
  if (p < Math.PI) return [A_ * (1 - 2 * p / Math.PI), 0];                      // stance: foot slides back under the body
  const u = (p - Math.PI) / Math.PI; return [-A_ + 2 * A_ * io(u), Math.sin(Math.PI * u) * lift]; // swing
}
// 2-bone leg solve shared by the flat drawing and the theme hook: returns the (clamped) foot and the knee
function legJoints(hx, hy, fx, fy, d, bend) {
  let dx = fx - hx, dy = fy - hy, dist = Math.hypot(dx, dy); const mx = L1 + L2 - 0.8;
  if (dist > mx) { fx = hx + dx / dist * mx; fy = hy + dy / dist * mx; dx = fx - hx; dy = fy - hy; dist = mx; }
  const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  let px = -dy / dist, py = dx / dist; if (px * d < 0) { px = -px; py = -py; }
  const k = bend * hh, kx = hx + dx * a / dist + px * k, ky = hy + dy * a / dist + py * k;
  return { fx, fy, kx, ky };
}
function drawLeg(hx, hy, fx, fy, d, bend, col, shoe, turn) {
  const J = legJoints(hx, hy, fx, fy, d, bend); fx = J.fx; fy = J.fy; const kx = J.kx, ky = J.ky;
  stroke(col, 40); line(hx, hy, kx, ky); stroke(col, 34); line(kx, ky, fx, fy);
  const sw = 60, off = d * turn * 17;
  fillRR(shoe, fx + off - sw / 2 - 1, fy - 26, sw, 28, [16, 16, 8, 8]);
  fillRR('rgba(255,255,255,0.18)', fx + off - sw / 2 + 6, fy - 22, sw - 12, 5, 2.5);
}

// ---- theme hook: pose data for per-theme figure drawing ---------------------------------------------------------------
// person() calls globalThis.THEME_HOOKS.drawPerson(ctx, st) with ctx already translated to the feet (0,0) and scaled by st.s.
// Units are the flat figure's (about 430 tall, y up = negative). Draw legs first, then ctx.translate(0, st.upperDy), then the
// rest (torso, arms, head). st.holdBack(st.hands) / st.holdFront(st.hands) (may be null) draw the held props; call them in the
// upper frame (after the translate): holdBack before the near arm, holdFront after it. Return false to use the flat drawing.
// st = { t, s, dir (+1 faces right), turn (0 front .. 1 profile), sit, amp (walk 0..1), ph (walk phase), upperDy, seed, o (full options),
//   look {skin, skinD, hair, hairStyle, beard, glasses, headwear net|cap|hardhat|none, net, netSolid, capCol, shirt, shirtD, trousers, vest, apron 0..1, gloves, brw, cheek, role},
//   face {nod (px), lookX, lookY, talk 0..1, mouthOpen 0..1 (animated), blink 0..1, brow, mouth ('o'|undefined)},
//   torso {x, w, top, bottom}, head {x, y, R, psi}, neck {x, y},
//   legs [{sd, far, hip:[x,y], knee:[x,y], foot:[x,y], lift}]  (lower-frame coordinates, before upperDy),
//   arms {r:{sx,sy,ex,ey,hx,hy,far}, l:{...}} (upper frame), farSd (+1/-1/0 = arm drawn behind the torso), hands {r:[x,y], l:[x,y]},
//   holdBack, holdFront, noShadow, ik: ik2 }
export function ik2(ax, ay, bx, by, l1, l2, side = 1) {
  let dx = bx - ax, dy = by - ay, dist = Math.hypot(dx, dy); const mx = l1 + l2 - 0.5;
  if (dist > mx) { dx *= mx / dist; dy *= mx / dist; dist = mx; } if (dist < 8) dist = 8;
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const px = -dy / dist * side, py = dx / dist * side;
  return { ex: ax + dx * a / dist + px * h, ey: ay + dy * a / dist + py * h, hx: ax + dx, hy: ay + dy };
}
function poseState(o, t) {
  const s = o.s || 1, d = o.dir || 1, turn = o.turn || 0, sit = o.sit || 0, amp = o.walkAmp || 0, ph = o.ph || 0, seed = o.seed || 0;
  const bob = amp > 0 ? -(0.5 - 0.5 * Math.cos(2 * ph)) * 8 * amp : 0;
  const tw = lerp(136, 92, turn), hipY = -158 + 76 * sit, bendK = Math.min(1, turn * 1.6 + amp * 0.5 + sit);
  const legs = [];
  for (const sd of [-1, 1]) {
    const p = ph + (sd > 0 ? Math.PI : 0);
    const [f, lf] = amp > 0 ? footCycle(p, 44 * amp, 30 * amp) : [0, 0];
    const hx = sd * lerp(26, 4, turn), fx = sd * lerp(26, 3, turn) + d * f * turn + d * sit * 74 * (0.4 + 0.6 * turn);
    const J = legJoints(hx, hipY, fx, -lf, d, bendK);
    legs.push({ sd, far: turn > 0.3 && sd === d, hip: [hx, hipY], knee: [J.kx, J.ky], foot: [J.fx, J.fy], lift: lf });
  }
  const ar = o.arms || {}, angs = { r: ar.r || A.down(1), l: ar.l || A.down(-1) }, farSd = turn > 0.45 ? d : 0, arms = {}, hands = {};
  for (const [k, sd] of [['r', 1], ['l', -1]]) {
    const sx = sd * lerp(tw / 2 + 2, 4, turn) + d * turn * 2, sy = -295, [p1, p2] = angs[k];
    const ex = sx + Math.sin(p1) * L1, ey = sy + Math.cos(p1) * L1, hx = ex + Math.sin(p2) * L2, hy = ey + Math.cos(p2) * L2;
    arms[k] = { sx, sy, ex, ey, hx, hy, far: farSd === sd, sd }; hands[k] = [hx, hy];
  }
  const blink = mod(t + seed * 0.93, 3.7) < 0.11 ? 0.15 : 1, talk = o.talk || 0;
  return { t, s, dir: d, turn, sit, amp, ph, upperDy: 76 * sit + bob, seed, o, noShadow: !!o.noShadow, ik: ik2,
    look: { skin: o.skin, skinD: o.skinD || o.skin, hair: o.hair, hairStyle: o.hairStyle, beard: !!o.beard, glasses: !!o.glasses, headwear: o.headwear || (o.net ? 'net' : 'none'), net: o.net, netSolid: !!o.netSolid,
      capCol: o.capCol, shirt: o.shirt, shirtD: o.shirtD || o.shirt, trousers: o.trousers || C.navy, vest: !!o.vest, apron: o.apron || 0, gloves: !!o.gloves, brw: o.brw, cheek: o.cheek, role: o.role },
    face: { nod: o.nod || 0, lookX: o.lookX || 0, lookY: o.lookY || 0, talk, mouthOpen: talk > 0.01 ? talk * (0.35 + 0.65 * Math.abs(Math.sin(t * 11 + seed))) : 0, blink, brow: o.brow || 0, mouth: o.mouth },
    torso: { x: d * turn * 3, w: tw, top: -325, bottom: -129 }, head: { x: (o.headX || 0) + d * turn * 3, y: -378 + (o.nod || 0), R: 50, psi: turn * Math.PI / 2 }, neck: { x: d * turn * 3 + d * turn * 6, y: -362 },
    legs, arms, farSd, hands, holdBack: o.holdBack || null, holdFront: o.holdFront || null };
}

export function person(x, y, o, t) {
  o = globalThis.THEME_HOOKS?.person?.(o) || o;   // optional theme hook (returns an adjusted copy of the person options)
  const s = o.s || 1, d = o.dir || 1, turn = o.turn || 0, psi = turn * Math.PI / 2;
  const sit = o.sit || 0, amp = o.walkAmp || 0, ph = o.ph || 0, seed = o.seed || 0;
  const bob = amp > 0 ? -(0.5 - 0.5 * Math.cos(2 * ph)) * 8 * amp : 0;
  ctx.save(); ctx.translate(x, y + (o.dy || 0)); ctx.scale(s, s);
  { // optional per-theme drawing: globalThis.THEME_HOOKS.drawPerson(ctx, state) -> return false to fall back to the flat drawing
    const dp = globalThis.THEME_HOOKS?.drawPerson;
    if (dp && dp(ctx, poseState(o, t)) !== false) { ctx.restore(); return; }
  }
  if (!o.noShadow) poly(C.shadow, [[-52, 0], [52, 0], [200, 22], [100, 22]]);
  const tw = lerp(136, 92, turn);
  // ---- legs
  const hipY = -158 + 76 * sit, bendK = Math.min(1, turn * 1.6 + amp * 0.5 + sit);
  for (const sd of [-1, 1]) {
    const far = turn > 0.3 && sd === d;
    const p = ph + (sd > 0 ? Math.PI : 0);
    const [f, lf] = amp > 0 ? footCycle(p, 44 * amp, 30 * amp) : [0, 0];
    const hx = sd * lerp(26, 4, turn);
    let fx = sd * lerp(26, 3, turn) + d * f * turn + d * sit * 74 * (0.4 + 0.6 * turn);
    const fy = -lf;
    drawLeg(hx, hipY, fx, fy, d, bendK, far ? '#1c2a48' : (o.trousers || C.navy), C.ink, turn);
  }
  ctx.translate(0, 76 * sit + bob);
  const hands = { r: null, l: null };
  const armPts = (sd, ang) => {
    const sx = sd * lerp(tw / 2 + 2, 4 * (sd === d ? 1 : 1), turn) + d * turn * 2, sy = -295;
    const [p1, p2] = ang;
    const ex = sx + Math.sin(p1) * L1, ey = sy + Math.cos(p1) * L1, hx = ex + Math.sin(p2) * L2, hy = ey + Math.cos(p2) * L2;
    return { sx, sy, ex, ey, hx, hy };
  };
  const drawArm = (sd, ang, shade) => {
    const g = armPts(sd, ang); hands[sd > 0 ? 'r' : 'l'] = [g.hx, g.hy];
    ctx.lineCap = 'round';
    const skinC = o.vest ? o.skin : o.skin;
    stroke(shade ? o.skinD || o.skin : o.skin, 29); line(g.ex, g.ey, g.hx, g.hy);
    stroke(shade ? o.shirtD || o.shirt : o.shirt, 40); line(g.sx, g.sy, g.ex, g.ey);
    if (o.gloves) { circ(C.glove, g.hx, g.hy, 22); const q = Math.atan2(g.hy - g.ey, g.hx - g.ex); stroke(C.glove2, 8); ctx.beginPath(); ctx.arc(g.ex + (g.hx - g.ex) * .7, g.ey + (g.hy - g.ey) * .7, 15, q + 1.57 - .7, q + 1.57 + .7); ctx.stroke(); }
    else circ(o.skin, g.hx, g.hy, 19);
  };
  const ar = o.arms || {};
  const aR = ar.r || A.down(1), aL = ar.l || A.down(-1);
  const farSd = turn > 0.45 ? d : 0;
  if (farSd === 1) drawArm(1, aR, true); if (farSd === -1) drawArm(-1, aL, true);
  // ---- torso
  const tcol = o.vest ? C.hivis : o.shirt, tx = d * turn * 3;
  fillRR(tcol, tx - tw / 2, -325, tw, 196, [48, 48, 24, 24]);
  if (o.vest) {
    ctx.save(); rr(tx - tw / 2, -325, tw, 196, [48, 48, 24, 24]); ctx.clip();
    fillRR('#dfe3e4', tx - tw / 2 - 2, -246, tw + 4, 14); fillRR('#dfe3e4', tx - tw / 2 - 2, -206, tw + 4, 14);
    if (turn < 0.6) fillRR('#c3cc17', tx - 2 + d * turn * 20, -325, 4, 196);
    ctx.restore();
    // shirt collar + V of the vest
    ctx.save(); ctx.translate(d * turn * 12, 0); poly(o.shirt, [[-26, -327], [26, -327], [0, -290]]); ctx.restore();
  } else circ(o.skin, tx + d * turn * 6, -327, 22);
  if ((o.apron || 0) > 0.01) {
    const ap = o.apron; ctx.save(); ctx.translate(0, (1 - outBack(ap, 1)) * -40); ctx.globalAlpha = Math.min(1, ap * 3);
    const aw = lerp(tw * 0.8, tw * 0.5, turn), ax = tx + d * turn * (tw * 0.18);
    if (!o.vest) { fillRR('#ffffff', ax - aw / 2, -280, aw, 150, [14, 14, 6, 6]); fillRR('#e3ebe8', ax - aw / 2 + 6, -230, aw - 12, 5, 2); fillRR(C.green2, ax - aw / 2, -296, aw, 14, 6); }
    else { const vw = tw * 0.92; fillRR('#ffffff', tx - vw / 2 + d * turn * 6, -196, vw, 130, [10, 10, 10, 10]); fillRR('#e3ebe8', tx - vw * .3 + d * turn * 6, -130, vw * .6, 36, 6); }
    if (!o.vest) fillRR('#e3ebe8', ax - aw * .28, -186, aw * .56, 34, 6);
    stroke('#ffffff', 5); if (!o.vest) { line(ax - aw / 2 + 12, -292, tx - 20, -330); line(ax + aw / 2 - 12, -292, tx + 20, -330); }
    ctx.restore();
  }
  // neck
  fillRR(o.skin, tx - 16 + d * turn * 6, -362, 32, 44, 10);
  if (turn > 0.45) { /* far arm already drawn */ }
  // pre-compute both hands for hold callbacks
  const gR = armPts(1, aR), gL = armPts(-1, aL); hands.r = [gR.hx, gR.hy]; hands.l = [gL.hx, gL.hy];
  if (o.holdBack) o.holdBack(hands);
  if (farSd !== 1) drawArm(1, aR, false); if (farSd !== -1) drawArm(-1, aL, false);
  if (o.holdFront) o.holdFront(hands);
  // ---- head
  const hy = -378 + (o.nod || 0), hx = (o.headX || 0) + d * turn * 3, R = 50;
  const lookY = o.lookY || 0, lookX = o.lookX || 0;
  const dpsi = d * psi;
  // far ear (behind head)
  const earSd = -d; // near ear
  if (turn < 0.7) circ(o.skin, hx + d * R * Math.cos(psi) * 0.98, hy + 6, 10);
  if (turn <= 0.3) circ(o.skin, hx - d * R * Math.cos(psi) * 0.98, hy + 6, 10);
  circ(o.skin, hx, hy, R);
  if (o.beard) {
    ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = o.hair; ctx.beginPath(); ctx.moveTo(hx - 60, hy + 2); ctx.quadraticCurveTo(hx, hy + 28, hx + 60, hy + 2); ctx.lineTo(hx + 60, hy + 70); ctx.lineTo(hx - 60, hy + 70); ctx.closePath(); ctx.fill();
    if (turn > 0.2) { ctx.beginPath(); ctx.moveTo(hx - d * 6, hy + 4 + 10 - 0); ctx.fillStyle = o.hair; ctx.ellipse(hx + d * 22 * Math.sin(psi) - d * 18, hy + 30, 30, 26, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  // hair + headwear (net | cap | hardhat | none)
  const cx = hx + d * Math.sin(psi) * 7, hw = o.headwear || (o.net ? 'net' : 'none');
  if (o.hairStyle !== 'bald') { ctx.fillStyle = o.hair; ctx.beginPath(); ctx.ellipse(cx, hy - 14, 54, hw === 'none' ? 50 : 46, 0, Math.PI, Math.PI * 2); ctx.fill(); if (hw === 'none' && o.hairStyle === 'long') { fillRR(o.hair, cx - 54, hy - 18, 14, 50, 7); fillRR(o.hair, cx + 40, hy - 18, 14, 50, 7); } }
  if (hw === 'net') {
    ctx.fillStyle = o.net || '#ffffff'; ctx.globalAlpha = o.netSolid ? 1 : 0.9;
    ctx.beginPath(); ctx.ellipse(cx, hy - 14, 58, 52, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    fillRR(o.netSolid ? o.net : '#ffffff', cx - 58, hy - 20, 116, 9, 4.5);
    if (o.netSolid) fillRR('rgba(0,0,0,0.08)', cx - 58, hy - 14, 116, 3, 1.5);
  } else if (hw === 'cap') {
    const cc = o.capCol || C.blue; ctx.fillStyle = cc; ctx.beginPath(); ctx.ellipse(cx, hy - 16, 57, 50, 0, Math.PI, Math.PI * 2); ctx.fill();
    fillRR(cc, cx - 57, hy - 22, 114, 10, 5); fillRR('rgba(0,0,0,0.18)', cx - 57, hy - 15, 114, 3, 1.5);
    fillRR(cc, cx + (d > 0 ? 16 : -16 - 56) + d * turn * 14, hy - 24, 56, 11, 5.5);
  } else if (hw === 'hardhat') {
    const hc = o.capCol || C.hivis; ctx.fillStyle = hc; ctx.beginPath(); ctx.ellipse(cx, hy - 18, 60, 56, 0, Math.PI, Math.PI * 2); ctx.fill();
    fillRR(hc, cx - 68, hy - 24, 136, 14, 7); fillRR('rgba(0,0,0,0.14)', cx - 68, hy - 14, 136, 3, 1.5); fillRR('rgba(255,255,255,0.4)', cx - 7, hy - 72, 14, 50, 6);
  }
  // near ear on the face side
  if (turn > 0.3) circ(o.skin, hx - d * R * Math.cos(psi) * 0.9, hy + 8, 11);
  // face features on a sphere
  const ey = hy + 6 + lookY * 5, blink = mod(t + seed * 0.93, 3.7) < 0.11 ? 0.15 : 1;
  const fx = a => hx + R * Math.sin(dpsi + a) * 0.84 + lookX * 3, fw = a => Math.cos(dpsi + a);
  for (const a of [-0.37, 0.37]) {
    const w = fw(a); if (w < 0.12) continue;
    const ex = fx(a); ell(C.ink, ex, ey, 6 * Math.max(.35, w), 6.2 * blink);
    if (o.glasses) { stroke(C.ink, 4); ctx.beginPath(); ctx.ellipse(ex, ey, 17 * Math.max(.3, w), 17, 0, 0, 7); ctx.stroke(); }
    // brow
    stroke(o.brw || (o.hair === '#d4ad5e' ? '#a8843a' : o.hair), 4.5); const bw = 9 * Math.max(.35, w), br = (o.brow || 0) * 5 * Math.sign(a);
    line(ex - bw, ey - 17 + br - Math.sign(a) * 0, ex + bw, ey - 20 - br);
  }
  if (o.glasses) { stroke(C.ink, 4); const w0 = fw(-0.37), w1 = fw(0.37); if (w0 > .12 && w1 > .12) line(fx(-0.37) + 17 * Math.max(.3, w0), ey, fx(0.37) - 17 * Math.max(.3, w1), ey); else if (turn > 0.8) line(fx(d * 0.37) - d * 16, ey, hx - d * R * 0.82, ey - 2); }
  // nose bump when turned
  if (turn > 0.35) { const nx = hx + R * Math.sin(dpsi) * 0.9 + d * 8 * turn; circ(o.skinD || o.skin, nx, ey + 12, 8.5 * Math.min(1, turn * 1.5)); circ(o.skin, nx - d * 1.5, ey + 11, 7.5 * Math.min(1, turn * 1.5)); }
  // mouth
  const mx = fx(0) , mw = Math.max(.3, fw(0)), talk = o.talk || 0;
  stroke(o.beard ? '#f2dccb' : C.ink, 4.5);
  if (talk > 0.01) { const op = talk * (0.35 + 0.65 * Math.abs(Math.sin(t * 11 + seed))); ell(C.ink, mx, ey + 22, 10 * mw, 3 + 8 * op); }
  else if (o.mouth === 'o') ell(C.ink, mx, ey + 24, 7 * mw, 8);
  else { ctx.beginPath(); ctx.ellipse(mx, ey + 8, 13 * mw, 13, 0, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); }
  if (!o.beard && turn < 0.8) { const cc = o.cheek || 'rgba(224,110,90,0.22)'; for (const a of [-0.62, 0.62]) { const w = fw(a); if (w > .25) circ(cc, fx(a), ey + 16, 8 * w); } }
  ctx.restore();
}

// ---- seeded person generator ----
const SKINS = [['#f4d3b6', '#e6c09f'], ['#f1c9a5', '#e0b48f'], ['#e3b08a', '#d09c75'], ['#d8a47c', '#c4916a'], ['#a8683f', '#945a36'], ['#8c5a3c', '#7a4c31'], ['#6b4430', '#5a3826']];
const HAIRS = ['#1a1412', '#3a2a20', '#5a3a22', '#8a4b2a', '#d4ad5e', '#9aa3a8', '#2b2b30'];
const SHIRTS = ['#2b4c9b', '#1f8a5b', '#c9482c', '#5b3f8c', '#2d7f9a', '#8a5a2c'];
const NETS = ['#ffffff', '#dff0fa', '#ffffff', '#ffffff'];
const dark = c => { const n = parseInt(c.slice(1), 16); const f = v => Math.round(v * 0.82).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };
// look = { seed, role: supervisor|volunteer|worker|office, skin, hair, hairStyle, beard, glasses, headwear: net|cap|hardhat|none, shirt, vest, apron, gloves, capCol, trousers }
export function genPerson(look = {}) {
  const seed = look.seed ?? 1, r = rng(seed * 7919 + 13), pick = a => a[Math.floor(r() * a.length)];
  const role = look.role || 'volunteer';
  const sk = SKINS[Math.floor(r() * SKINS.length)];
  const o = { seed, role, skin: sk[0], skinD: sk[1], hair: pick(HAIRS), hairStyle: pick(['short', 'short', 'short', 'long', 'bald']), beard: r() < 0.2 ? 1 : 0, glasses: r() < 0.25 ? 1 : 0, cheek: undefined };
  if (role === 'supervisor') Object.assign(o, { vest: 1, shirt: C.blue, hair: '#9aa3a8', brw: '#8a949a', hairStyle: 'short', headwear: 'net', net: '#a3adb2', netSolid: 1 });
  else if (role === 'worker') Object.assign(o, { shirt: C.blue, headwear: 'cap', capCol: C.blue, hasApron: 1 });
  else if (role === 'office') Object.assign(o, { shirt: pick(SHIRTS), headwear: 'none', hairStyle: o.hairStyle === 'bald' ? 'short' : o.hairStyle });
  else Object.assign(o, { shirt: C.blue, headwear: 'net', net: pick(NETS), hairStyle: o.hairStyle === 'bald' ? 'short' : o.hairStyle });
  Object.assign(o, look);
  if (look.skin && !look.skinD) o.skinD = dark(look.skin);
  o.shirtD = dark(o.shirt); if (o.hair === '#d4ad5e') o.brw = '#a8843a';
  if (o.beard) o.cheek = 'rgba(0,0,0,0)';
  if (o.headwear === 'net' && !o.net) o.net = '#ffffff';
  return o;
}

// walking helper: phase from travelled distance so feet never slide. stride unit = person scale s
export const walkPhase = (dist, s = 1, A_ = 44) => dist / (4 * A_ * s) * Math.PI * 2;

// ---- animation helpers ----
// 2-bone reach: local target (lx,ly) in the person's own units; returns screen-angle pair for arms
export function reach(sd, lx, ly, turn = 0, d = 1, bend = 1) {
  const tw = lerp(136, 92, turn), sx = sd * lerp(tw / 2 + 2, 4, turn) + d * turn * 2, sy = -295;
  let dx = lx - sx, dy = ly - sy, dist = Math.hypot(dx, dy); const mx = L1 + L2 - 0.5;
  if (dist > mx) { dx *= mx / dist; dy *= mx / dist; dist = mx; }
  if (dist < 20) dist = 20;
  const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), bs = (dx >= 0 ? 1 : -1) * bend;
  const ex = sx + dx * a / dist - dy / dist * h * bs, ey = sy + dy * a / dist + dx / dist * h * bs;
  return [Math.atan2(ex - sx, ey - sy), Math.atan2(sx + dx - ex, sy + dy - ey)];
}
export const lerpArm = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
// world -> local for a person placed at x,y with scale s
export const toLocal = (P, wx, wy) => [(wx - P.x) / P.s, (wy - P.y - (P.dy || 0)) / P.s];
export function reachW(P, sd, wx, wy, bend = 1) { const [lx, ly] = toLocal(P, wx, wy); return reach(sd, lx, ly, P.turn || 0, P.dir || 1, bend); }
// walk profile: trapezoid speed, returns x, phase (from distance), amp (0..1) and dir
export function walker(t, t0, t1, x0, x1, ease = 0.3, s = 1) {
  const T = t1 - t0, D = x1 - x0, sg = Math.sign(D) || 1, ad = Math.abs(D), v = ad / (T - ease), a = v / ease;
  const tau = clamp(t - t0, 0, T); let dist, spd;
  if (tau < ease) { dist = .5 * a * tau * tau; spd = a * tau; } else if (tau < T - ease) { dist = .5 * v * ease + v * (tau - ease); spd = v; } else { const r = T - tau; dist = ad - .5 * a * r * r; spd = a * r; }
  return { x: x0 + sg * dist, ph: walkPhase(dist, s), amp: clamp(spd / v * 1.0), dir: sg, moving: tau > 0 && tau < T };
}
// arm swing for walking (side view): arms opposite to legs
export function swing(ph, amp, d, o = {}) {
  const k = o.k ?? 0.55, bend = o.bend ?? 0.45;
  const f = sd => { const p = ph + (sd > 0 ? Math.PI : 0), a = -Math.cos(p) * k * amp; return [d * a, d * (a + bend * amp)]; };
  return { r: f(1), l: f(-1) };
}

