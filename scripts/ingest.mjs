#!/usr/bin/env node
// ingest.mjs <file.md|.docx|.txt|.zip|craft-export-folder> --project <dir>
// Writes <dir>/doc.json (+ copies images to <dir>/images/). No AI. Prints one summary line plus warnings.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const pi = args.indexOf('--project');
if (pi < 0 || !args[0] || args[0].startsWith('--')) { console.error('usage: ingest.mjs <file|folder|zip> --project <dir>'); process.exit(2); }
const project = path.resolve(args[pi + 1]);
let input = path.resolve(args[0]);
const warnings = [];
const IMG = /\.(png|jpe?g|gif|webp|svg|heic)$/i;
fs.mkdirSync(path.join(project, 'images'), { recursive: true });

// ---- resolve input to a markdown/txt file (or docx) + base dir for relative images
if (!fs.existsSync(input)) { console.error('not found: ' + input); process.exit(1); }
if (/\.zip$/i.test(input)) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ingest-'));
  execFileSync('unzip', ['-q', '-o', input, '-d', tmp]);
  input = tmp;
}
function findDoc(dir) {
  const out = [];
  (function walk(d, depth) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === '__MACOSX') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory() && depth < 3) walk(p, depth + 1);
      else if (/\.(md|markdown|docx|txt)$/i.test(e.name)) out.push(p);
    }
  })(dir, 0);
  out.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size);
  if (out.length > 1) warnings.push(`${out.length} documents in folder, using ${path.basename(out[0])}`);
  return out[0];
}
if (fs.statSync(input).isDirectory()) { const f = findDoc(input); if (!f) { console.error('no .md/.docx/.txt in folder'); process.exit(1); } input = f; }
const baseDir = path.dirname(input);

// ---- images: stable names img-NN-<slug>.<ext>, deduplicated by source
const imgMap = new Map();
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'img';
function takeImage(src, alt) {
  src = src.trim().replace(/^<|>$/g, '');
  if (/^https?:|^data:/i.test(src)) { warnings.push(`remote image not copied: ${src.slice(0, 60)}`); return null; }
  let p = src; try { p = decodeURIComponent(src); } catch {}
  p = p.split('?')[0];
  const abs = path.isAbsolute(p) ? p : path.join(baseDir, p);
  if (imgMap.has(abs)) return imgMap.get(abs);
  if (!fs.existsSync(abs) || !IMG.test(abs)) { warnings.push(`missing image: ${src.slice(0, 60)}`); return null; }
  const ext = path.extname(abs).toLowerCase();
  const name = `img-${String(imgMap.size + 1).padStart(2, '0')}-${slug(alt || path.basename(abs, ext))}${ext}`;
  fs.copyFileSync(abs, path.join(project, 'images', name));
  imgMap.set(abs, name);
  return name;
}

// ---- read source into markdown text
let md;
if (/\.docx$/i.test(input)) {
  let mammoth;
  try { mammoth = (await import('mammoth')).default; } catch { console.error('mammoth missing: run scripts/setup.sh'); process.exit(1); }
  const tmpImg = fs.mkdtempSync(path.join(os.tmpdir(), 'docx-'));
  let n = 0;
  const r = await mammoth.convertToMarkdown({ path: input }, {
    convertImage: mammoth.images.imgElement(async (img) => {
      const ext = (img.contentType.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\+.*/, '');
      const f = path.join(tmpImg, `docx${++n}.${ext}`);
      fs.writeFileSync(f, await img.readAsBuffer());
      return { src: f, alt: '' };
    }),
  });
  md = r.value.replace(/\\([.\-()!#*_])/g, '$1').replace(/__([^_]+)__/g, '$1');
} else md = fs.readFileSync(input, 'utf8');
md = md.replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').replace(/^---\n[\s\S]*?\n---\n/, '');

// ---- parse
const clean = (s) => s
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<img[^>]*>/gi, '')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/(\*\*|__|~~)(.+?)\1/g, '$2').replace(/(^|[^\w*])[*_]([^*_]+)[*_](?!\w)/g, '$1$2').replace(/`([^`]*)`/g, '$1')
  .replace(/\s+/g, ' ').trim();
const imgsIn = (line) => {
  const out = [];
  for (const m of line.matchAll(/!\[([^\]]*)\]\(((?:[^()\s]|\([^)]*\))+)(?:\s+"[^"]*")?\)/g)) out.push([m[1], m[2]]);
  for (const m of line.matchAll(/<img[^>]*src=["']([^"']+)["'][^>]*>/gi)) out.push([(/alt=["']([^"']*)["']/i.exec(m[0]) || [])[1] || '', m[1]]);
  return out;
};

let title = '';
const sections = [];
let cur = null, lastStep = null, inCode = false, lastKind = null;
const open = (h, level) => { cur = { h, level, steps: [], paras: [], images: [] }; sections.push(cur); lastStep = null; lastKind = null; };
const addImages = (line) => {
  for (const [alt, src] of imgsIn(line)) {
    if (!cur) open('', 0);
    const f = takeImage(src, alt);
    if (f) { const im = { file: f, alt: alt || '' }; if (lastStep != null) im.step = lastStep + 1; cur.images.push(im); }
  }
};
for (const raw of md.split('\n')) {
  if (/^\s*(```|~~~)/.test(raw)) { inCode = !inCode; continue; }
  const line = raw.replace(/\s+$/, '');
  if (!line.trim()) { lastKind = lastKind === 'para' ? null : lastKind; continue; }
  if (inCode) { if (!cur) open('', 0); cur.paras.push(line.trim()); continue; }
  let m;
  if ((m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line))) {
    const level = m[1].length, h = clean(m[2]);
    if (level === 1 && !title) { title = h; if (!cur) { open(h, 1); continue; } }
    open(h, level); addImages(line); continue;
  }
  if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) continue;
  if (!cur) open('', 0);
  if ((m = /^(\s*)(\d+)[.)]\s+(.*)$/.exec(line)) || (m = /^(\s*)[-*+•]\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line))) {
    const text = clean(m[m.length - 1]);
    const indent = m[1].length;
    if (indent >= 2 && cur.steps.length && lastKind === 'step') { cur.steps[cur.steps.length - 1] += (text ? ' ' + text : ''); }
    else if (text) { cur.steps.push(text); lastStep = cur.steps.length - 1; lastKind = 'step'; }
    addImages(line); continue;
  }
  if (/^\s*\|/.test(line)) { if (/^\s*\|[\s:|-]+\|?\s*$/.test(line)) continue; const t = clean(line.replace(/\|/g, ' · ')).replace(/^· |· $/g, ''); if (t) cur.paras.push(t); lastKind = 'para'; continue; }
  if (/^\s{2,}\S/.test(line) && lastKind === 'step') { const t = clean(line); if (t) cur.steps[cur.steps.length - 1] += ' ' + t; addImages(line); continue; }
  const imgOnly = imgsIn(line).length && !clean(line);
  addImages(line);
  const t = clean(line.replace(/^>\s*/, ''));
  if (t) { cur.paras.push(t); lastKind = 'para'; lastStep = null; }
  else if (imgOnly) { /* image only: stays attached to the last step */ }
}
// drop empty sections (headings with nothing and no children are kept only if they have content)
const kept = sections.filter((s) => s.h || s.steps.length || s.paras.length || s.images.length);
if (!title) title = (kept.find((s) => s.h) || {}).h || path.basename(input).replace(/\.[^.]+$/, '');
const words = (s) => (s.match(/[\p{L}\p{N}'’-]+/gu) || []).length;
let totalWords = 0, nSteps = 0;
for (const s of kept) {
  s.words = words([s.h, ...s.steps, ...s.paras].join(' '));
  totalWords += s.words; nSteps += s.steps.length;
  if (s.words > 250 || s.steps.length > 12) warnings.push(`long section "${s.h.slice(0, 30)}" (${s.words} words, ${s.steps.length} steps): consider splitting into scenes`);
}
const images = kept.flatMap((s) => s.images.map((i) => i.file));
const doc = { title, source: path.basename(input), sections: kept, images: [...new Set(images)], words: totalWords };
if (!kept.length || totalWords < 5) warnings.push('document looks empty');
fs.writeFileSync(path.join(project, 'doc.json'), JSON.stringify(doc, null, 1));
console.log(`INGEST "${title.slice(0, 50)}": ${kept.length} sections, ${nSteps} steps, ${doc.images.length} images, ${totalWords} words -> ${path.join(project, 'doc.json')}`);
for (const w of warnings) console.log('WARN ' + w);
