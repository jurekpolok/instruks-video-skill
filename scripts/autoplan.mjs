#!/usr/bin/env node
// autoplan.mjs <project> [--force] [--verbatim]  : doc.json -> first plan.txt by rules (no AI). Sentences are marked ~ (need a spoken rewrite).
// Rules: step keywords pick the scene type (scripts/autoplan-keywords.json), neighbouring steps of one kind are merged into one scene
// (<= 3 sentences, <= 14 s), chips are whole short phrases, places and casts rotate so neighbours differ.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, words, serializePlan, readJson, planPath, expandProject, fmtVal } from './dsl.mjs';
import { readableSections, isNoRead, cleanHeading, stripMd } from './verbatim-lib.mjs';

const P = path.resolve(process.argv[2] || '');
const force = process.argv.includes('--force');
// --verbatim: the document is a FINISHED reading script. Sentences are the document's words exactly (split only at . ! ? ; and, when > 16 words or > 100 chars,
// at a dash/comma), nothing is invented (no intro/overview/summary/outro), clip headings become chips, headings marked "leses ikke" become the chapter card or a chip tag.
const verbatim = process.argv.includes('--verbatim');
if (!fs.existsSync(path.join(P, 'doc.json'))) { console.error('no doc.json in ' + P + ' (run ingest.mjs first)'); process.exit(2); }
if (fs.existsSync(planPath(P)) && !force) { console.error('plan.txt exists (use --force to overwrite)'); process.exit(1); }
const doc = readJson(path.join(P, 'doc.json')), proj = readJson(path.join(P, 'project.json'), {});
const lang = (proj.lang || doc.lang || '').toLowerCase();
if (!lang) { console.error('project.json has no lang: ask the user, then run: node ' + path.join(ROOT, 'scripts/set.mjs') + ' ' + P + ' lang=nb style=sticker pace=normal voice.engine=piper'); process.exit(2); }
const pace = proj.pace || 'normal';
const L2 = lang.slice(0, 2) === 'no' ? 'nb' : lang.slice(0, 2);
const I18N = {
  nb: { kicker: 'VEILEDNING', summary: 'Oppsummering', pic: 'Slik ser det ut.', warn: 'Viktig', intro: 'INTRO', agenda: 'OVERSIKT', agendaTitle: 'Dette skal du gjøre', agendaSay: 'Dette går vi gjennom i veiledningen.', done: 'Ferdig!', outro: 'Nå er du klar. Lykke til!', outroTag: 'AVSLUTNING' },
  en: { kicker: 'GUIDE', summary: 'Summary', pic: 'This is what it looks like.', warn: 'Important', intro: 'INTRO', agenda: 'OVERVIEW', agendaTitle: 'What you will do', agendaSay: 'This is what we will go through.', done: 'Done!', outro: 'Now you are ready. Good luck!', outroTag: 'THE END' },
  de: { kicker: 'ANLEITUNG', summary: 'Zusammenfassung', pic: 'So sieht es aus.', warn: 'Wichtig', intro: 'EINSTIEG', agenda: 'ÜBERSICHT', agendaTitle: 'Das tust du', agendaSay: 'Das gehen wir in dieser Anleitung durch.', done: 'Fertig!', outro: 'Jetzt bist du bereit. Viel Erfolg!', outroTag: 'ABSCHLUSS' },
  sv: { kicker: 'GUIDE', summary: 'Sammanfattning', pic: 'Så här ser det ut.', warn: 'Viktigt', intro: 'INTRO', agenda: 'ÖVERSIKT', agendaTitle: 'Det här gör du', agendaSay: 'Det här går vi igenom i guiden.', done: 'Klart!', outro: 'Nu är du redo. Lycka till!', outroTag: 'AVSLUT' },
  da: { kicker: 'VEJLEDNING', summary: 'Opsummering', pic: 'Sådan ser det ud.', warn: 'Vigtigt', intro: 'INTRO', agenda: 'OVERSIGT', agendaTitle: 'Det skal du gøre', agendaSay: 'Det gennemgår vi i vejledningen.', done: 'Færdig!', outro: 'Nu er du klar. Held og lykke!', outroTag: 'AFSLUTNING' },
}, T = I18N[L2] || I18N.en;
const SUMMARY_RE = /oppsummer|kort sagt|konklusjon|summary|recap|takeaway|zusammenfass|sammanfatt|opsummer/i;
const PREREQ_RE = /før du (starter|begynner)|forutsetning|du trenger|sjekkliste|checklist|prerequisite|requirement|before you|vorher|voraussetz|innan du|før du/i;
const WARN_RE = /^(obs|merk|viktig|advarsel|nb|pass på|forsiktig|warning|note|important|caution|attention|achtung|wichtig|varning|vigtigt|husk)\b[:!.\s-]*/i;
const DANGER_RE = /fare|farlig|aldri|danger|never|nie\b|alltid ring|brann|fire/i;
const VERBS = {
  point: /^(åpne|klikk|trykk|velg|bekreft|gå|naviger|logg|open|click|press|select|tap|choose|confirm|go|navigate|log|öffne|klicke|drücke|wähle|bestätige|öppna|klicka|tryck|välj|bekräfta|åbn|klik|tryk|vælg|bekræft)/i,
  work: /^(skriv|fyll|legg|oppgi|angi|type|enter|write|fill|input|schreibe|gib|fülle|ange|udfyld|angiv)/i,
  pick: /^(ta|hent|plukk|finn|take|get|grab|pick|find|collect|nimm|hole|hämta|ta|hent)/i,
  hand: /^(gi|send|lever|overrekk|give|hand|pass|deliver|gib|geben|ge|giv)/i,
};
const paceTab = readJson(path.join(ROOT, 'scripts/pace.json'), {});

// ---------------------------------------------------------------- keyword tables
const KW = readJson(path.join(ROOT, 'scripts/autoplan-keywords.json'), {});
const rx = (...lists) => {
  const f = lists.flat().filter(Boolean).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, (m) => (m === '$' ? m : '\\' + m)).replace(/\$$/, '(?!\\p{L})'));
  return f.length ? new RegExp('(?:^|[^\\p{L}])(?:' + f.join('|') + ')', 'iu') : /(?!)/;
};
const kw = (k) => [...(KW[k]?.[L2] || []), ...(L2 === 'en' ? [] : KW[k]?.en || [])];
const R = { strong: rx(kw('ui_strong')), weak: rx(kw('ui_weak')), type: rx(kw('type_verbs')), phone: rx(kw('phone')), tablet: rx(kw('tablet')), machine: rx(kw('machine')), officeDev: rx(kw('office_device')), never: rx(kw('never')), always: rx(kw('always')), group: rx(kw('group')), needs: rx(kw('needs')), printer: rx(KW.printer), coffee: rx(KW.coffee),
  give: rx(kw('give')), giveObj: rx(kw('give_object')), greet: rx(kw('greet')), checkAll: rx(kw('check_all')), listLead: rx(kw('list_lead')) };
// appliance compounds are matched INSIDE a word (oppvaskmaskinen), unlike the word-start tables above
R.machineC = (() => { const f = kw('machine_compound').filter(Boolean).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); return f.length ? new RegExp('(?:' + f.join('|') + ')', 'iu') : /(?!)/; })();
const JOINER = new Set(String(KW.joiner || '').split(/\s+/).filter(Boolean)), COPULA = new Set(String(KW.copula || '').split(/\s+/).filter(Boolean));
const SET = (k) => new Set(String(KW[k] || '').split(/\s+/).filter(Boolean));
const BREAK = SET('break'), INNER = SET('inner'), PREP = SET('prep'), STOP = SET('stop'), POSS = SET('possessive'), PART = SET('particle');
if (L2 === 'sv') PART.add('in');
const pk = (n) => [...(KW.place?.[n]?.[L2] || []), ...(L2 === 'en' ? [] : KW.place?.[n]?.en || [])];
const PLACE_HINT = ['changing-room', 'kitchen', 'warehouse', 'outdoor', 'corridor'].map((n) => [n, rx(pk(n))]);   // keyword table: scripts/autoplan-keywords.json "place" (nb en sv da de)

// ---------------------------------------------------------------- text helpers
const strip = (s) => String(s).replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`~]+/g, '').replace(/^\s*(\d+[.)]|[-*+•])\s+/, '').replace(/\s+/g, ' ').trim();
const lw = (t) => t.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const endDot = (s) => (/[.!?]$/.test(s) ? s : s.replace(/[,;:]+$/, '') + '.');
const cleanEnd = (s) => s.replace(/[\s,;:.!?-]+$/, '');
// drop dangling prepositions / conjunctions / articles from the end (never cut to < 2 words, keep particles like "inn")
const dangle = (s) => { const w = s.split(' '); while (w.length > 2 && STOP.has(lw(w[w.length - 1])) && !PART.has(lw(w[w.length - 1]))) w.pop(); return cleanEnd(w.join(' ')); };
// cut at a word boundary: <= n chars, never ending on a stop word
function trunc(s, n) {
  s = cleanEnd(s.trim()); if (s.length <= n) return s;
  const w = s.split(' '); let o = '';
  for (const x of w) { if ((o + ' ' + x).trim().length > n) break; o = (o + ' ' + x).trim(); }
  return dangle(o || s.slice(0, n));
}
// short noun phrase from a step: first clause, leading "if ..." clause dropped, trailing prepositional phrases dropped until it fits
function phrase(text, n = 28) {
  let t = cleanEnd(strip(text));
  const lead = /^(hvis|om|når|if|when|wenn|falls|om|ifall)\s+[^,]+,\s*(.+)$/i.exec(t); if (lead) t = lead[2];
  let w = t.split(' ');
  for (let i = 1; i < w.length; i++) if (BREAK.has(lw(w[i])) || /[,;:()]$/.test(w[i - 1]) || /^\(/.test(w[i])) { w = w.slice(0, i); break; }
  while (w.length > 2 && POSS.has(lw(w[w.length - 1]))) w.pop();
  let s = cleanEnd(w.join(' '));
  while (s.length > n) {
    const ws = s.split(' '); let cut = -1;
    for (let i = ws.length - 1; i >= 2; i--) if (PREP.has(lw(ws[i]))) { cut = i; break; }
    if (cut < 0) break;
    s = cleanEnd(ws.slice(0, cut).join(' '));
  }
  return cap(trunc(s, n));
}
// section heading -> tag <= 18 chars, upper case, whole words
function tagOf(h, fallback) {
  let w = strip(h || fallback || '').replace(/[.:!?]+$/, '').split(' ').filter(Boolean);
  const len = (x) => x.join(' ').length;
  if (len(w) > 18) w = w.filter((x) => !POSS.has(lw(x)) && !/^(slik|hvordan|how|so|sådan|hur|wie)$/i.test(x));
  while (len(w) > 18 && w.length > 1) { w.shift(); while (w.length > 1 && (PART.has(lw(w[0])) || STOP.has(lw(w[0])))) w.shift(); }
  let s = w.join(' ');
  if (s.length > 18) s = trunc(s, 18);
  return s.toUpperCase();
}
const objectOf = (title, n = 28) => { const w = title.split(' '); if (w.length > 1) w.shift(); while (w.length > 1 && PART.has(lw(w[0]))) w.shift(); return trunc(cap(w.join(' ')), n); };
// chat bubbles for a phone screen: ONLY words the document itself spells out as a short list ("med oppmøte, tid og klær"), from this or a neighbouring sentence; none found = the engine's ghost bubbles
const listOf = (text) => {
  const t = strip(text).replace(/[.!?]+$/, ''), tail = /(?:^|\s)(?:med|with|mit|med|met|con|avec):?\s+(.+)$/i.exec(t)?.[1] || /:\s+(.+)$/.exec(t)?.[1] || t;
  const parts = tail.split(/\s*[,;]\s*|\s+(?:og|and|und|och|en|et|e|y)\s+/i).map((x) => x.replace(/^(?:og|and|und|och)\s+/i, '').trim()).filter((x) => x && x.split(' ').length <= 3 && x.length <= 22);
  return parts.length >= 2 ? parts.slice(0, 3).map(cap) : null;
};
// UI label: quoted text, else a capitalised phrase in the middle of the sentence (after the verb)
function uiLabel(text) {
  const q = /[«"“„‘']([^»"”“'’]{2,28})[»"”’']/.exec(text); if (q) return cap(q[1].trim());
  const t = strip(text).split(' ');
  for (let i = 1; i < t.length; i++) {
    if (/[.!?:]$/.test(t[i - 1])) continue;
    if (!/^\p{Lu}[\p{L}\p{N}-]*/u.test(t[i])) continue;
    const run = [t[i]]; let done = /[,;.!?:]$/.test(t[i]);
    for (let j = i + 1; j < t.length && !done && run.length < 4; j++) {
      const x = lw(t[j]);
      if (!x || (BREAK.has(x) && !/^[&+]$/.test(x))) break;
      if (PREP.has(x) && !INNER.has(x)) break;
      if (/^\p{Ll}/u.test(t[j]) && VERBS.point.test(x) || VERBS.work.test(x) && x.length > 3 && /^(vent|wait|kontroller|check)/i.test(x)) break;
      run.push(t[j]); if (/[,;.!?:]$/.test(t[j])) done = true;
    }
    const s = dangle(run.join(' ').replace(/[\s,;:.!?]+$/, ''));
    if (s.length >= 2 && !/^\p{Lu}{2,3}$/u.test(s)) return trunc(s, 28);
  }
  return '';
}
// proper name in the middle of a sentence ("Event Desk", "Konferansesenter Nord"): every token capitalised, no acronyms, no dashes; verbatim only
function signLabel(text) {
  const t = strip(text).split(' ');
  for (let i = 1; i < t.length; i++) {
    if (/[.!?:]$/.test(t[i - 1]) || !/^\p{Lu}\p{Ll}[\p{L}\p{N}]*[,;.!?]?$/u.test(t[i])) continue;
    const run = [t[i].replace(/[,;.!?]+$/, '')]; let done = /[,;.!?]$/.test(t[i]);
    for (let j = i + 1; j < t.length && !done && run.length < 3; j++) { if (!/^\p{Lu}\p{Ll}[\p{L}\p{N}]*[,;.!?]?$/u.test(t[j])) break; run.push(t[j].replace(/[,;.!?]+$/, '')); done = /[,;.!?]$/.test(t[j]); }
    const s = run.join(' ');
    if (!/-(appen|app)$/i.test(s) && s.length >= 4 && s.length <= 28) return s;
  }
  return '';
}
function splitLong(s) {
  const w = words(s);
  if (w.length <= 16) return [s];
  const joiners = /^(og|and|und|och|samt|men|but|aber|eller|or|så|then|dann|sedan|derefter)$/i;
  let best = -1, bestScore = 1e9;
  for (let i = 3; i <= w.length - 3; i++) {
    const brk = /[,;:]$/.test(w[i - 1]) || joiners.test(w[i]);
    if (!brk) continue;
    if (i > 16 || w.length - i > 16) { const sc = Math.abs(i - w.length / 2) + 50; if (sc < bestScore) { bestScore = sc; best = i; } continue; }
    const sc = Math.abs(i - w.length / 2); if (sc < bestScore) { bestScore = sc; best = i; }
  }
  if (best < 0) best = 16;
  let a = w.slice(0, best).join(' '), b = w.slice(best);
  if (joiners.test(b[0] || '') && b.length > 3) b = b.slice(1);
  return [...splitLong(endDot(a)), ...splitLong(endDot(cap(b.join(' '))))];
}
// ---- verbatim splitting: the words stay exactly as written; only the cut points are chosen
const NUMW = /^(\d[\d.,]*|en|ett|to|tre|fire|fem|seks|sju|syv|åtte|ni|ti|elleve|tolv|tretten|fjorten|femten|seksten|sytten|atten|nitten|tjue|tyve|tretti|førti|femti|seksti|sytti|åtti|nitti|hundre|tusen|tusind|million\w*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|hundert|tausend|fyra|fem|sex|sju|åtta|nio|tio|tusen)$/i;
const vTerm = (x) => (/[.!?,;:]$/.test(x) ? x : x + ',');
function vSplit(sent) {
  const w = sent.split(' ');
  if (w.length <= 16 && sent.length <= 100) return [sent];
  const num = (i) => NUMW.test(lw(w[i - 1] || '')) || NUMW.test(lw(w[i] || ''));
  const mid = w.length / 2; let best = null;
  const take = (i, skip, score) => { const l = i, r = w.length - i - skip; if (l < 2 || r < 2) return; const sc = Math.abs(i - mid) + score + (l > 16 || r > 16 ? 40 : 0); if (!best || sc < best.sc) best = { i, skip, sc }; };
  for (let i = 2; i <= w.length - 2; i++) {
    if (/^[–—-]$/.test(w[i])) take(i, 1, -9);                      // spaced dash: the dash itself is dropped
    else if (/,$/.test(w[i - 1]) && !num(i)) take(i, 0, -3);       // comma
    else if (/;$/.test(w[i - 1])) take(i, 0, -4);
  }
  if (!best) for (let i = 3; i <= w.length - 3; i++) if (/^(og|and|und|och|men|but|aber|eller|or|som|that|som|for|så|then|dann|sedan|derefter|hvis|if|når|when|mens|while)$/i.test(w[i]) && !num(i)) take(i, 0, 2);
  if (!best) for (let i = 3; i <= w.length - 3; i++) if (!num(i)) take(i, 0, 20);   // last resort: a word boundary near the middle, never inside a number
  if (!best) return [sent];
  const a = vTerm(w.slice(0, best.i).join(' ')), b = w.slice(best.i + best.skip).join(' ');
  return [...vSplit(a), ...vSplit(b)];
}
function vSentences(text) {
  const t = stripMd(text); if (!t) return [];
  return t.split(/(?<=[.!?])(?<!\b(?:kl|ca|osv|dvs|mm|nr|bl\.a|f\.eks)\.)\s+(?=[\p{Lu}\p{N}"«(–])|(?<=;)\s+/u).map((x) => x.trim()).filter(Boolean).flatMap(vSplit).map((x) => (/[.!?,;:]$/.test(x) ? x : x + '.')).filter((x) => words(x).length > 0);
}
function sentencesOf(text) {
  if (verbatim) return vSentences(text);
  const t = strip(text); if (!t) return [];
  return t.split(/(?<=[.!?])\s+(?=[\p{Lu}\d"«(])/u).flatMap((x) => splitLong(x.trim())).map(endDot).filter((x) => words(x).length > 0);
}
const estPace = (p) => { const x = paceTab[p] || {}; return { wps: 2.3 / (x.length_scale || 1), gap: x.gap ?? 0.35, min: x.min_scene ?? 3 }; };
const sceneLen = (sents, p = pace) => { const e = estPace(p); return sents.reduce((a, s) => a + words(s).length / e.wps, 0) + Math.max(0, sents.length - 1) * e.gap + 0.4; };

// ---------------------------------------------------------------- classify one step / paragraph
const verbOf = (s) => { const w = (s.split(/\s+/)[0] || '').toLowerCase(); return Object.keys(VERBS).find((k) => VERBS[k].test(w)) || 'talk'; };
function unit(text, img, para) {
  const sents = sentencesOf(text), t = strip(text);
  const title = phrase(t), label = uiLabel(t);
  const u = { text: t, sents, title, label, verb: verbOf(t), img };
  const printOut = /skriv ut|print\b|ausdruck|drucke|skriv ud|skriv ut/i.test(t);
  const uiVerb = VERBS.point.test(t) || VERBS.work.test(t);
  const strong = !para && (R.strong.test(t) || R.phone.test(t) || (!!label && uiVerb)), machine = (R.machine.test(t) || R.machineC.test(t)) && !R.officeDev.test(t);   // only kitchen/household appliance nouns; printer, router, laptop ... are never a machine scene
  const sign = signLabel(t);   // a proper name in the sentence (a place, a desk): a sign in the scene, not a screen
  if (img) u.kind = 'pic';
  else if (R.never.test(t) || R.always.test(t)) u.kind = 'rule';
  else if (printOut && machine && !label) u.kind = 'machine';
  else if (strong) u.kind = 'device';
  else if (machine) u.kind = 'machine';
  else if (sign && verbatim && !R.checkAll.test(t)) { u.kind = 'people'; u.sign = sign; }
  else if (R.group.test(t) && !(R.give.test(t) && R.giveObj.test(t))) u.kind = 'group';
  else { u.kind = 'people'; if (!para && R.weak.test(t)) u.weak = true; }
  if (R.give.test(t) && R.giveObj.test(t)) u.verb = 'hand'; else if (R.greet.test(t)) u.verb = 'greet';
  if (u.kind === 'group' && R.checkAll.test(t)) u.check = true;
  u.hint = PLACE_HINT.find(([, re]) => re.test(t))?.[0] || null;
  if (u.kind === 'device') u.dev = R.phone.test(t) ? 'phone' : R.tablet.test(t) ? 'tablet' : 'laptop';
  u.typing = R.type.test(t) && !printOut;
  return u;
}

// ---------------------------------------------------------------- scenes from the document
const scenes = [];
const sec = doc.sections || [];
const first = sec.findIndex((s) => s.h) >= 0 ? sec[0] : null;
const title = doc.title || (first && first.h) || 'Video';
const intro = !verbatim && first ? first.paras.filter((p) => !WARN_RE.test(strip(p))).flatMap(sentencesOf).slice(0, 2) : [];
const hasIntro = intro.length > 0;
const shortTitle = (() => {
  const t = cleanEnd(strip(title)); if (t.length <= 26) return t;
  const w = t.split(' '); let o = '';
  for (const x of w) { if ((o + ' ' + x).trim().length > 26) break; o = (o + ' ' + x).trim(); }
  return dangle(o);
})();
if (!verbatim) scenes.push({ type: 'title-card', tag: T.intro, title: shortTitle, sub: title.length > 26 ? trunc(title, 50) : '', sents: [endDot(strip(title)), ...intro] });
const agendaAt = scenes.length;
let sumSec = null;
const headings = [], stepTitles = [];
const mkWarn = (tag, txt) => {
  const m = WARN_RE.exec(txt); const body = m ? txt.slice(m[0].length) : txt; const kwd = m ? cap(m[1].toLowerCase()).replace(/^Nb$/, 'NB') : T.warn;
  const bs = sentencesOf(body || txt), ts = bs.length ? bs : sentencesOf(txt);
  return { type: 'warning', tag, title: trunc(kwd, 34), text: trunc(ts.join(' ').replace(/[.]$/, ''), 80), severity: DANGER_RE.test(txt) ? 'danger' : 'caution', sents: sentencesOf(txt.replace(WARN_RE, '$1: ').replace(/^(\w+): /, '') || txt), chipTitle: kwd };
};
const listItems = (p) => {
  const items = strip(p).replace(/[.!?]$/, '').replace(R.needs.test(strip(p)) ? /^(du trenger|you need|you will need|du behöver|du har brug for|du skal bruge|du brauchst|du benötigst|ta med|tag med|bring)\s+/i : /^$/, '').split(/,\s*|\s+(?:og|and|und|och)\s+/i).map((x) => x.trim()).filter(Boolean);
  return items.length >= 3 && items.length <= 8 && items.every((x) => words(x).length <= 6) ? items : null;
};
if (!verbatim) sec.forEach((s, si) => {
  const tag = tagOf(s.h, title);
  if (SUMMARY_RE.test(s.h || '') && si > 0) { sumSec = s; return; }
  const warnParas = s.paras.filter((p) => WARN_RE.test(strip(p)));
  const plain = s.paras.filter((p) => !WARN_RE.test(strip(p)));
  const isIntro = s === first && s.level <= 1;
  const steps = (s.steps || []).map(strip).filter(Boolean);
  const imgs = s.images || [];
  const usedImg = new Set();
  const units = [], sceneStart = scenes.length;
  const flush = () => {
    // a weak UI step ("Velg et rom", "Open the door") joins the screen scene next to it; alone it stays a person scene
    const lift = (u, from) => { if (u.weak && from && from.kind === 'device') { u.kind = 'device'; u.dev = from.dev; u.weak = false; } };
    for (let i = 1; i < units.length; i++) lift(units[i], units[i - 1]);
    // merge neighbouring units of one kind into one scene (<= 3 sentences, <= 14 s)
    let cur = null;
    const push = () => { if (cur) { scenes.push(cur); cur = null; } };
    for (const u of units) {
      if (u.scene) { push(); scenes.push(u.scene); continue; }
      const mergeable = ['device', 'people', 'machine'].includes(u.kind);
      const all = cur ? [...cur.beats.flatMap((b) => b.sents), ...u.sents] : [];
      if (cur && mergeable && cur.kind === u.kind && (u.kind !== 'device' || cur.dev === u.dev) && all.length <= 3 && sceneLen(all) <= 14) { cur.beats.push(u); continue; }
      push();
      cur = { type: { device: 'device-screen', people: 'step-person', machine: 'machine', group: 'lineup', rule: 'sign-label', pic: 'picture-insert' }[u.kind], kind: u.kind, tag, sec: s.h || title, dev: u.dev, beats: [u] };
      if (!mergeable) push();
    }
    push();
  };
  if (!isIntro) {
    for (const p of plain) {
      if ((PREREQ_RE.test(s.h || '') || R.needs.test(strip(p))) && !steps.length) {
        const items = listItems(p);
        if (items) { units.push({ scene: { type: 'checklist', tag, title: trunc(s.h || T.summary, 40), items: items.map((x) => trunc(cap(x), 44)), sents: sentencesOf(p), chipTitle: trunc(s.h || title, 28) } }); continue; }
      }
      units.push(unit(p, undefined, PREREQ_RE.test(s.h || '') || !/^\p{Lu}/u.test(p) || !(VERBS.point.test(strip(p)) || VERBS.work.test(strip(p)))));
    }
  }
  const shortList = steps.length >= 3 && steps.every((x) => words(x).length <= 5 && !/[.!?]$/.test(x)) && !imgs.length;
  if (shortList) {
    for (let i = 0; i < steps.length; i += 6) { const items = steps.slice(i, i + 6); units.push({ scene: { type: 'checklist', tag, title: trunc(s.h || title, 40), items: items.map((x) => trunc(cap(x), 44)), sents: items.map((x) => endDot(cap(x))), chipTitle: trunc(s.h || title, 28) } }); }
  } else {
    steps.forEach((st, i) => {
      if (WARN_RE.test(st)) { units.push({ scene: mkWarn(tag, st) }); return; }
      const im = imgs.find((x) => x.step === i + 1 && !usedImg.has(x.file));
      if (im) usedImg.add(im.file);
      const u = unit(st, im ? im.file : undefined); if (im) u.alt = im.alt;
      units.push(u);
    });
  }
  for (const im of imgs) if (!usedImg.has(im.file)) { usedImg.add(im.file); const u = unit(im.alt || s.h || title, im.file); u.alt = im.alt; u.sents = [im.alt ? endDot(strip(im.alt)) : T.pic]; u.title = phrase(im.alt || s.h || title); units.push(u); }
  for (const w of warnParas) units.push({ scene: mkWarn(tag, strip(w)) });
  flush();
  const content = scenes.slice(sceneStart).some((x) => x.type !== 'checklist');
  if (!isIntro && content && s.h) headings.push(trunc(cap(strip(s.h)), 40));
  for (const sc of scenes.slice(sceneStart)) if (sc.beats) stepTitles.push(sc.beats[0].title);
});

// agenda: a steps-overview after the intro when the doc has 3+ sections of content
if (!verbatim && headings.length >= 3) {
  scenes.splice(agendaAt, 0, { type: 'steps-overview', tag: T.agenda, title: T.agendaTitle, steps: headings.slice(0, 8), sents: [T.agendaSay], chipTitle: T.agendaTitle });
}
// closing summary: 3-5 bullets from the section headings (else from the key steps)
if (!verbatim) {
  let points = [...new Set(headings)];
  if (points.length < 3) points = [...points, ...new Set(stepTitles)].slice(0, 5);
  points = points.slice(0, 5).map((x) => trunc(cap(x), 40));
  let sents;
  if (sumSec) sents = [...(sumSec.steps || []).map(strip), ...sumSec.paras].flatMap(sentencesOf).slice(0, 3);
  if (!sents || !sents.length) sents = points.map((x) => endDot(x));
  if (!points.length) points = [trunc(strip(title), 40)];
  scenes.push({ type: 'summary', tag: T.summary.toUpperCase().slice(0, 18), title: trunc(T.summary, 40), points, sents: sents.length ? sents : [endDot(strip(title))], chipTitle: T.summary });
}
if (!verbatim && hasIntro) scenes.push({ type: 'title-card', tag: T.outroTag, title: T.done, sub: trunc(strip(title), 50), sents: [T.outro], chipTitle: T.done });


// ---------------------------------------------------------------- verbatim: one scene group per clip, text untouched
let chapterHdr = null;
if (verbatim) {
  const RS = readableSections(doc);
  const docTitle = trunc(cleanHeading(doc.title || RS[0]?.h || 'Video'), 40);
  chapterHdr = { num: 1, kicker: T.kicker, title: docTitle };
  let curTag = null;   // no section tag yet: a doc without sections gets a tag from the heading text, never a generic INTRO
  const num = (h) => h.replace(/^\d+[.)]?\s+/, '');
  for (const r of RS) {
    if (r.meta) continue;
    const h = num(cleanHeading(r.h));
    if (r.noRead) {   // chapter card or chip tag, never spoken
      if (!scenes.length && !r.s.paras?.length) chapterHdr = { num: 1, kicker: tagOf(h), title: docTitle };
      curTag = tagOf(h); continue;
    }
    if (!r.text.length) continue;
    const m = /^([^:]{2,30}):\s+(.+)$/.exec(h);
    const tag = m ? tagOf(m[1]) : (curTag || tagOf(h)), ctitle = m ? trunc(cap(m[2]), 28) : trunc(cap(h), 28);
    if (m) curTag = tag;   // only an explicit tag ("TAG: title" or a chip heading) carries over to the next sections; plain headings tag themselves
    const units = [];
    for (const para of r.text) {
      let prevEnd = '';
      for (const sent of sentencesOf(para)) {
        const cont = /[,;]$/.test(prevEnd) || JOINER.has(lw(sent.split(' ')[0] || '')); prevEnd = sent;
        const lm = /^([^:]{3,}):\s*(.+?)[.!?]?$/.exec(sent);
        const splitItems = (x) => x.split(/,\s*|\s+(?:og|and|und|och)\s+/i).map((y) => y.trim()).filter(Boolean);
        let items = lm ? splitItems(lm[2]) : [], lead = lm ? lm[1] : '', ok = lm && items.length >= 3 && items.length <= 6 && items.every((x) => words(x).length <= 3);
        if (!ok) {   // a short list inside a sentence ("Før første skift får du presentasjon og omvisning,"): 2-6 one/two-word items after a list verb
          const ll = R.listLead.exec(sent);
          if (ll) { const verbAt = ll.index + (/^[^\p{L}]/u.test(ll[0]) ? 1 : 0), rest = sent.slice(ll.index + ll[0].length).replace(/[.!?,;]+$/, '').trim(), its = splitItems(rest);
            if (its.length >= 2 && its.length <= 6 && its.every((x) => words(x).length <= 2) && !/[–—]/.test(rest)) { items = its; lead = sent.slice(0, verbAt).trim(); ok = lead.length > 1; } }
        }
        if (ok) {
          // title: the subject before a copula ("Målet ditt er enkelt" -> "Målet ditt"), else the words before the list verb, else the last noun of the lead
          const lw_ = lead.split(' ').filter(Boolean), ci = lw_.findIndex((x, i) => i > 0 && COPULA.has(lw(x)));
          let tl = ci > 0 ? lw_.slice(0, ci).join(' ') : (lm ? lw(lw_[lw_.length - 1]) : lw_.join(' '));
          if (!tl) tl = ctitle;
          units.push({ scene: { type: 'checklist', tag, title: trunc(cap(tl), 40), items: items.map((x) => trunc(cap(x), 44)), sents: [sent], chipTitle: ctitle } });
        } else { const u = unit(sent); u.sents = [sent]; u.cont = cont; units.push(u); }
      }
    }
    // scenes from units: a fragment that continues the previous sentence ("..., og bak hvert måltid står et lag") stays in its scene; a short scene
    // (< 1.6 x the pace minimum) takes the next unit of the same kind and place; neighbours with different places or signs never merge
    let cur = null; const push = () => { if (cur) { cur.chipTitle = ctitle; scenes.push(cur); cur = null; } };
    const E = estPace(pace);
    for (const u of units) {
      if (u.scene) { push(); scenes.push(u.scene); continue; }
      const all = cur ? [...cur.beats.flatMap((b) => b.sents), ...u.sents] : [], mergeable = ['device', 'people', 'machine', 'group'].includes(u.kind);
      const curHint = cur && cur.beats.map((b) => b.hint).find(Boolean), curSign = cur && cur.beats.some((b) => b.sign);
      const sameKind = cur && cur.kind === u.kind && (u.kind !== 'device' || cur.dev === u.dev);
      const hintOk = !curHint || !u.hint || curHint === u.hint;
      const contOk = cur && u.cont && cur.mergeable && !['device', 'pic', 'rule'].includes(u.kind) && all.length <= 4 && sceneLen(all) <= 16;
      const shortOk = sameKind && hintOk && !u.sign && !curSign && sceneLen(cur.beats.flatMap((b) => b.sents)) < E.min * 1.6 && all.length <= 3 && sceneLen(all) <= 14;
      if (cur && mergeable && (contOk || shortOk)) { cur.beats.push(u); continue; }
      push();
      cur = { type: { device: 'device-screen', people: 'step-person', machine: 'machine', group: 'lineup', rule: 'sign-label', pic: 'picture-insert' }[u.kind], kind: u.kind, mergeable, tag, sec: ctitle, dev: u.dev, beats: [u] };
      if (!mergeable) push();
    }
    push();
  }
}

// ---------------------------------------------------------------- variety: break runs of 3+ device screens, rotate places and casts
// variety: never more than 2 scenes of one type in a row (a third device screen / machine / lineup / step-person is swapped for a neighbouring type)
const SWAP = { 'device-screen': ['step-person', 'people'], machine: ['step-person', 'people'], lineup: ['step-person', 'people'], 'step-person': ['lineup', 'group'] };
for (let i = 2; i < scenes.length; i++) {
  const t = scenes[i].type;
  if (SWAP[t] && scenes[i - 1].type === t && scenes[i - 2].type === t && (verbatim || t === 'device-screen')) { [scenes[i].type, scenes[i].kind] = SWAP[t]; }
}
const POOL = [
  { c: ['ola=off@.3>', 'kari=off:long,seed=4@.78<'] },
  { c: ['sup:glasses@.25>', 'vol:beard@.72<'] },
  { c: ['wrk:cap,seed=6@.3>', 'sup2=sup:seed=11@.75<'] },
  { c: ['mia=vol:long,seed=12@.62<'] },
  { c: ['lars=off:beard,seed=7@.28>', 'ida=vol:long,seed=15@.72<'] },
  { c: ['sup:seed=5,glasses@.3>'] },
];
const PLACES = {
  office: { props: ['desk@.55,w=400', 'lap=laptop@.55,on=desk'], main: 'lap' },
  corridor: { props: ['door@.86', 'plant@.12'], main: 'door' },
  kitchen: { props: ['table@.52', 'pl=plates@.52,on=table,n=4', 'bin@.9'], main: 'table' },   // neutral kitchen: no appliance a sentence did not mention
  warehouse: { props: ['pallet@.52', 'crate@.52,on=pallet'], main: 'crate' },
  outdoor: { props: ['bin@.88', 'plant@.14'], main: 'bin' },
  plain: { props: ['whiteboard@.86'], main: 'whiteboard' },
  'changing-room': { props: [], main: 'box' },
};
// verbatim scripts speak to one person ("du"): that leader is the same character in every scene, the helpers rotate
if (verbatim) POOL.forEach((p) => { p.c[0] = p.c[0].replace(/^[^@]*/, 'sup=sup:glasses'); });
const ROT = ['office', 'corridor', 'plain', 'kitchen'];
let rot = 0, castK = 0, prevPlace = null, prevCast = -1;
const placeFor = (text) => {
  const h = PLACE_HINT.find(([, re]) => re.test(text)); if (h) return h[0];
  if (R.officeDev.test(text)) return 'office';   // printer / router / laptop sentences: the office set with desk and laptop
  let p = ROT[rot++ % ROT.length]; if (p === prevPlace) p = ROT[rot++ % ROT.length];
  return p;
};

// ---------------------------------------------------------------- scene -> AST
const q = (s) => fmtVal(String(s));
const sentsOf = (sc) => sc.sents || sc.beats.flatMap((b) => b.sents);
if (chapterHdr) chapterHdr.title = trunc(chapterHdr.title, 26);   // schema: chapter title <= 26 chars (the card is on-screen only, never spoken)
const ast = { lang: null, chapter: verbatim ? chapterHdr : null, scenes: [] };
const ctitle = (sc) => (sc.chipTitle || sc.title || sc.beats?.[0]?.title || sc.tag || '').slice(0, 30);
for (const sc of scenes) {
  const o = { type: sc.type, chip: null, toks: [], bullets: [], sents: [], line: 0 };
  const beats = sc.beats || [];
  o.chip = { tag: sc.tag.toUpperCase().slice(0, 22), title: trunc(sc.type === 'title-card' ? (sc.tag === T.intro ? sc.title : sc.title) : ctitle(sc), 28) };
  const T_ = (k, v) => o.toks.push({ k, v });
  const text = beats.map((b) => b.text).join(' ');
  if (sc.type === 'title-card') { T_('kicker', q(T.kicker)); T_('title', q(sc.title)); if (sc.sub) T_('sub', q(sc.sub)); }
  else if (sc.type === 'checklist') { T_('title', q(sc.title)); sc.items.forEach((x) => o.bullets.push({ t: x })); }
  else if (sc.type === 'summary') { T_('title', q(sc.title)); sc.points.forEach((x) => o.bullets.push({ t: x })); }
  else if (sc.type === 'steps-overview') { T_('title', q(sc.title)); sc.steps.forEach((x) => o.bullets.push({ t: x })); }
  else if (sc.type === 'warning') { o.place = 'plain'; T_('title', q(sc.title)); T_('text', q(sc.text)); T_('icon', 'warning'); T_('severity', sc.severity); }
  else if (sc.type === 'picture-insert') { const b = beats[0]; o.place = 'plain'; T_('image', q(b.img)); T_('frame', /\.jpe?g$/i.test(b.img) ? 'photo' : 'browser'); if (b.alt) T_('caption', q(trunc(b.alt, 40))); }
  else if (sc.type === 'sign-label') {
    const b = beats[0], never = R.never.test(b.text);
    T_('text', q(phrase(b.text, 26))); T_('icon', never ? 'stop' : 'check'); T_('color', never ? 'red' : 'green'); T_('style', 'sign');
  } else if (sc.type === 'device-screen') {
    const app = verbatim && sc.dev === 'phone' && /^(.*?)(?:^|\s)(?:i|på|in|im|på)\s+(\p{Lu}[\p{L}\p{N}-]*)(?=[\s,.;:!?]|$)/u.exec(text) ? uiLabel(text) : '';
    if (app) {   // a chat / app screen: the group named before "i <App>" as title, the app as subtitle, no invented messages (the engine pads with ghost bubbles)
      const m = new RegExp('(\\p{L}[\\p{L}\\p{N}-]*)\\s+(?:i|på|in|im)\\s+' + app.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu').exec(text);
      T_('device', 'phone'); T_('scale', '.95'); T_('screen', 'message');
      { const i = scenes.indexOf(sc), near = [text, ...[scenes[i - 1], scenes[i + 1], scenes[i - 2], scenes[i + 2]].filter(Boolean).map((n) => sentsOf(n).join(' '))]; let L = null; for (const x of near) if ((L = listOf(x))) break; if (L) L.forEach((x, j) => T_('msg', `${j % 2 ? 'me' : 'them'}:${q(x)}`)); } T_('screen.title', q(trunc(cap(m ? m[1] : strip(sc.sec)), 30))); T_('screen.subtitle', q(app));
    } else {
    T_('device', sc.dev || 'laptop'); if (sc.dev === 'phone') T_('scale', '.85'); T_('screen', 'rows'); T_('screen.title', q(trunc(cap(strip(sc.sec)), 30)));
    let k = 1;
    beats.forEach((b, i) => {
      o.bullets.push({ t: `#r${i + 1} ${trunc(b.label || objectOf(b.title), 28)}` });
      const nw = words(b.sents[0] || '').length;
      // sentence-level anchors only: they survive the spoken rewrite (word anchors break when a sentence gets shorter)
      T_('do', `${k}+0.5:${b.typing ? 'highlight' : 'tap'}:r${i + 1}`);
      if (nw > 6 || b.sents.length > 1) T_('do', `${k + b.sents.length - 1}.end-1:highlight:r${i + 1},dur=1.2`);
      k += b.sents.length;
    });
    }
  } else if (sc.type === 'machine') {
    const ctx = text + ' ' + sc.sec + ' ' + title, printer = R.printer.test(ctx), coffee = R.coffee.test(text);
    T_('appliance', printer ? 'printer' : coffee ? 'coffee' : 'machine'); T_('state', 'on'); T_('scale', verbatim ? '1.3' : '.75');
    // "en time før skiftet starter": a wall clock that sweeps one hour and a timer bubble (numbers and clock times need no source match)
    const dm = verbatim && /(?:^|[^\p{L}\d])(\d+|en|ett|one|to|two|tre|three|fire|four|fem|five|seks|six|ti|ten|tjue|tyve|twenty|femten|fifteen|tretti|thirty)\s+(time|timer|minutt|minutter|hour|hours|minute|minutes|stunde|stunden)(?!\p{L})/iu.exec(text);
    if (dm) {
      const NUM = { en: 1, ett: 1, one: 1, to: 2, two: 2, tre: 3, three: 3, fire: 4, four: 4, fem: 5, five: 5, seks: 6, six: 6, ti: 10, ten: 10, tjue: 20, tyve: 20, twenty: 20, femten: 15, fifteen: 15, tretti: 30, thirty: 30 };
      const n = /^\d+$/.test(dm[1]) ? +dm[1] : NUM[dm[1].toLowerCase()], hour = /^(t|h|st)/i.test(dm[2]);
      if (n && hour && n <= 6) { T_('clock', q(`${8 - n}:00>8:00`)); T_('timer', q(`${n} ${L2 === 'nb' || L2 === 'da' || L2 === 'sv' ? 't' : 'h'}`)); }
      else if (n && !hour && n < 60) { T_('clock', q(`7:${String(60 - n).padStart(2, '0')}>8:00`)); T_('timer', q(`${n} min`)); }
    }
    let onLabel = null;   // "... oppvaskmaskinen er på": the machine shows the word "PÅ" on that word
    if (verbatim) sentsOf(sc).forEach((x, si) => { const w = words(x); const j = w.findIndex((y, k) => k > 0 && /^(på|av|on|off|an|aus|ein)$/i.test(lw(y)) && /^(er|is|ist|är)$/i.test(lw(w[k - 1]))); if (j >= 0 && !onLabel) onLabel = { at: `${si + 1}#${j}`, text: lw(w[j]).toUpperCase() }; });
    o.place = PLACE_HINT.find(([, re]) => re.test(ctx))?.[0] || (printer ? 'office' : 'kitchen');   // dishwasher / coffee: kitchen set, printer: office
    T_('do', `1:state:${/skriv ut|print|start|brew|koch|kok|laga/i.test(text) ? 'running' : 'on'}`);
    if (onLabel) T_('do', `${onLabel.at}:label:${onLabel.text}`);
  } else if (sc.type === 'lineup') {
    o.place = placeFor(text); prevPlace = o.place; T_('people', '4'); T_('leader.x', '.08'); T_('total', '4');
    if (beats.some((b) => b.check) && beats.length === 1) {   // the sentence checks people: one tick per person spread over the words, then the count
      const nw = words(beats[0].sents[0]).length; let last = 1;   // word anchors are 0-based
      for (let i = 0; i < 4; i++) { const at = Math.min(nw - 1, Math.max(last + 1, Math.round(nw * (0.25 + 0.17 * i)) - 1)); last = at; T_('do', `1#${at}:tick:p${i + 1}`); }
      T_('do', '1.end:count:4');
    }
  } else { // step-person: own place and cast so neighbours differ
    const kinds = new Set(beats.map((b) => b.verb));
    const place = sc.kind === 'people' || !sc.kind ? placeFor(text || sc.sec) : 'office';
    const needHand = kinds.has('hand');
    let pi = castK++ % POOL.length; if (pi === prevCast) pi = castK++ % POOL.length;
    if (needHand && POOL[pi].c.length < 2) pi = 0;
    prevCast = pi; prevPlace = place; o.place = place;
    const cast = POOL[pi].c, ids = cast.map((c) => c.split(/[=:@<>^]/)[0]);
    cast.forEach((c) => T_('cast', c));
    // a door only when the sentence says so (door/dør/inngang/utgang ...): a tour or a training session never gets a door prop
    const DOOR = /(?<![\p{L}])(?:door|exit|entrance|entry|dør|inngang|utgang|døra|tür|tuer|eingang|ausgang|dörr|ingång|utgång|indgang|udgang)/iu;
    const pl = place === 'corridor' && !DOOR.test(text || sc.sec || '') ? { props: ['plant@.12', 'whiteboard@.86'], main: 'whiteboard' } : PLACES[place];
    pl.props.forEach((p) => T_('prop', p));
    const signs = beats.map((b) => b.sign).filter(Boolean);
    if (signs.length) T_('prop', `sg=sign@.62,text=${q(signs[0])},y=250,size=${signs[0].length > 14 ? 52 : 60}`);
    if (kinds.has('pick') || needHand) T_('prop', 'box@.42');
    T_('do', `1:walk-to:${ids[0]}:.42,dur=1.2`);
    let k = 1;
    beats.forEach((b, j) => {
      const who = ids[j % ids.length];
      if (b.verb === 'point') T_('do', `${k}+0.5:point:${ids[0]}:${pl.main}`);
      else if (b.verb === 'work') T_('do', `${k}+0.5:work:${ids[0]}:${pl.main}`);
      else if (b.verb === 'pick') T_('do', `${k}+0.5:pick-up:${ids[0]}:box`);
      else if (b.verb === 'greet') { T_('do', `${k}+0.3:wave:${ids[0]}`); if (ids.length > 1) T_('do', `${k}+1.2:talk:${ids[1]}`); }
      else if (b.verb === 'hand' && ids.length > 1) T_('do', `${k}+0.5:hand-over:${ids[0]}:${ids[1]}:box`);
      else T_('do', `${k}${j === 0 && k === 1 ? '+0.4' : ''}:talk:${who}`);
      k += b.sents.length;
    });
  }
  o.sents = sentsOf(sc).map((t) => ({ id: null, mark: !verbatim, text: t }));
  if (verbatim) { const e = estPace(pace), need = e.min + 0.5 - (sentsOf(sc).reduce((a, t) => a + words(t).length, 0) / (e.wps * 1.3) + Math.max(0, sentsOf(sc).length - 1) * e.gap + 0.4 - (chapterHdr && !ast.scenes.length ? 2 : 0)); if (need > 0) o.pause = String(Math.ceil(need * 2) / 2); }   // verbatim keeps every word, so a very short sentence gets a silent hold instead of a rewrite
  ast.scenes.push(o);
}
fs.writeFileSync(planPath(P), serializePlan(ast));

// ---------------------------------------------------------------- summary
const nSent = ast.scenes.reduce((a, s) => a + s.sents.length, 0);
const dur = (p) => { const e = estPace(p); const t = ast.scenes.reduce((a, s) => a + Math.max(e.min, sceneLen(s.sents.map((x) => x.text), p)), 0); return `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`; };
let maxRun = 1, run = 1, runType = ast.scenes[0]?.type;
for (let i = 1; i < ast.scenes.length; i++) { if (ast.scenes[i].type === ast.scenes[i - 1].type) { run++; if (run > maxRun) { maxRun = run; runType = ast.scenes[i].type; } } else run = 1; }
const nTypes = new Set(ast.scenes.map((s) => s.type)).size;
{ const pj = path.join(P, 'project.json'); try { const j = JSON.parse(fs.readFileSync(pj, 'utf8')); if (!!j.verbatim !== verbatim) { if (verbatim) j.verbatim = true; else delete j.verbatim; fs.writeFileSync(pj, JSON.stringify(j, null, 2) + '\n'); } } catch { /* no project.json */ } }   // check.mjs runs verbatim-check.mjs for verbatim projects
const r = expandProject(P, { validate: true });
console.log(`AUTOPLAN${verbatim ? ' VERBATIM' : ''} ${ast.scenes.length} scenes, ${nSent} sentences (${verbatim ? 'exact text, no ~: skip draft.mjs, run verbatim-check.mjs' : 'all ~'}), est ${dur('calm')} calm / ${dur('normal')} normal / ${dur('brisk')} brisk | variety ${nTypes} types, max run ${maxRun}${maxRun > 1 ? ' (' + runType + ')' : ''} | ${r.ok ? 'expand+validate ok' : 'expand: ' + r.line}`);
if (!r.ok) r.lines.slice(0, 8).forEach((l) => console.log(l));
