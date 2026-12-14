import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type ChatLine = { role: 'khan' | 'zarligch'; text: string; at: string };
export type Chat = { session: string | null; lines: ChatLine[] };

export const projectDirFor = (workspace: string, home = os.homedir()) =>
  path.join(home, '.claude', 'projects', workspace.replace(/[^a-zA-Z0-9]/g, '-'));

export function zarligchFile(dir: string, home = os.homedir(), job = process.env.DOKAY_CHAT_JOB ?? ''): string | null {
  if (/^[\w-]+$/.test(job)) try {
    const st = JSON.parse(fs.readFileSync(path.join(home, '.claude', 'jobs', job, 'state.json'), 'utf8')) as {
      sessionId?: string; resumeSessionId?: string; linkScanPath?: string;
    };

    const ids = [st.resumeSessionId, st.linkScanPath && path.basename(st.linkScanPath, '.jsonl'), st.sessionId];
    const best = ids
      .filter((id): id is string => typeof id === 'string' && /^[\w-]+$/.test(id))
      .map((id) => path.join(dir, `${id}.jsonl`))
      .filter((f) => fs.existsSync(f))
      .map((f) => ({ f, t: fs.statSync(f).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0];
    if (best) return best.f;
  } catch {  }
  try {
    const top = fs.readdirSync(dir)
      .filter((f) => f.endsWith('.jsonl'))
      .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0];
    return top ? path.join(dir, top.f) : null;
  } catch {
    return null;
  }
}

export function mask(s: string): string {
  return s.replace(/[A-Za-z0-9_\-+/=%]{40,}/g, '…');
}

const WRAPPERS = [
  'system-reminder', 'command-name', 'command-message', 'command-args',
  'local-command-stdout', 'local-command-stderr', 'local-command-caveat', 'user-prompt-submit-hook',
];

export function clean(s: string): string {
  let out = s;
  for (const w of WRAPPERS) out = out.replace(new RegExp(`<${w}>[\\s\\S]*?</${w}>`, 'g'), '');
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

type Block = { type?: string; text?: string };
type Entry = {
  type?: string; isMeta?: boolean; isSidechain?: boolean; isCompactSummary?: boolean;
  timestamp?: string; message?: { content?: string | Block[] };
};

export function parseLines(lines: string[], limit = 30, maxLen = 1200): ChatLine[] {
  const out: ChatLine[] = [];
  for (const ln of lines) {

    if (!ln.trim() || ln.length > 200_000) continue;
    let o: Entry;
    try { o = JSON.parse(ln) as Entry; } catch { continue; }
    if (o.isSidechain || o.isMeta || o.isCompactSummary) continue;
    const c = o.message?.content;
    let text = '';
    if (o.type === 'user') {
      if (typeof c === 'string') text = c;
      else if (Array.isArray(c)) {
        if (c.some((b) => b?.type === 'tool_result')) continue;
        text = c.map((b) => (b?.type === 'text' ? b.text ?? '' : b?.type === 'image' ? '[зураг]' : '')).join('\n');
      }
    } else if (o.type === 'assistant' && Array.isArray(c)) {

      text = c.filter((b) => b?.type === 'text').map((b) => b.text ?? '').join('\n');
    } else continue;
    text = mask(clean(text));
    if (!text) continue;
    if (text.length > maxLen) text = `${text.slice(0, maxLen - 1)}…`;
    out.push({ role: o.type === 'user' ? 'khan' : 'zarligch', text, at: o.timestamp ?? '' });
  }
  return out.slice(-limit);
}

function tailLines(file: string, bytes: number): { lines: string[]; whole: boolean } {
  const size = fs.statSync(file).size;
  const len = Math.min(size, bytes);
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    const lines = buf.toString('utf8').split('\n');
    if (size > len) lines.shift();
    return { lines, whole: size <= len };
  } finally {
    fs.closeSync(fd);
  }
}

export function readChat(dir: string, limit = 30): Chat {
  const file = zarligchFile(dir);
  if (!file) return { session: null, lines: [] };
  let lines: ChatLine[] = [];
  for (let bytes = 2_000_000; bytes <= 32_000_000; bytes *= 2) {
    const t = tailLines(file, bytes);
    lines = parseLines(t.lines, limit);
    if (lines.length >= limit || t.whole) break;
  }
  return { session: path.basename(file).replace(/\.jsonl$/, ''), lines };
}

let cache: { key: string; chat: Chat } | null = null;
export function readChatCached(dir: string): Chat {
  let key = '';
  try {
    const file = zarligchFile(dir);
    if (!file) return { session: null, lines: [] };
    key = `${file}:${fs.statSync(file).mtimeMs}`;
  } catch {
    return { session: null, lines: [] };
  }
  if (cache?.key === key) return cache.chat;
  const chat = readChat(dir);
  cache = { key, chat };
  return chat;
}
