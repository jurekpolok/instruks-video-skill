// Counts on-screen words of a scene (used by scripts/pace.mjs to size the reading pause on dense screens).
// onScreenTexts(scene) -> string[]; onScreenWords(scene) -> number. Rules mirror library/schema.json "x-onscreen".
const txt = x => (typeof x === 'string' ? x : x && typeof x.text === 'string' ? x.text : null);
export function onScreenTexts(scene) {
  const p = scene.params || {}, out = [], add = s => { if (typeof s === 'string' && s.trim()) out.push(s.trim()); };
  const labels = () => (p.events || []).filter(e => e.do === 'label').forEach(e => add(e.text));
  switch (scene.type) {
    case 'step-person': (p.props || []).forEach(q => add(q.text)); labels(); break;
    case 'lineup': case 'machine': labels(); break;
    case 'checklist': add(p.title); (p.items || []).forEach(i => add(txt(i))); break;
    case 'device-screen': { const s = p.screen || {}; add(s.title); add(s.button); [...(s.items || []), ...(s.rows || [])].forEach(i => add(txt(i))); (s.fields || []).forEach(f => { add(f.label); add(f.value); }); (s.messages || []).forEach(m => add(m.text)); labels(); break; }
    case 'picture-insert': add(p.caption); (p.callouts || []).forEach(c => add(c.text)); break;
    case 'sign-label': add(p.text); add(p.sub); break;
    case 'warning': add(p.title); add(p.text); break;
    case 'steps-overview': add(p.title); (p.steps || []).forEach(i => add(txt(i))); break;
    case 'summary': add(p.title); (p.points || []).forEach(i => add(txt(i))); break;
    case 'title-card': add(p.kicker); add(p.title); add(p.sub); break;
  }
  return out;
}
export const onScreenWords = scene => onScreenTexts(scene).join(' ').split(/\s+/).filter(Boolean).length;
// scene types whose on-screen text is large enough to need a reading pause
export const DENSE_TYPES = ['device-screen', 'picture-insert', 'checklist', 'steps-overview', 'summary', 'sign-label', 'warning'];
