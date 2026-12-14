import { CODEX_SESSIONS_ROOT, newestActivitySessionFiles, tail } from './codex-limits.js';

export type CodexActivityState = 'working' | 'idle' | 'unknown';
export type CodexActivity = { state: CodexActivityState; updatedAt: string };
export type ActivityFile = { text: string; mtimeMs: number } | { error: true };

export function codexActivityFromFiles(files: ActivityFile[], now: number): CodexActivity {
  const states = files.map((file): CodexActivityState => {
    if ('error' in file) return 'unknown';
    const lines = file.text.split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const event = JSON.parse(lines[i]!);
        if (event?.type !== 'event_msg') continue;
        const type = event.payload?.type;
        if (type === 'task_complete' || type === 'turn_aborted') return 'idle';
        if (type === 'task_started') break;
      } catch {  }
    }
    const age = now - file.mtimeMs;
    return age < 120_000 ? 'working' : age < 1_800_000 ? 'unknown' : 'idle';
  });
  return {
    state: states.includes('working') ? 'working' : states.includes('unknown') ? 'unknown' : 'idle',
    updatedAt: new Date(now).toISOString(),
  };
}

export async function readCodexActivity(root: string, now: number): Promise<CodexActivity> {
  try {
    const files = await newestActivitySessionFiles(root);
    return codexActivityFromFiles(files.map(({ file, mtimeMs }): ActivityFile => {
      try { return { text: tail(file, 64 * 1024), mtimeMs }; }
      catch { return { error: true }; }
    }), now);
  } catch { return codexActivityFromFiles([{ error: true }], now); }
}

let cache: { at: number; value: CodexActivity } | undefined;
let pending = false;

export function getCodexActivity(): CodexActivity {
  const now = Date.now();
  if (!pending && (!cache || now - cache.at >= 5000)) {
    pending = true;
    void readCodexActivity(CODEX_SESSIONS_ROOT, now).then((value) => {
      cache = { at: now, value };
    }).finally(() => { pending = false; });
  }
  return cache?.value ?? { state: 'unknown', updatedAt: new Date(now).toISOString() };
}
