#!/usr/bin/env node
// review.mjs <project> [--version vN] [--port N] [--no-open]
// Zero-dependency local server for the editing-table review page. Notes live in <project>/review/notes.json.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const P = path.resolve(argv.find((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--version' && argv[argv.indexOf(a) - 1] !== '--port') || '');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!fs.existsSync(path.join(P, 'project.json'))) { console.error('usage: review.mjs <project> [--version vN]'); process.exit(2); }
const reqVersion = opt('--version');
const proj = JSON.parse(fs.readFileSync(path.join(P, 'project.json'), 'utf8'));
const name = proj.name || path.basename(P);
const notesFile = path.join(P, 'review', 'notes.json');
fs.mkdirSync(path.dirname(notesFile), { recursive: true });

const versions = () => {
  const d = path.join(P, 'out', 'versions');
  try { return fs.readdirSync(d).filter((x) => /^v\d+$/.test(x)).sort((a, b) => +a.slice(1) - +b.slice(1)); } catch { return []; }
};
function film() {
  const vs = versions();
  const ver = reqVersion || vs[vs.length - 1] || 'v1';
  let file = reqVersion ? path.join(P, 'out', 'versions', reqVersion, name + '.mp4') : path.join(P, 'out', name + '.mp4');
  if (!fs.existsSync(file) && !reqVersion) file = path.join(P, 'out', 'versions', ver, name + '.mp4');
  let m = 0; try { m = fs.statSync(file).mtimeMs; } catch {}
  return { file, title: proj.title || name, ver, fps: proj.fps || 30, src: '/film.mp4?m=' + Math.round(m) };
}
const readNotes = () => { try { const a = JSON.parse(fs.readFileSync(notesFile, 'utf8')); return Array.isArray(a) ? a : []; } catch { return []; } };
const writeNotes = (a) => { fs.writeFileSync(notesFile + '.tmp', JSON.stringify(a, null, 1)); fs.renameSync(notesFile + '.tmp', notesFile); };
const FIELDS = ['t', 'x', 'y', 'text', 'strokes', 'ver', 'done', 'reply', 'createdAt'];
const pickF = (b) => { const o = {}; for (const k of FIELDS) if (k in b) o[k] = b[k]; return o; };
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const body = (req) => new Promise((ok, no) => { let s = ''; req.on('data', (c) => { s += c; if (s.length > 5e6) req.destroy(); }); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { no(e); } }); });

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    const p = u.pathname;
    if (p === '/' || p === '/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(fs.readFileSync(path.join(root, 'review-app', 'index.html'))); }
    if (p === '/api/film') { const { file, ...meta } = film(); return json(res, 200, meta); }
    if (p === '/film.mp4') {
      const { file } = film();
      if (!fs.existsSync(file)) { res.writeHead(404); return res.end('no film yet'); }
      const size = fs.statSync(file).size, r = req.headers.range;
      if (r) {
        const m = /bytes=(\d*)-(\d*)/.exec(r); let a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : size - 1;
        if (!m[1] && m[2]) { a = size - +m[2]; b = size - 1; }
        if (a >= size || b < a) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
        res.writeHead(206, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 });
        return fs.createReadStream(file, { start: a, end: b }).pipe(res);
      }
      res.writeHead(200, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': size });
      return fs.createReadStream(file).pipe(res);
    }
    if (p === '/api/notes' && req.method === 'GET') return json(res, 200, readNotes());
    if (p === '/api/notes' && req.method === 'POST') {
      const b = pickF(await body(req)); const a = readNotes();
      const n = { id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t: 0, x: null, y: null, text: '', strokes: [], ver: film().ver, done: false, reply: '', createdAt: new Date().toISOString(), ...b };
      a.push(n); writeNotes(a); return json(res, 201, n);
    }
    const m = /^\/api\/notes\/([\w-]+)$/.exec(p);
    if (m && req.method === 'PATCH') {
      const a = readNotes(), n = a.find((x) => x.id === m[1]); if (!n) return json(res, 404, { error: 'not found' });
      Object.assign(n, pickF(await body(req))); writeNotes(a); return json(res, 200, n);
    }
    if (m && req.method === 'DELETE') {
      const a = readNotes(); if (!a.some((x) => x.id === m[1])) return json(res, 404, { error: 'not found' });
      writeNotes(a.filter((x) => x.id !== m[1])); return json(res, 200, { ok: true });
    }
    res.writeHead(404); res.end('not found');
  } catch (e) { json(res, 400, { error: String(e.message || e) }); }
});
server.listen(+opt('--port') || 0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  const f = film();
  console.log(`REVIEW ${url}  film=${path.relative(P, f.file)}${fs.existsSync(f.file) ? '' : ' (MISSING)'} ver=${f.ver}  notes=${path.relative(P, notesFile)}  Ctrl+C to stop`);
  if (!argv.includes('--no-open')) { if (process.platform === 'darwin') execFile('open', [url]); else if (process.platform === 'linux') execFile('xdg-open', [url]); }
});
process.on('SIGINT', () => { server.close(); process.exit(0); });
