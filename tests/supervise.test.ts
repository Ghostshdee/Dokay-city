import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error — .mjs скрипт, төрлийн файлгүй
import { FAILS_TO_RESTART, GRACE, backoff, killTree, supervise } from '../scripts/supervise.mjs';

class FakeChild extends EventEmitter {
  static next = 100;
  pid = FakeChild.next++;
  exitCode: number | null = null;
  killed = false;
}

let clock = 0;
const now = () => clock;

beforeEach(() => { vi.useFakeTimers(); clock = 0; });
afterEach(() => { vi.useRealTimers(); });

function setup(health?: string, fetchOk = true) {
  const children: FakeChild[] = [];
  const logs: string[] = [];
  const kill = vi.fn((c: FakeChild) => { c.killed = true; c.emit('close', 1); });
  let ok = fetchOk;
  const s = supervise('сервер', ['run', 'dev'], {
    health, now, kill,
    log: (m: string) => logs.push(m),
    spawn: () => { const c = new FakeChild(); children.push(c); return c; },
    fetch: async () => { if (!ok) throw new Error('ECONNREFUSED'); return { ok: true }; },
  });
  return { s, children, logs, kill, setOk: (v: boolean) => { ok = v; } };
}

describe('хүлээлт', () => {
  it('1, 2, 4, 8, 16 сек, дээд тал нь 30', () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(backoff)).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000]);
  });
});

describe('унтарвал дахин асаана', () => {
  it('унтарсан процессыг хүлээлтийн дараа шинээр асаана', () => {
    const { children, logs } = setup();
    expect(children).toHaveLength(1);
    children[0]!.emit('close', 1);
    vi.advanceTimersByTime(999);
    expect(children).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(children).toHaveLength(2);
    expect(logs.some((l) => l.includes('унтарсан (код 1)'))).toBe(true);
  });

  it('дараалан унавал хүлээлт нэмэгдэнэ, удаан ажилласны дараа тэглэгдэнэ', () => {
    const { children } = setup();
    children[0]!.emit('close', 1);
    vi.advanceTimersByTime(1000);
    children[1]!.emit('close', 1);
    vi.advanceTimersByTime(1999);
    expect(children).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(children).toHaveLength(3);
    clock += GRACE + 1;
    children[2]!.emit('close', 1);
    vi.advanceTimersByTime(1000);
    expect(children).toHaveLength(4);
  });

  it('stop() хийсний дараа дахин асаахгүй, процессыг алина', () => {
    const { s, children, kill } = setup();
    s.stop();
    expect(kill).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect(children).toHaveLength(1);
  });
});

describe('гацвал модоор нь алж асаана', () => {
  it('асаад 60 сек болохоос өмнө шалгахгүй', async () => {
    const { s, kill, setOk } = setup('http://x/health');
    setOk(false);
    for (let i = 0; i < 5; i++) await s.check();
    expect(kill).not.toHaveBeenCalled();
  });

  it('3 удаа дараалан хариугүй бол алж, шинээр асаана; нэг амжилт тоолуурыг тэглэнэ', async () => {
    const { s, children, kill, setOk, logs } = setup('http://x/health');
    clock += GRACE;
    setOk(false);
    await s.check(); await s.check();
    setOk(true);
    await s.check();
    setOk(false);
    for (let i = 0; i < FAILS_TO_RESTART - 1; i++) await s.check();
    expect(kill).not.toHaveBeenCalled();
    await s.check();
    expect(kill).toHaveBeenCalledTimes(1);
    expect(logs.some((l) => l.includes('гацсан'))).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(children).toHaveLength(2);
  });
});

describe('процессын мод', () => {
  it('Windows дээр taskkill /T /F, бусад дээр SIGTERM; үхсэн процессыг хөндөхгүй', () => {
    const exec = vi.fn();
    const c = new FakeChild();
    killTree(c, exec, true);
    expect(exec).toHaveBeenCalledWith('taskkill', ['/pid', String(c.pid), '/T', '/F'], expect.any(Function));
    const unix = Object.assign(new FakeChild(), { kill: vi.fn() });
    killTree(unix, exec, false);
    expect(unix.kill).toHaveBeenCalledWith('SIGTERM');
    const dead = Object.assign(new FakeChild(), { exitCode: 0 });
    killTree(dead, exec, true);
    expect(exec).toHaveBeenCalledTimes(1);
  });
});
