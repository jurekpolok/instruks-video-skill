#!/usr/bin/env node
// tokens.mjs <file...>: rough token estimate per file (chars / 3.6) and the total
import fs from 'node:fs';
const files = process.argv.slice(2);
if (!files.length) { console.error('usage: tokens.mjs <file...>'); process.exit(2); }
let total = 0;
for (const f of files) {
  let n;
  try { n = fs.readFileSync(f, 'utf8').length; } catch { console.log(`${f}: missing`); continue; }
  const t = Math.round(n / 3.6); total += t;
  console.log(`${t}\t${n} chars\t${f}`);
}
if (files.length > 1) console.log(`${total}\ttotal`);
