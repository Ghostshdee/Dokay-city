import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type CodexWindow = { utilization: number; resetsAt: number };
export type CodexLimits = {
  info: { unifiedWindows: { five_hour?: CodexWindow; seven_day?: CodexWindow } };
  plan: string | null;
  updatedAt: string;
} | null;

type RawWin = { used_percent?: number; window_minutes?: number; resets_at?: number };

const toWin = (w?: RawWin): CodexWindow | undefined =>
  w && typeof w.used_percent === 'number' && typeof w.resets_at === 'number'
    ? { utilization: w.used_percent / 100, resetsAt: w.resets_at }
    : undefined;

export function codexLimitsFromText(text: string): CodexLimits {
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const ln = lines[i] ?? '';
    if (!ln.includes('"rate_limits"')) continue;
    try {
      const o = JSON.parse(ln) as {
        timestamp?: string;
        payload?: { type?: string; rate_limits?: { limit_id?: string; plan_type?: string; primary?: RawWin; secondary?: RawWin } };
      };
      const rl = o.payload?.rate_limits;
      if (!rl || (rl.limit_id && rl.limit_id !== 'codex')) continue;

      const wins = [rl.primary, rl.secondary].filter(Boolean) as RawWin[];
      const five = wins.find((w) => w.window_minutes === 300) ?? rl.primary;
      const week = wins.find((w) => w.window_minutes === 10080) ?? rl.secondary;
      const unified = { five_hour: toWin(five), seven_day: toWin(week) };
      if (!unified.five_hour && !unified.seven_day) continue;
      return { info: { unifiedWindows: unified }, plan: rl.plan_type ?? null, updatedAt: o.timestamp ?? new Date(0).toISOString() };
    } catch {  }
  }
  return null;
}

const DIGITS = /^\d+$/;
const subdirsDesc = (dir: string) => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && DIGITS.test(d.name)).map((d) => d.name).sort().reverse();
  } catch { return []; }
};

export function newestSessionFiles(root: string, max = 8): string[] {
  const out: { f: string; m: number }[] = [];
  for (const y of subdirsDesc(root)) {
    for (const mo of subdirsDesc(path.join(root, y))) {
      for (const d of subdirsDesc(path.join(root, y, mo))) {
        const dir = path.join(root, y, mo, d);
        let files: string[] = [];
        try { files = fs.readdirSync(dir).filter((n) => n.endsWith('.jsonl')); } catch {  }
        for (const n of files) {
          const f = path.join(dir, n);
          try { out.push({ f, m: fs.statSync(f).mtimeMs }); } catch {  }
        }
        if (out.length >= max) return out.sort((a, b) => b.m - a.m).slice(0, max).map((x) => x.f);
      }
    }
  }
  return out.sort((a, b) => b.m - a.m).map((x) => x.f);
}

export function tail(file: string, bytes = 256 * 1024): string {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size, start = Math.max(0, size - bytes);
    const buf = Buffer.alloc(size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    const s = buf.toString('utf8');
    return start > 0 ? s.slice(s.indexOf('\n') + 1) : s;
  } finally { fs.closeSync(fd); }
}

export const CODEX_SESSIONS_ROOT = process.env.CODEX_HOME
  ? path.join(process.env.CODEX_HOME, 'sessions')
  : path.join(os.homedir(), '.codex', 'sessions');

const ROOT = CODEX_SESSIONS_ROOT;

export async function newestActivitySessionFiles(root: string, max = 5): Promise<{ file: string; mtimeMs: number }[]> {
  const newest: { file: string; mtimeMs: number }[] = [];
  async function visit(dir: string): Promise<void> {
    for (const entry of await fs.promises.readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await visit(file);
      else if (entry.isFile() && /^rollout-.*\.jsonl$/.test(entry.name)) {
        const { mtimeMs } = await fs.promises.stat(file);
        newest.push({ file, mtimeMs });
        newest.sort((a, b) => b.mtimeMs - a.mtimeMs);
        if (newest.length > max) newest.pop();
      }
    }
  }
  try { await visit(root); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;

    try { await fs.promises.stat(root); } catch (rootError) {
      if ((rootError as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw rootError;
    }
    throw error;
  }
  return newest;
}

let cache: { at: number; val: CodexLimits } | null = null;

export function getCodexLimits(root = ROOT, now = Date.now()): CodexLimits {
  if (process.env.DOKAY_CODEX_LIMITS === '0') return null;
  if (cache && now - cache.at < 30_000 && root === ROOT) return cache.val;
  let val: CodexLimits = null;
  for (const f of newestSessionFiles(root)) {
    try { val = codexLimitsFromText(tail(f)); } catch { val = null; }
    if (val) break;
  }
  if (root === ROOT) cache = { at: now, val };
  return val;
}
