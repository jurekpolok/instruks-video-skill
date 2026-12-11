#!/usr/bin/env node
// sheet.mjs <project> [--cols 3] [--scale 0.25] [--scenes sc2,sc5] [--style name] [--quality 0.6]
// One contact sheet instead of many stills: renders ONE representative frame per scene (after its entrances: the later of the
// scene middle and last event + 0.7 s, never the first frame), downsizes it, labels it "sc3 picture-insert 12.1-18.4s (6.3s)"
// and tiles them into <project>/out/sheet.jpg (JPEG, ~60-150 KB, <= 1400 px wide). Prints the path, size and file KB.
//   --scenes sc2,sc5   closer look at only those scenes: bigger tiles (2 columns, scale 0.45, up to 1800 px wide)
//   --scale/--cols     override tile size (fraction of 1920x1080) and columns; width is capped so the sheet stays cheap to view
//   --png              write out/sheet.png instead (palette-less PNG, larger: 300-600 KB)
// Captions and the scene chip are included (same frame as the video). Works for all styles (--style, else project.json).
import fs from 'node:fs'; import path from 'node:path';
import { openEngine } from './engine-host.mjs';

const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const bool = n => { const i = args.indexOf(n); if (i < 0) return false; args.splice(i, 1); return true; };
const style = flag('--style'), only = flag('--scenes'), quality = +flag('--quality', 0.6), png = bool('--png');
const zoomed = !!only, cols0 = flag('--cols'), scale0 = flag('--scale'), projectArg = args[0];
if (!projectArg) { console.error('usage: sheet.mjs <project> [--cols 3] [--scale 0.25] [--scenes sc2,sc5] [--style name]'); process.exit(2); }
const project = path.resolve(projectArg), proj = JSON.parse(fs.readFileSync(path.join(project, 'project.json'), 'utf8'));
const maxW = zoomed ? 1800 : 1400, GAP = 10, LAB = 26;
const eng = await openEngine(project, style || proj.style);
try {
  await eng.page.waitForFunction('window.layoutInfo', null, { timeout: 15000 }).catch(() => { });
  const li = await eng.page.evaluate('window.layoutInfo || null');
  const ids = only ? only.split(',') : null, hasCh = (eng.info.chapterEnd || 0) > 0;
  let list = eng.info.scenes.map((s, i) => ({ ...s, type: li?.[i]?.type || '', events: li?.[i]?.events || [], first: i === 0 }));
  if (ids) list = list.filter(s => ids.includes(s.id)); if (!list.length) { console.error('no matching scenes'); process.exit(1); }
  const tiles = [];
  for (const s of list) {
    const start = s.first ? Math.max(s.t0, hasCh ? eng.info.chapterEnd + 0.3 : 0) : s.t0, lastEv = Math.max(0, ...s.events.map(e => e.T + Math.min(e.dur || 0, 1.2) * 0.5));
    const t = Math.min(s.t1 - 0.4, Math.max(start + 0.8, (start + s.t1) / 2, lastEv + 0.7));
    tiles.push({ label: `${s.id} ${s.type} ${t.toFixed(1)}s (${s.t0.toFixed(0)}-${s.t1.toFixed(0)}s)`, b64: (await eng.shot(t)).toString('base64') });
  }
  const cols = Math.min(tiles.length, +(cols0 || (zoomed ? 2 : 3)));
  let tw = Math.round(1920 * +(scale0 || (zoomed ? 0.45 : 0.25))); tw = Math.min(tw, Math.floor((maxW - GAP * (cols + 1)) / cols));
  const th = Math.round(tw * 9 / 16), rows = Math.ceil(tiles.length / cols), SW = GAP + cols * (tw + GAP), SH = GAP + rows * (th + LAB + GAP);
  const url = await eng.page.evaluate(async ({ tiles, cols, tw, th, SW, SH, GAP, LAB, png, quality }) => {
    const c = document.createElement('canvas'); c.width = SW; c.height = SH; const x = c.getContext('2d'); x.fillStyle = '#1b2a25'; x.fillRect(0, 0, SW, SH);
    x.imageSmoothingQuality = 'high'; x.font = `700 ${LAB - 8}px sans-serif`; x.textBaseline = 'middle';
    for (let i = 0; i < tiles.length; i++) {
      const bx = GAP + (i % cols) * (tw + GAP), by = GAP + Math.floor(i / cols) * (th + LAB + GAP);
      const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + tiles[i].b64)).blob());
      x.fillStyle = '#e8f03a'; x.fillText(tiles[i].label, bx + 2, by + LAB / 2); x.drawImage(im, bx, by + LAB, tw, th);
    }
    return c.toDataURL(png ? 'image/png' : 'image/jpeg', quality);
  }, { tiles, cols, tw, th, SW, SH, GAP, LAB, png, quality });
  const outDir = path.join(project, 'out'); fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, png ? 'sheet.png' : 'sheet.jpg'); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${file}  ${SW}x${SH}  ${(fs.statSync(file).size / 1024).toFixed(0)} KB  (${tiles.length} scenes, ${cols} cols)`);
} finally { await eng.close(); }
