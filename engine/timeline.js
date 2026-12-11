// Pure JS (browser + node). Builds scene windows from timing.json and resolves event anchors.
export const PACE_FALLBACK = { calm: { minScene: 4 }, normal: { minScene: 3 }, brisk: { minScene: 2.5 } };
const LEAD = 0.27;   // a scene starts this long before its first sentence
export function buildTimeline(scenes, timing, chapter) {
  const sent = Object.fromEntries(timing.sentences.map(s => [s.id, s]));
  const holds = Object.fromEntries((timing.scenes || []).map(s => [s.id, s.hold || 0]));
  const out = [];
  scenes.forEach((sc, i) => {
    const ss = (sc.sentences || []).map(id => sent[id]).filter(Boolean);
    const first = ss.length ? ss[0].start : (out.length ? out[out.length - 1].t1 : 0), last = ss.length ? ss[ss.length - 1].end : first;
    const hold = sc.pauseAfter ?? holds[sc.id] ?? 0;
    out.push({ id: sc.id, i, scene: sc, first, last, hold, sent: Object.fromEntries(ss.map(s => [s.id, s])), t0: 0, t1: 0 });
  });
  const chapterEnd = chapter ? Math.min(2.4, Math.max(1.4, (out[0]?.first ?? 3) - 0.4)) : 0;
  out.forEach((s, i) => {
    s.t0 = i === 0 ? 0 : out[i - 1].t1;
    const nxt = out[i + 1];
    s.t1 = nxt ? Math.max(s.last + s.hold + 0.08, nxt.first - LEAD) : Math.max(timing.duration, s.last + s.hold + 0.4);
    s.chipStart = i === 0 ? Math.max(0, s.first - LEAD, chapter ? chapterEnd + 0.3 : 0) : s.t0;
    s.len = s.t1 - (i === 0 ? Math.max(chapterEnd, 0) : s.t0);
  });
  return { scenes: out, chapterEnd, duration: Math.max(timing.duration, out.length ? out[out.length - 1].t1 : 0) };
}
// at: "s3" | "s3.end" | "s3#2" (word index) | "s3#2.end" | "scene" | "scene.end"
export function resolveAt(at, dt, sc) {
  let T;
  if (typeof at === 'number') T = sc.t0 + at;
  else if (!at || at === 'scene') T = sc.chipStart ?? sc.t0;
  else if (at === 'scene.end') T = sc.t1;
  else {
    const m = /^(s\w+?)(?:#(\d+))?(\.end)?$/.exec(at); const s = m && sc.sent[m[1]];
    if (!s) return null;
    if (m[2] !== undefined) { const w = (s.words || [])[+m[2]]; T = w ? (m[3] ? w.end : w.start) : (m[3] ? s.end : s.start); }
    else T = m[3] ? s.end : s.start;
  }
  return T + (dt || 0);
}
export function resolveEvents(events, sc) {
  const r = [];
  (events || []).forEach((e, i) => { const T = resolveAt(e.at, e.dt, sc); r.push({ ...e, T: T ?? sc.t0, _i: i, bad: T === null }); });
  return r.sort((a, b) => a.T - b.T || a._i - b._i);
}
// caption chunks from sentences: [{start,end,text}]
export function captionChunks(script, timing, maxChars = 46) {
  const text = Object.fromEntries((script.sentences || []).map(s => [s.id, s.text]));
  const out = [];
  for (const s of timing.sentences) {
    const tx = (text[s.id] || (s.words || []).map(w => w.w).join(' ')).trim(); if (!tx) continue;
    const toks = tx.split(/\s+/), n = Math.max(1, Math.ceil(tx.length / maxChars));
    const words = s.words && s.words.length === toks.length ? s.words : toks.map((w, i) => { const a = toks.slice(0, i).join(' ').length / tx.length, b = (toks.slice(0, i + 1).join(' ').length) / tx.length; return { start: s.start + a * (s.end - s.start), end: s.start + b * (s.end - s.start) }; });
    // split into n chunks as evenly as possible by characters
    const cuts = [0]; let acc = 0, k = 1; toks.forEach((w, i) => { acc += w.length + 1; if (k < n && acc >= tx.length * k / n && i < toks.length - 1) { cuts.push(i + 1); k++; } }); cuts.push(toks.length);
    for (let c = 0; c < cuts.length - 1; c++) {
      const a = cuts[c], b = cuts[c + 1]; if (b <= a) continue;
      out.push({ start: words[a].start ?? words[a].s, end: c === cuts.length - 2 ? s.end : (words[b].start ?? words[b].s), text: toks.slice(a, b).join(' ') });
    }
  }
  return out;
}
