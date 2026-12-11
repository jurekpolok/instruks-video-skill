#!/usr/bin/env node
// node scripts/render.mjs <project> stills 1,5.5,sc3,scenes [style]   -> <project>/out/stills/*.png
// node scripts/render.mjs <project> video [fromSec toSec]            -> out/silent.mp4 (or out/silent.part_<from>.mp4)
// node scripts/render.mjs <project> concat                           -> joins out/silent.part_*.mp4 into out/silent.mp4
import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process';
import { openEngine } from './engine-host.mjs';
const [projectArg, mode = 'stills', a1, a2, a3] = process.argv.slice(2);
if (!projectArg) { console.error('usage: render.mjs <project> stills <t,t,scN,scenes>|video [from to]|concat'); process.exit(1); }
const project = path.resolve(projectArg), outDir = path.join(project, 'out'); fs.mkdirSync(outDir, { recursive: true });
const proj = JSON.parse(fs.readFileSync(path.join(project, 'project.json'), 'utf8')), FPS = proj.fps || 30;
if (mode === 'concat') {
  const parts = fs.readdirSync(outDir).filter(f => /^silent\.part_\d+\.mp4$/.test(f)).sort(); if (!parts.length) { console.error('no parts'); process.exit(1); }
  const list = path.join(outDir, 'parts.txt'); fs.writeFileSync(list, parts.map(f => `file '${f}'`).join('\n'));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', path.join(outDir, 'silent.mp4')], { stdio: 'inherit' }); process.exit(r.status || 0);
}
const eng = await openEngine(project, mode === 'stills' && a2 ? a2 : proj.style);
try {
  if (mode === 'stills') {
    const dir = path.join(outDir, 'stills'); fs.mkdirSync(dir, { recursive: true });
    const times = [];
    for (const tok of (a1 || 'scenes').split(',')) {
      if (tok === 'scenes') eng.info.scenes.forEach(s => times.push([s.id, Math.min(s.t1 - 0.3, s.t0 + Math.max(1.2, (s.t1 - s.t0) * 0.55))]));
      else if (/^sc\w+$/.test(tok)) { const s = eng.info.scenes.find(s => s.id === tok); if (s) times.push([s.id, s.t0 + (s.t1 - s.t0) * 0.55]); else console.error('no scene', tok); }
      else if (/^sc\w+@[\d.]+$/.test(tok)) { const [id, f] = tok.split('@'); const s = eng.info.scenes.find(s => s.id === id); if (s) times.push([`${id}_${f}`, s.t0 + (s.t1 - s.t0) * +f]); }
      else times.push(['t_' + tok, Number(tok)]);
    }
    for (const [name, t] of times) { const f = path.join(dir, `${name}.png`); fs.writeFileSync(f, await eng.shot(t)); console.log('still', t.toFixed(2), f); }
  } else {
    const dur = eng.info.duration, from = a1 !== undefined ? Number(a1) : 0, to = a2 !== undefined ? Math.min(Number(a2), dur) : dur, part = a1 !== undefined;
    const i0 = Math.round(from * FPS), i1 = Math.round(to * FPS);
    const outp = path.join(outDir, part ? `silent.part_${String(Math.round(from)).padStart(4, '0')}.mp4` : 'silent.mp4');
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = i0; i < i1; i++) { const b = await eng.shot(i / FPS); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if ((i - i0) % 150 === 0) console.log(`frame ${i}/${i1}  ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log('wrote', outp, `(${dur.toFixed(1)} s total)`);
  }
} finally { await eng.close(); }
