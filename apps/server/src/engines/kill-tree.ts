import { execFile, type ChildProcess } from 'node:child_process';

export const detached = process.platform !== 'win32';

export function killTree(child: ChildProcess, platform = process.platform) {
  if (child.exitCode != null || child.signalCode != null || child.killed) return;
  if (child.pid && platform === 'win32') {
    execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }, err => {
      if (err && child.exitCode === null) child.kill();
    });
    return;
  }
  if (!child.pid) { child.kill('SIGTERM'); return; }
  const pid = child.pid;
  try {
    process.kill(-pid, 'SIGTERM');
    const timer = setTimeout(() => {
      try { process.kill(-pid, 'SIGKILL'); } catch { /* Бүлэг аль хэдийн зогссон. */ }
    }, 1500);
    timer.unref();
  } catch { child.kill('SIGTERM'); }
}
