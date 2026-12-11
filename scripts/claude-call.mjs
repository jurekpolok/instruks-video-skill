// Shared safe wrapper around headless `claude -p` (used by draft.mjs and translate.mjs).
// No tools, no MCP, no slash commands, no session file, no settings, low effort, thinking off; the CLI uses your own login.
// Sends ONLY the prompt text it is given. Returns {text, tin, tout} or {err}.
import os from 'node:os';
import { spawnSync } from 'node:child_process';

export function callClaude({ prompt, system, model, timeoutMs = 300000 }) {
  const BIN = process.env.CLAUDE_BIN || 'claude';
  const args = ['-p', '--model', model, '--output-format', 'json', '--tools', '', '--system-prompt', system, '--no-session-persistence', '--disable-slash-commands', '--strict-mcp-config', '--setting-sources', '', '--effort', 'low'];
  const r = spawnSync(BIN, args, { input: prompt, encoding: 'utf8', cwd: os.tmpdir(), env: { ...process.env, MAX_THINKING_TOKENS: '0' }, timeout: timeoutMs, maxBuffer: 32 << 20 });
  if (r.error) return { err: r.error.code === 'ENOENT' ? 'claude CLI not found on PATH' : String(r.error.message).slice(0, 120) };
  let j; try { j = JSON.parse(r.stdout); } catch { return { err: `no JSON from claude (exit ${r.status}): ${String(r.stderr || r.stdout).replace(/\s+/g, ' ').slice(0, 120)}` }; }
  if (j.is_error || typeof j.result !== 'string') return { err: 'claude error: ' + String(j.result || j.subtype || '').slice(0, 120) };
  const u = j.usage || {};
  return { text: j.result, tin: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), tout: u.output_tokens || 0 };
}
// strip a ```code fence``` around the answer
export const cleanReply = (t) => { t = t.trim(); const m = /^```[a-z]*\n([\s\S]*?)\n```$/.exec(t); if (m) t = m[1]; return t.replace(/^```[a-z]*\n?|```$/g, '').trim() + '\n'; };
