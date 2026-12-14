import { killTree, detached } from '../engines/kill-tree.js';
import type { Slots } from '../flow/slots.js';
import { spawn } from 'node:child_process';
import os from 'node:os';

export const VIEW_MS = 2 * 60_000;
export const FRESH_MS = 10 * 60_000;
export const MIN_GAP_MS = 5 * 60_000;
const TIMEOUT_MS = 60_000;

export const PROBE_ARGS = [
  '-p', '1',
  '--output-format', 'stream-json', '--verbose',
  '--model', 'haiku', '--effort', 'low',
  '--strict-mcp-config', '--tools', '', '--max-turns', '1',
  '--no-session-persistence',
  '--system-prompt', 'Reply with 1.',
];

type Win = { utilization?: number; resetsAt?: number };
type Info = { unifiedWindows?: { five_hour?: Win; seven_day?: Win } };

export function limitFromStream(text: string): Info | null {
  let last: Info | null = null;
  for (const ln of text.split('\n')) {
    if (!ln.includes('rate_limit_event')) continue;
    try {
      const o = JSON.parse(ln) as { type?: string; rate_limit_info?: Info };
      if (o.type === 'rate_limit_event' && o.rate_limit_info?.unifiedWindows) last = o.rate_limit_info;
    } catch {  }
  }
  return last;
}

export function costFromStream(text: string): number | null {
  for (const ln of text.split('\n').reverse()) {
    if (!ln.includes('"result"')) continue;
    try {
      const o = JSON.parse(ln) as { type?: string; total_cost_usd?: number };
      if (o.type === 'result' && typeof o.total_cost_usd === 'number') return o.total_cost_usd;
    } catch {  }
  }
  return null;
}

export type Saved = { info: unknown; updatedAt: string } | null;
export type ProbeClock = { lastViewAt: number; lastProbeAt: number; running: boolean };

export function shouldProbe(c: ProbeClock, saved: Saved, now: number): boolean {
  if (c.running) return false;
  if (now - c.lastViewAt > VIEW_MS) return false;
  if (now - c.lastProbeAt < MIN_GAP_MS) return false;
  if (!saved) return true;
  const at = new Date(saved.updatedAt).getTime();
  if (Number.isNaN(at) || now - at >= FRESH_MS) return true;

  const five = (saved.info as Info | null)?.unifiedWindows?.five_hour?.resetsAt;
  return typeof five === 'number' && five * 1000 <= now;
}

function runOnce(command: string, args: string[]): Promise<string> {
  return new Promise((resolve) => {
    let out = '';
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(command, args, { detached, cwd: os.tmpdir(), windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      resolve('');
      return;
    }
    const timer = setTimeout(() => {
      killTree(child);
    }, TIMEOUT_MS);
    child.stdout?.on('data', (d: Buffer) => { out += d.toString('utf8'); });
    child.on('error', () => { clearTimeout(timer); resolve(out); });
    child.on('close', () => { clearTimeout(timer); resolve(out); });
  });
}

export type Prober = {

  seen(now?: number): void;
  clock(): Readonly<ProbeClock>;
};

export function createProber(o: {
  get: () => Saved;
  save: (info: unknown) => void;
  log: (m: string) => void;
  command?: string;
  enabled?: boolean;
  args?: string[];
  slots?: Slots;
}): Prober {
  const c: ProbeClock = { lastViewAt: 0, lastProbeAt: 0, running: false };
  const enabled = o.enabled === true && !!o.command;
  return {
    seen(now = Date.now()) {
      c.lastViewAt = now;
      if (!enabled || !shouldProbe(c, o.get(), now)) return;
      c.running = true;
      c.lastProbeAt = now;
      const start = () => runOnce(o.command!, [...(o.args ?? []), ...PROBE_ARGS]);
      (o.slots ? o.slots.use(start) : start())
        .then((out) => {
          const info = limitFromStream(out);
          const cost = costFromStream(out);
          if (info) {
            o.save(info);
            const w = info.unifiedWindows;
            o.log(`limits.probe 5ц ${Math.round((w?.five_hour?.utilization ?? 0) * 100)}% · 7х ${Math.round((w?.seven_day?.utilization ?? 0) * 100)}% · $${cost?.toFixed(4) ?? '?'}`);
          } else o.log('limits.probe мэдээлэл ирсэнгүй');
        })
        .finally(() => { c.running = false; });
    },
    clock: () => c,
  };
}
