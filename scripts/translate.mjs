#!/usr/bin/env node
// translate.mjs <project> --to de,nl,en[,..] [--model sonnet|haiku|auto] [--out <dir>] [--glossary file.txt] [--run] [--force]
// Makes a sibling project <project>-<lang> per target language: project.json (lang + default Piper voice set; style/pace/engine kept),
// images/, and a plan.txt where ONLY the texts are translated (spoken sentences, chip, titles, labels, bullets, captions, callouts).
// Audio, timing and renders are NOT copied. One headless `claude -p` call per language (see claude-call.mjs), validated with
// dsl expand + validate.mjs and a structure check (scene types, ids, params, events, counts unchanged); one retry with the error text.
// --run then runs pace -> voice -> check -> render -> finish for each language, one at a time. Images with text are NOT translated.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, readJson, parsePlan, planPath, expandProject } from './dsl.mjs';
import { callClaude, cleanReply } from './claude-call.mjs';

const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(n); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const bool = (n) => { const i = argv.indexOf(n); if (i < 0) return false; argv.splice(i, 1); return true; };
const to = (flag('--to') || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
let model = flag('--model', 'sonnet'); const outArg = flag('--out'); const glossFile = flag('--glossary');
const RUN = bool('--run'), FORCE = bool('--force');
const src = path.resolve(argv[0] || '');
const die = (m, c = 2) => { console.error(m); process.exit(c); };
if (!argv[0] || !to.length) die('usage: translate.mjs <project> --to de,nl,en [--model sonnet|haiku|auto] [--out <dir>] [--glossary file.txt] [--run] [--force]');
if (!['sonnet', 'haiku', 'auto'].includes(model)) die('--model is sonnet|haiku|auto');
if (!fs.existsSync(path.join(src, 'project.json'))) die('not a project folder: ' + src);
if (!fs.existsSync(planPath(src))) die('no plan.txt in the source project (run autoplan/draft, or dsl.mjs dump)');

const VOX = readJson(path.join(ROOT, 'scripts/voices.json'), { langs: {} }).langs;
const ent = (l) => { const v = VOX[l]; return v && v.alias ? VOX[v.alias] : v; };
const known = Object.keys(VOX).join(', ');
for (const l of to) if (!ent(l)) die(`unsupported language "${l}". Piper languages: ${known}. Other languages need an own Piper voice; if you have set ELEVENLABS_API_KEY you can set voice.engine/voice id by hand in a copy of the project.`);
const proj = readJson(path.join(src, 'project.json'), {});
const srcLang = (proj.lang || '').toLowerCase();
if (!srcLang) die('source project.json has no lang');
const plan = fs.readFileSync(planPath(src), 'utf8');
const srcName = proj.name || path.basename(src);
const outDir = path.resolve(outArg || path.dirname(src));
fs.mkdirSync(outDir, { recursive: true });
const venvPy = path.join(ROOT, '.venv/bin/python');
const haveVoice = (l) => fs.existsSync(path.join(ROOT, 'voices', ent(l).voice + '.onnx'));

// glossary: lines "term=translation" (all languages) or "de: term=translation" (only that language); # comments
const gloss = (l) => {
  if (!glossFile) return '';
  let txt; try { txt = fs.readFileSync(path.resolve(glossFile), 'utf8'); } catch { die('cannot read glossary ' + glossFile); }
  return txt.split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('#')).map((x) => { const m = /^([a-z]{2}(?:-[a-z]{2})?):\s*(.+)$/i.exec(x); return m ? (m[1].toLowerCase() === l ? m[2] : '') : x; }).filter((x) => x.includes('=')).join('\n');
};

const SYSTEM = 'You translate the texts inside plan.txt files for narrated how-to videos. Reply with ONLY the complete translated plan.txt: no explanations, no code fences.';
const FORMAL = Object.entries(VOX).filter(([, v]) => !v.alias).map(([k, v]) => `${k} ${v.name}: ${v.address}`).join('; ');
const task = (l, extra) => `Translate this plan.txt from ${ent(srcLang)?.name || srcLang} to ${ent(l).name}. Output the full file.
FORMAT: one scene per line "TYPE [TAG / Title] @place key=val ... | Sentence. | Sentence."; "- " lines are bullets; "|" starts spoken sentences; "#" comments.
HARD LIMITS (translations are often longer: shorten the wording, abbreviate, drop filler words): chip tag <=22 chars, chip title <=30 chars, every bullet <=40 chars, every sentence <=100 chars, title= <=40 chars. Keep TAG in capitals.
TRANSLATE ONLY human text: spoken sentences; chip text in [TAG / Title] (tag <=22 chars, title <=30 chars); title= sub= kicker= text= caption= label= screen.title= screen.button=; bullet texts (checklist/steps/summary/screen rows/picture callouts); text="..." inside prop=; msg=me:"text" and field=Label:Value texts; label:... event texts; chapter header texts.
KEEP EXACTLY (copy character for character): scene types, scene order and count, @place, id= tr= pause=, "(s3)" sentence ids, image=/file names, frame= device= screen= icon= color= severity= state= appliance= style=, cast= and do= lines, bullet markers (#a, *, {icon=...}, @.5,.3 right), inline events like {tap:r2}, digits and numbers, ~ marks.
Keep the number of sentences per scene and bullets per scene. Keep every sentence short and spoken: 8-16 words and HARD MAX 100 characters per sentence (shorten the wording to fit; never split or merge sentences). Add no facts, drop none. UI names (buttons, menus, apps) that are written in quotes or are proper product names stay as in the source unless the glossary says otherwise.
ADDRESS FORM for ${l}: ${ent(l).address}. (All forms: ${FORMAL}.) Natural spoken ${ent(l).name}, numbers and abbreviations spelled as spoken.
${gloss(l) ? 'GLOSSARY (use exactly, term=translation):\n' + gloss(l) + '\n' : ''}${extra}=== plan.txt ===
`;

// ---- structure check: the translation must differ from the source only in texts
const TEXTKEYS = /^(title|sub|kicker|text|caption|label|screen\.title|screen\.button|name|button|heading)$/;
const stripPropText = (v) => v.replace(/(^|,)text=("[^"]*"|[^,\s]*)/g, '$1text=_');
const evs = (s) => (s.match(/\{[a-z]+:[^}]*\}/g) || []).join('');
const bulletMeta = (t) => { const pre = /^(\*?)(#\w+\s)?/.exec(t); const suf = [...(t.match(/\s\{[^}]*\}\s*$/g) || []), ...(t.match(/\s@[\d.]+,[\d.]+\s+(?:left|right)\s*$/g) || [])]; return (pre ? pre[0] : '') + '|' + suf.map((x) => x.trim()).join('|'); };
function sameStructure(a, b) {
  const A = parsePlan(a), B = parsePlan(b), bad = [];
  if (B.errs.length) return [B.errs[0]];
  if (A.scenes.length !== B.scenes.length) return [`scene count ${B.scenes.length}, source ${A.scenes.length}`];
  A.scenes.forEach((x, i) => {
    const y = B.scenes[i], w = `scene ${i + 1} (plan line ${x.line})`;
    for (const k of ['type', 'place', 'id', 'tr', 'pause']) if ((x[k] ?? null) !== (y[k] ?? null)) bad.push(`${w}: ${k} changed (${x[k]} -> ${y[k]})`);
    if (!!x.chip !== !!y.chip) bad.push(`${w}: chip added or removed`);
    y.sents.forEach((q) => { if (q.text.length > 100) bad.push(`${w}: sentence is ${q.text.length} chars (max 100), shorten it: "${q.text}"`); });
    y.bullets.forEach((q) => { if (q.t.length > 40) bad.push(`${w}: bullet is ${q.t.length} chars (max 40), shorten it: "${q.t}"`); });
    if (y.chip && ((y.chip.tag || '').length > 22 || y.chip.title.length > 30)) bad.push(`${w}: chip too long (tag max 22, title max 30): "${y.chip.tag} / ${y.chip.title}"`);
    if (x.sents.length !== y.sents.length) bad.push(`${w}: ${x.sents.length} sentences in source, ${y.sents.length} in translation`);
    else x.sents.forEach((s, j) => { if ((s.id ?? null) !== (y.sents[j].id ?? null)) bad.push(`${w}: sentence id changed`); if (evs(s.text) !== evs(y.sents[j].text)) bad.push(`${w}: inline event {..} changed or lost in sentence ${j + 1}`); });
    if (x.bullets.length !== y.bullets.length) bad.push(`${w}: ${x.bullets.length} bullets in source, ${y.bullets.length} in translation`);
    else x.bullets.forEach((s, j) => { if (bulletMeta(s.t) !== bulletMeta(y.bullets[j].t)) bad.push(`${w}: bullet ${j + 1} marker/position changed`); });
    const kx = x.toks.map((t) => t.k).join(), ky = y.toks.map((t) => t.k).join();
    if (kx !== ky) bad.push(`${w}: key=value tokens changed (${kx} -> ${ky})`);
    else x.toks.forEach((t, j) => {
      const u = y.toks[j].v ?? '', v = t.v ?? '';
      if (TEXTKEYS.test(t.k) || ['msg', 'field'].includes(t.k)) return;
      if (t.k === 'prop') { if (stripPropText(v) !== stripPropText(u)) bad.push(`${w}: prop changed (${v} -> ${u})`); return; }
      if (t.k === 'do') { if (/:label:|^label:|,label:/.test(v) ? v.split(':').length !== u.split(':').length : v !== u) bad.push(`${w}: do= changed (${v} -> ${u})`); return; }
      if (v !== u) bad.push(`${w}: ${t.k}= changed (${v} -> ${u})`);
    });
  });
  return bad.slice(0, 12);
}

// ---- images that may contain text
const images = [...new Set(parsePlan(plan).scenes.flatMap((s) => s.toks.filter((t) => /\.(png|jpe?g|webp|svg|gif)$/i.test(String(t.v || '').replace(/"/g, ''))).map((t) => String(t.v).replace(/"/g, ''))))];

const sh = (cmd, args, cwd) => { const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 }); return { code: r.status ?? 1, out: ((r.stdout || '') + (r.stderr || '')).trim() }; };
const lastLine = (o) => o.split('\n').filter(Boolean).slice(-1)[0] || '';

console.log(`TRANSLATE ${srcName} (${srcLang}) -> ${to.join(', ')} | model ${model} | out ${outDir}`);
if (images.length) console.log(`WARN images are NOT translated (check them for text, replace with translated screenshots in <project>/images/ if needed): ${images.join(', ')}`);
const results = [];
for (const l of to) {
  const t0 = Date.now(), name = `${srcName}-${l}`, P = path.join(outDir, name);
  const m = model === 'auto' ? (/^en(-|$)/.test(l) ? 'haiku' : 'sonnet') : model;
  const fail = (why) => { console.log(`${l}: FAILED ${why}`); results.push({ l, ok: false }); };
  if (l === srcLang || ent(l).voice === ent(srcLang)?.voice && l.split('-')[0] === srcLang.split('-')[0] && l === srcLang) { fail('same as the source language'); continue; }
  if (fs.existsSync(planPath(P)) && !FORCE) { fail(`${name} already exists (use --force to overwrite its plan.txt)`); continue; }
  if (RUN && !haveVoice(l)) { fail(`voice ${ent(l).voice} not installed: run ${ROOT}/scripts/setup.sh --langs ${l.split('-')[0]}`); continue; }
  let tin = 0, tout = 0, calls = 0, last = null, err = '', good = null, ex = null;
  for (let attempt = 0; attempt < 2 && !good; attempt++) {
    const extra = attempt === 0 ? '' : `Your previous answer failed validation with these errors; fix them and output the full plan.txt again:\n${err}\n=== your previous answer ===\n${last}\n=== end of previous answer ===\n`;
    const r = callClaude({ prompt: task(l, extra) + plan, system: SYSTEM, model: m });
    calls++;
    if (r.err) { err = r.err; break; }
    tin += r.tin; tout += r.tout;
    last = cleanReply(r.text).replace(/^lang\s+\S+\n/m, (x) => (/^lang\s/m.test(plan) ? `lang ${l}\n` : ''));
    const bad = sameStructure(plan, last);
    if (bad.length) { err = 'structure differs from the source:\n' + bad.join('\n'); continue; }
    // validate in a scratch project folder so a failed language leaves nothing behind
    if (!fs.existsSync(P)) fs.mkdirSync(P, { recursive: true });
    fs.writeFileSync(path.join(P, 'project.json'), JSON.stringify({ ...proj, name, lang: l, voice: { engine: 'piper', voice: ent(l).voice, speed: proj.voice?.speed ?? 1 }, translation: { from: srcName, lang: srcLang } }, null, 2) + '\n');
    if (fs.existsSync(path.join(src, 'images'))) fs.cpSync(path.join(src, 'images'), path.join(P, 'images'), { recursive: true });
    for (const d of ['audio', 'out', 'review']) fs.mkdirSync(path.join(P, d), { recursive: true });
    ex = expandProject(P, { validate: true, text: last });
    if (ex.ok) { good = last; break; }
    err = [...ex.lines, ex.line].slice(0, 10).join('\n');
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  if (!good) { fail(`${m} in ${tin} / out ${tout} tokens, ${secs}s: ${String(err).split('\n')[0].slice(0, 140)}`); if (!fs.existsSync(planPath(P))) fs.rmSync(P, { recursive: true, force: true }); continue; }
  fs.writeFileSync(planPath(P), good);
  const warns = ex.lines.filter((x) => /^warn/.test(x)).length;
  console.log(`${l}: ${m} in ${tin} / out ${tout} tokens, ${calls} call(s), ${secs}s, valid (${ex.line.replace(/^EXPAND /, '').replace(/, wrote.*?(?=\||$)/, '')})${warns ? `, ${warns} warn` : ''} -> ${P}`);
  results.push({ l, ok: true, P });
}

const okR = results.filter((r) => r.ok);
const node = 'node ' + ROOT + '/scripts/';
if (!RUN) {
  for (const r of okR) {
    console.log(`NEXT ${r.l}: ${node}pace.mjs ${r.P} && ${venvPy} ${ROOT}/scripts/voice.py ${r.P} && ${node}check.mjs ${r.P} && ${node}render.mjs ${r.P} video && ${ROOT}/scripts/finish.sh ${r.P} v1${haveVoice(r.l) ? '' : `   (first: ${ROOT}/scripts/setup.sh --langs ${r.l.split('-')[0]})`}`);
  }
} else {
  const srcDur = readJson(path.join(src, 'timing.json'), {}).duration;
  const srcScenes = Object.fromEntries((readJson(path.join(src, 'timing.json'), {}).scenes || []).map((s) => [s.id, s.end - s.start + s.hold]));
  for (const r of okR) {
    const { l, P } = r, tag = `[${l}]`, T = Date.now();
    const step = (n, res, text) => console.log(`${tag} ${n}: ${text ?? lastLine(res.out)}${res.code ? ' (exit ' + res.code + ')' : ''} (${((Date.now() - T) / 1000).toFixed(0)}s)`);
    let s = sh(process.execPath, [ROOT + '/scripts/pace.mjs', P]); step('pace', s); if (s.code) continue;
    s = sh(venvPy, ['-W', 'ignore', ROOT + '/scripts/voice.py', P]); step('voice', s, (s.out.split('\n').filter((x) => /^(DURATION|VOICE ERROR)/.test(x))[0] || lastLine(s.out)) + (srcDur ? ` | source ${srcDur} s` : '')); if (s.code) continue;
    // scenes whose length changed most vs the source (new language = other timing); check.mjs reports on-screen text that no longer fits
    const tm = readJson(path.join(P, 'timing.json'), {});
    const grow = (tm.scenes || []).map((x) => [x.id, +(x.end - x.start + x.hold).toFixed(1), srcScenes[x.id]]).filter((x) => x[2] && Math.abs(x[1] - x[2]) >= 2).map((x) => `${x[0]} ${x[2].toFixed(1)}->${x[1]}s`);
    const held = (tm.scenes || []).filter((x) => x.hold > 0.5).map((x) => `${x.id}+${x.hold}s`);
    if (grow.length) console.log(`${tag} timing: scenes changed >= 2 s vs source: ${grow.slice(0, 8).join(', ')}${grow.length > 8 ? ' ...' : ''}`);
    if (held.length) console.log(`${tag} timing: extra hold added (short scene or reading time): ${held.slice(0, 8).join(', ')}${held.length > 8 ? ' ...' : ''}`);
    s = sh(process.execPath, [ROOT + '/scripts/check.mjs', P]);
    const probs = s.out.split('\n').filter((x) => /^sc\w+ /.test(x));
    step('check', s, lastLine(s.out)); probs.slice(0, 6).forEach((x) => console.log(`${tag}   ${x.slice(0, 200)}`));
    s = sh(process.execPath, [ROOT + '/scripts/render.mjs', P, 'video']); step('render', s, lastLine(s.out)); if (s.code) continue;
    s = sh(ROOT + '/scripts/finish.sh', [P, 'v1']); step('finish', s); if (!s.code) { const mp4 = path.join(P, 'out', path.basename(P) + '.mp4'); console.log(`${tag} DONE ${mp4}${tm.duration ? ` ${tm.duration} s` : ''}${srcDur ? ` (source ${srcDur} s)` : ''}`); }
  }
}
if (okR.length) console.log('REMIND: have a native speaker check the translated on-screen text and the spoken sentences; screenshots/images are not translated.');
process.exit(okR.length === results.length ? 0 : 1);
