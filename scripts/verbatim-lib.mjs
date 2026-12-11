// Shared by autoplan.mjs --verbatim and verbatim-check.mjs: which parts of doc.json are READ ALOUD, and how to compare texts.
// Rules: the first level-1 heading's paragraphs are meta (a note about the document) when the doc has more sections with text; a heading marked
// "(leses ikke)" / "(kapittelkort ...)" / "(not read)" ... is a chapter card or chip, never spoken; everything else is read as written.
export const NOREAD = /\(([^)]*\b(leses ikke|lese ikke|ikke lest|ikke opplest|not read|don'?t read|not spoken|silent|kapittelkort|chapter card|läses inte|læses ikke|nicht gelesen|wird nicht gelesen)[^)]*)\)\s*$/i;
export const stripMd = (s) => String(s).replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`~]+/g, '').replace(/^\s*(\d+[.)]|[-*+•])\s+(?=\p{L})/u, '').replace(/\s+/g, ' ').trim();
export const isNoRead = (h) => NOREAD.test(String(h || ''));
export const cleanHeading = (h) => stripMd(String(h || '').replace(NOREAD, '')).trim();
// [{ h, read: bool, text: [paragraph strings in reading order] }]
export function readableSections(doc) {
  const sec = doc.sections || [], withText = sec.filter((s) => (s.paras || []).length || (s.steps || []).length);
  return sec.map((s, i) => {
    const noRead = isNoRead(s.h), meta = i === 0 && s.level <= 1 && withText.length > 1 && sec.length > 1;
    const text = noRead || meta ? [] : [...(s.paras || []), ...(s.steps || [])].map(stripMd).filter(Boolean);
    return { h: s.h || '', level: s.level, noRead, meta, text, s };
  });
}
export const normWords = (t) => String(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
