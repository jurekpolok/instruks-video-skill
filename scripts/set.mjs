#!/usr/bin/env node
// set.mjs <project> key=value [key=value ...]   Safely set project.json keys (dot paths, JSON-typed values) and print the result.
// Examples: set.mjs P lang=nb style=sticker pace=normal voice.engine=piper   |   set.mjs P voice.speed=1.1 resolution=[1920,1080]
// Values: numbers, true/false/null and JSON ([..] {..} "..") are parsed, everything else is a string. Never use sed on project.json.
import fs from 'node:fs'; import path from 'node:path';
const [pArg, ...pairs] = process.argv.slice(2);
if (!pArg || !pairs.length) { console.error('usage: set.mjs <project> key=value ...   e.g. set.mjs P lang=nb style=sticker pace=normal voice.engine=piper'); process.exit(2); }
const file = path.join(path.resolve(pArg), 'project.json');
if (!fs.existsSync(file)) { console.error('no project.json in ' + path.resolve(pArg)); process.exit(2); }
const proj = JSON.parse(fs.readFileSync(file, 'utf8'));
const val = (v) => { if (/^(-?\d+(\.\d+)?|true|false|null|\[.*\]|\{.*\}|".*")$/s.test(v)) { try { return JSON.parse(v); } catch { /* string */ } } return v; };
const LANGS = ['nb', 'no', 'nn', 'en', 'en-us', 'en-gb', 'de', 'nl', 'fr', 'es', 'it', 'pt', 'pl', 'sv', 'da', 'fi'], PACES = ['calm', 'normal', 'brisk'];
const styles = fs.readdirSync(new URL('../styles', import.meta.url)).filter((d) => fs.existsSync(new URL('../styles/' + d + '/theme.json', import.meta.url)));
for (const pr of pairs) {
  const i = pr.indexOf('='); if (i < 1) { console.error('bad pair (need key=value): ' + pr); process.exit(2); }
  const k = pr.slice(0, i), v = val(pr.slice(i + 1));
  if (/__proto__|constructor|prototype/.test(k)) { console.error('bad key ' + k); process.exit(2); }
  if (k === 'lang' && !LANGS.includes(String(v))) { console.error(`lang "${v}" unknown; use one of ${LANGS.join(' ')}`); process.exit(2); }
  if (k === 'pace' && !PACES.includes(v)) { console.error(`pace "${v}" unknown; use calm|normal|brisk`); process.exit(2); }
  if (k === 'style' && !styles.includes(v)) { console.error(`style "${v}" unknown; use ${styles.join('|')}`); process.exit(2); }
  const ks = k.split('.'); let t = proj;
  for (let j = 0; j < ks.length - 1; j++) { if (typeof t[ks[j]] !== 'object' || t[ks[j]] === null) t[ks[j]] = {}; t = t[ks[j]]; }
  t[ks.at(-1)] = v;
}
fs.writeFileSync(file, JSON.stringify(proj, null, 2) + '\n');
console.log('SET ' + pairs.map((p) => p.split('=')[0]).join(' ') + ' -> ' + JSON.stringify({ lang: proj.lang, style: proj.style, pace: proj.pace, voice: proj.voice }));
