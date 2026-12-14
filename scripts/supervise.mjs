import { execFile, spawn as nodeSpawn } from 'node:child_process';

export const HEALTH_EVERY = 15_000;
export const GRACE = 60_000;
export const FAILS_TO_RESTART = 3;

export const backoff = (n) => Math.min(30_000, 1000 * 2 ** Math.max(0, n - 1));

export function killTree(child, exec = execFile, win = process.platform === 'win32') {
  if (!child || child.exitCode !== null || child.killed) return;
  if (win) exec('taskkill', ['/pid', String(child.pid), '/T', '/F'], () => {});
  else if (child.pid && child.processGroup) {
    try { process.kill(-child.pid,'SIGTERM'); } catch { child.kill('SIGTERM'); }
  } else child.kill('SIGTERM');
}

export function supervise(name, args, o) {
  const spawn = o.spawn ?? (a => {
    const processGroup = process.platform !== 'win32';
    const child = nodeSpawn(process.execPath,a, {
      cwd: o.cwd,
      detached: processGroup, stdio: 'inherit', env: process.env, windowsHide: true,
    });
    return Object.assign(child,{ processGroup });
  });
  const doFetch = o.fetch ?? ((u) => fetch(u, { signal: AbortSignal.timeout(5000) }));
  const kill = o.kill ?? killTree;
  const now = o.now ?? Date.now;
  let child = null;
  let stopping = false;
  let restarts = 0;
  let fails = 0;
  let startedAt = 0;
  let timer = null;
  let restartTimer;

  const start = () => {
    startedAt = now();
    fails = 0;
    child = spawn(args);
    o.log(`${name} асав (pid ${child.pid})`);
    child.on('close', (code) => {
      if (stopping) return;
      if (now() - startedAt >= GRACE) restarts = 0;
      restarts += 1;
      const wait = backoff(restarts);
      o.log(`${name} унтарсан (код ${code}) — ${wait / 1000} сек дараа дахин асаана`);
      restartTimer = setTimeout(() => { if (!stopping) start(); }, wait);
    });
  };

  const check = async () => {
    if (!o.health || stopping || !child || now() - startedAt < GRACE) return;
    let ok = false;
    try { ok = (await doFetch(o.health)).ok; } catch { ok = false; }
    if (ok) { fails = 0; return; }
    fails += 1;
    o.log(`${name} хариулсангүй (${fails}/${FAILS_TO_RESTART})`);
    if (fails >= FAILS_TO_RESTART) {
      o.log(`${name} гацсан — процессын модыг алж дахин асаана`);
      fails = 0;
      kill(child);
    }
  };

  start();
  if (o.health) timer = setInterval(check, HEALTH_EVERY);

  return {
    check,
    get child() { return child; },
    stop() {
      stopping = true;
      clearTimeout(restartTimer);
      if (timer) clearInterval(timer);
      kill(child);
    },
  };
}
