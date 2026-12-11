// Shared by render.mjs and preview.mjs: static server + headless Chrome running engine/index.html.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
export function findChrome() {
  const c = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
  const p = c.find(x => fs.existsSync(x)); if (!p) throw new Error('Chrome not found. Install Google Chrome or set $CHROME to its executable.'); return p;
}
export async function openEngine(projectDir, style) {
  const { chromium } = await import('playwright-core');
  const proj = path.resolve(projectDir);
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]); let p;
    if (u.startsWith('/project/')) { p = path.join(proj, u.slice(9)); if (!p.startsWith(proj)) { res.writeHead(403); return res.end(); } }
    else { p = path.join(ROOT, u); if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); } }
    fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream' }); res.end(d); });
  }).listen(0);
  const port = server.address().port;
  const browser = await chromium.launch({ executablePath: findChrome(), args: ['--disable-gpu-vsync', '--font-render-hinting=none'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log('[page]', m.text()); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${port}/engine/index.html?style=${style || ''}`);
  await page.waitForFunction('(window.renderAt && window.engineInfo) || window.initError', null, { timeout: 60000 }).catch(async e => { throw new Error('engine did not start (check the [pageerror] lines above): ' + e.message); });
  const err = await page.evaluate('window.initError'); if (err) throw new Error('engine error: ' + err);
  const info = await page.evaluate('window.engineInfo');
  return { page, info, shot: async t => { await page.evaluate(t => window.renderAt(t), t); return page.screenshot({ type: 'png' }); }, close: async () => { await browser.close(); server.close(); } };
}
