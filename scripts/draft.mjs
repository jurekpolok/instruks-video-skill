#!/usr/bin/env node
// draft.mjs <project> [--model haiku|sonnet|auto]
// Sends library/DSL.md + the autoplan plan.txt to `claude -p` (headless, no tools, small prompt) and asks for an improved plan.txt:
// ~ sentences rewritten as spoken text. Validates with dsl expand (+ validate), retries once, else keeps the autoplan plan.
// Sends only the prompt below (DSL spec, plan.txt text, language and pace). Nothing else, no secrets; the CLI uses your own login.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, readJson, planPath, expandProject } from './dsl.mjs';

const argv = process.argv.slice(2);
const P = path.resolve(argv.find((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--model') || '');
const mi = argv.indexOf('--model');
let model = mi >= 0 ? argv[mi + 1] : 'auto';
if (!['haiku', 'sonnet', 'auto'].includes(model)) { console.error('--model is haiku|sonnet|auto'); process.exit(2); }
if (!fs.existsSync(path.join(P, 'project.json'))) { console.error('not a project folder: ' + P); process.exit(2); }
const BIN = process.env.CLAUDE_BIN || 'claude';
const FALLBACK = 'DRAFT FALLBACK: edit plan.txt yourself';
const fallback = (why, restore) => {
  if (restore !== undefined) { fs.writeFileSync(planPath(P), restore); expandProject(P, { validate: false }); }
  console.log(`DRAFT: ${why}`); console.log(FALLBACK); process.exit(0);
};

const proj = readJson(path.join(P, 'project.json'), {});
const lang = (proj.lang || '').toLowerCase(), pace = proj.pace || 'normal';
if (!lang) { console.error('project.json has no lang: ask the user first'); process.exit(2); }
if (!fs.existsSync(planPath(P))) { console.error('no plan.txt: run autoplan.mjs first'); process.exit(2); }
const original = fs.readFileSync(planPath(P), 'utf8');
if (!original.includes('~')) { console.log('DRAFT: nothing to do (plan.txt has no ~ sentences)'); process.exit(0); }
if (model === 'auto') model = /^en(-|$)/.test(lang) ? 'haiku' : 'sonnet';

const dsl = fs.readFileSync(path.join(ROOT, 'library/DSL.md'), 'utf8');
const LANGNAME = { nb: 'Norwegian bokmål', no: 'Norwegian bokmål', nn: 'Norwegian nynorsk', en: 'English', 'en-gb': 'British English', de: 'German', sv: 'Swedish', da: 'Danish' };
const SYSTEM = 'You edit plan.txt files for narrated how-to videos. Reply with ONLY the complete improved plan.txt: no explanations, no code fences.';
const task = (extra) => `LANGUAGE: ${LANGNAME[lang] || lang} (all spoken sentences and on-screen texts in this language). PACE: ${pace}, about 2.3 words per second, scenes 3-14 s.

=== DSL SPEC ===
${dsl}
=== TASK ===
Improve the plan.txt below and output the full file.
- Rewrite every sentence marked ~ as short natural spoken text (8-16 words, imperative, "you" form, numbers and abbreviations spelled as spoken), then remove the ~. Use only facts from the plan; never add facts, names or steps that are not in it.
- Keep scene order, ids, image= references, callouts and header lines.
- Check every chip: tag <=18 and title <=28 chars, each a complete short phrase (verb + object), never cut mid-phrase or ending on a preposition, conjunction or article.
- Change a scene type only when clearly better (screen/app/menu steps -> device-screen or picture-insert, a list -> checklist, a caution -> warning); otherwise keep the type.
- Vary @place and cast between neighbouring step-person scenes; never leave three scenes in a row that look the same.
- Keep it compact: do not repeat cast/prop lines on step-person scenes that can inherit them.
${extra}
=== plan.txt ===
`;

function callClaude(prompt) {
  const args = ['-p', '--model', model, '--output-format', 'json', '--tools', '', '--system-prompt', SYSTEM, '--no-session-persistence', '--disable-slash-commands', '--strict-mcp-config', '--setting-sources', '', '--effort', 'low'];
  const r = spawnSync(BIN, args, { input: prompt, encoding: 'utf8', cwd: os.tmpdir(), env: { ...process.env, MAX_THINKING_TOKENS: '0' }, timeout: 300000, maxBuffer: 32 << 20 });
  if (r.error) return { err: r.error.code === 'ENOENT' ? 'claude CLI not found on PATH' : String(r.error.message).slice(0, 120) };
  let j; try { j = JSON.parse(r.stdout); } catch { return { err: `no JSON from claude (exit ${r.status}): ${String(r.stderr || r.stdout).replace(/\s+/g, ' ').slice(0, 120)}` }; }
  if (j.is_error || typeof j.result !== 'string') return { err: 'claude error: ' + String(j.result || j.subtype || '').slice(0, 120) };
  const u = j.usage || {};
  return { text: j.result, tin: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), tout: u.output_tokens || 0 };
}
const clean = (t) => { t = t.trim(); const m = /^```[a-z]*\n([\s\S]*?)\n```$/.exec(t); if (m) t = m[1]; return t.replace(/^```[a-z]*\n?|```$/g, '').trim() + '\n'; };

let tin = 0, tout = 0, calls = 0, last = null, errText = '';
for (let attempt = 0; attempt < 2; attempt++) {
  const extra = attempt === 0 ? '' : `\nYour previous answer failed validation with these errors; fix them and output the full plan.txt again:\n${errText}\n=== your previous answer ===\n${last}\n=== end of previous answer ===\n`;
  const prompt = task(extra) + original;
  const res = callClaude(prompt);
  calls++;
  if (res.err) fallback(res.err, original);
  tin += res.tin; tout += res.tout;
  last = clean(res.text);
  if (/^\s*(\{|\[)/.test(last) && !/^\s*\[/.test(last)) { errText = 'the answer must be plan.txt text, not JSON'; continue; }
  const r = expandProject(P, { validate: true, text: last });
  if (r.ok) {
    fs.writeFileSync(path.join(P, 'plan.autoplan.txt'), original);
    fs.writeFileSync(planPath(P), last);
    const nS = r.result.script.sentences.length, nOld = (original.match(/^\s*\|/gm) || []).length;
    console.log(`DRAFT ${model}: in ${tin} / out ${tout} tokens, ${calls} call(s) | ${r.line.replace(/^EXPAND /, '')}`);
    r.lines.filter((l) => /~/.test(l)).forEach((l) => console.log('WARN ' + l));
    if (nS < nOld * 0.5) console.log('WARN draft has far fewer sentences than the autoplan: compare with plan.autoplan.txt');
    process.exit(0);
  }
  errText = [...r.lines, r.line].slice(0, 10).join('\n');
  fs.writeFileSync(path.join(P, 'plan.draft-failed.txt'), last);
}
// both attempts failed: restore the autoplan plan so the project stays consistent
console.log(`DRAFT ${model}: in ${tin} / out ${tout} tokens, ${calls} call(s), both answers failed validation (${errText.split('\n')[0].slice(0, 100)})`);
fallback('keeping the autoplan plan.txt', original);
