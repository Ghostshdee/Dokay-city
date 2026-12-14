import fs from 'node:fs';
import { mask, zarligchFile } from './claude-chat.js';

export type ZState = 'idle' | 'thinking' | 'working' | 'dispatching';
export type Dispatch = { to: string; dept: string; label: string; at: string };
export type Activity = { state: ZState; label: string; at: string | null; dispatches: Dispatch[] };

const IDLE = 'зарлиг хүлээж байна';

const TOOL_LABEL: Record<string, string> = {
  Read: 'баримт уншиж байна', Grep: 'хайж байна', Glob: 'хайж байна',
  Edit: 'файл засаж байна', Write: 'файл бичиж байна', NotebookEdit: 'файл засаж байна',
  Bash: 'команд ажиллуулж байна', PowerShell: 'команд ажиллуулж байна',
  WebFetch: 'баримт татаж байна', WebSearch: 'интернэтээс хайж байна',
  SendUserFile: 'танд файл илгээж байна', TaskCreate: 'ажлаа төлөвлөж байна',
};

const TOOL_WINDOW_MS = 15 * 60_000;
const THINK_WINDOW_MS = 5 * 60_000;
const DISPATCH_WINDOW_MS = 10 * 60_000;

type Block = { type?: string; name?: string; input?: Record<string, unknown>; text?: string };
type Entry = {
  type?: string; isMeta?: boolean; isSidechain?: boolean; timestamp?: string;
  message?: { content?: string | Block[]; stop_reason?: string | null };
};

const short = (s: string, n = 40) => {
  const t = mask(s.replace(/\s+/g, ' ').trim());
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

export function parseActivity(
  lines: string[], now: number, deptOf: (id: string) => string | null,
): Activity {
  let state: ZState = 'idle';
  let label = IDLE;
  let at: string | null = null;
  let lastMs = 0;
  let lastKind: 'khan' | 'result' | 'tool' | 'text' | null = null;
  const dispatches: Dispatch[] = [];

  for (const ln of lines) {
    if (!ln.trim() || ln.length > 200_000) continue;
    let o: Entry;
    try { o = JSON.parse(ln) as Entry; } catch { continue; }
    if (o.isSidechain || o.isMeta || !o.timestamp) continue;
    const c = o.message?.content;
    const ms = Date.parse(o.timestamp);
    if (Number.isNaN(ms)) continue;

    if (o.type === 'user') {
      const isResult = Array.isArray(c) && c.some((b) => b?.type === 'tool_result');
      lastKind = isResult ? 'result' : 'khan';
      lastMs = ms; at = o.timestamp;
      if (!isResult) { state = 'thinking'; label = 'зарлигийг бодож байна'; }
      continue;
    }
    if (o.type !== 'assistant' || !Array.isArray(c)) continue;
    lastMs = ms; at = o.timestamp;
    const tools = c.filter((b) => b?.type === 'tool_use');
    if (!tools.length) { lastKind = 'text'; continue; }
    lastKind = 'tool';
    for (const t of tools) {
      const name = t.name ?? '';
      const input = t.input ?? {};
      let to: string | null = null;
      let what = '';
      if (name === 'Agent') {
        to = String(input.subagent_type ?? 'general-purpose');
        what = String(input.description ?? '');
      } else if (name === 'Bash' || name === 'PowerShell') {

        const m = /run-task\.mjs['"\s,]+([a-z][a-z0-9-]+)['"\s,]+([^"'\n]+)/.exec(String(input.command ?? ''));
        if (m) { to = m[1]!; what = m[2]!; }
      }
      if (to) {
        const dept = deptOf(to) ?? 'heart';
        dispatches.push({ to, dept, label: short(what || to), at: o.timestamp });
        state = 'dispatching';
        label = `${to}-д даалгавар өгч байна`;
      } else {
        state = 'working';
        label = TOOL_LABEL[name] ?? 'ажиллаж байна';
      }
    }
  }

  const age = now - lastMs;
  if (!lastMs || lastKind === 'text'
      || (lastKind === 'tool' && age > TOOL_WINDOW_MS)
      || ((lastKind === 'khan' || lastKind === 'result') && age > THINK_WINDOW_MS)) {
    state = 'idle';
    label = IDLE;
  } else if (lastKind === 'result') {
    state = 'thinking';
    label = 'дүгнэж байна';
  }

  return {
    state, label, at,
    dispatches: dispatches.filter((d) => now - Date.parse(d.at) <= DISPATCH_WINDOW_MS).slice(-5),
  };
}

export function readActivity(dir: string, deptOf: (id: string) => string | null, now = Date.now()): Activity {
  const idle: Activity = { state: 'idle', label: IDLE, at: null, dispatches: [] };
  const file = zarligchFile(dir);
  if (!file) return idle;
  const size = fs.statSync(file).size;
  const len = Math.min(size, 400_000);
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    const lines = buf.toString('utf8').split('\n');
    if (size > len) lines.shift();
    return parseActivity(lines, now, deptOf);
  } finally {
    fs.closeSync(fd);
  }
}
