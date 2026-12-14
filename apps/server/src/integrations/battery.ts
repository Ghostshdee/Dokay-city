import { execFile } from 'node:child_process';

export type Power = {
  present: boolean;
  percent: number | null;

  plugged: boolean;
  charging: boolean;

  minutesLeft: number | null;
  at: string;
};

const PLUGGED = new Set([2, 3, 6, 7, 8, 9, 11]);
const CHARGING = new Set([6, 7, 8, 9]);

export function parseBattery(raw: string, now = new Date()): Power {
  const at = now.toISOString();
  let v: unknown;
  try { v = JSON.parse(raw || 'null'); } catch { v = null; }
  const b = (Array.isArray(v) ? v[0] : v) as
    | { EstimatedChargeRemaining?: number; BatteryStatus?: number; EstimatedRunTime?: number } | null;
  if (!b || typeof b.EstimatedChargeRemaining !== 'number') {
    return { present: false, percent: null, plugged: true, charging: false, minutesLeft: null, at };
  }
  const status = Number(b.BatteryStatus ?? 0);
  const plugged = PLUGGED.has(status);

  const run = Number(b.EstimatedRunTime ?? 0);
  return {
    present: true,
    percent: Math.max(0, Math.min(100, Math.round(b.EstimatedChargeRemaining))),
    plugged,
    charging: CHARGING.has(status) || (plugged && b.EstimatedChargeRemaining < 100),
    minutesLeft: !plugged && run > 0 && run < 24 * 60 ? run : null,
    at,
  };
}

const PS = 'Get-CimInstance Win32_Battery | Select-Object EstimatedChargeRemaining,BatteryStatus,EstimatedRunTime | ConvertTo-Json -Compress';

let cache: { at: number; power: Power } | null = null;

export function readPower(maxAgeMs = 60_000): Promise<Power> {
  if (cache && Date.now() - cache.at < maxAgeMs) return Promise.resolve(cache.power);
  if (process.platform !== 'win32') return Promise.resolve(parseBattery(''));
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', PS], { timeout: 15_000, windowsHide: true },
      (err, stdout) => {
        if (err) { resolve(cache?.power ?? parseBattery('')); return; }
        const power = parseBattery(String(stdout).trim());
        cache = { at: Date.now(), power };
        resolve(power);
      });
  });
}
