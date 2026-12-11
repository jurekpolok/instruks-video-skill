#!/usr/bin/env node
// node scripts/preview.mjs <project>   -> <project>/out/preview.png: first two scenes in each of the 5 styles, labelled (for the style pick)
import fs from 'node:fs'; import path from 'node:path';
import { openEngine, findChrome } from './engine-host.mjs';
const project = path.resolve(process.argv[2] || '.'), outDir = path.join(project, 'out'); fs.mkdirSync(outDir, { recursive: true });
const STYLES = ['flat-vector', 'sticker', 'blueprint', 'tech-line', 'paper-cutout'];
const tiles = [];
for (const style of STYLES) {
  const eng = await openEngine(project, style);
  try {
    const labelName = JSON.parse(fs.readFileSync(new URL(`../styles/${style}/theme.json`, import.meta.url), 'utf8')).label || style;
    for (const s of eng.info.scenes.slice(0, 2)) { const t = Math.min(s.t1 - 0.3, s.t0 + Math.max(1.5, (s.t1 - s.t0) * 0.6)); tiles.push({ style, labelName, scene: s.id, png: (await eng.shot(t)).toString('base64') }); console.log('shot', style, s.id); }
  } finally { await eng.close(); }
}
const { chromium } = await import('playwright-core');
const b = await chromium.launch({ executablePath: findChrome() }), pg = await b.newPage({ viewport: { width: 1600, height: 800 } });
const rows = STYLES.map((st, i) => { const a = tiles.filter(t => t.style === st); return `<div class="r"><div class="l"><b>${i + 1}</b>${a[0]?.labelName || st}<small>${st}</small></div>${a.map(t => `<img src="data:image/png;base64,${t.png}">`).join('')}</div>`; }).join('');
await pg.setContent(`<style>body{margin:0;background:#0f2a1f;font:700 30px Montserrat,Helvetica,sans-serif;color:#fff}.r{display:flex;align-items:center;gap:14px;padding:10px 14px;border-bottom:2px solid #1f8a5b}.l{width:230px;flex:none}.l b{display:block;font-size:64px;color:#e8f03a}.l small{display:block;font-size:18px;opacity:.6;margin-top:6px}img{width:660px;height:371px;border-radius:10px;display:block}</style>${rows}`);
await pg.screenshot({ path: path.join(outDir, 'preview.png'), fullPage: true }); await b.close();
console.log('wrote', path.join(outDir, 'preview.png'));
