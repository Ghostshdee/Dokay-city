import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addEvent, archiveTask, createTask, getTask, listEvents, listTasks, openDb, retryTask, setStatus,
} from '../apps/server/src/core/db.js';
import { loadConfig } from '../apps/server/src/core/config.js';
import { runAgent, type RunEvent } from '../apps/server/src/engines/index.js';

const cfg = loadConfig();
const agent = cfg.agents.find((a) => a.id === 'information-curator')!;
const make = (title: string) =>
  createTask({ title, department: 'knowledge', agentId: agent.id, reason: 'туршилт' });

beforeAll(() => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dokay-')), 'test.db');
  openDb(file);
});

describe('даалгаврын мөчлөг', () => {
  it('шинэ даалгавар нэгдүгээр оролдлого, архивлагдаагүй', () => {
    const t = make('шинэ даалгавар');
    expect(t.attempt).toBe(1);
    expect(t.archived).toBe(0);
    expect(t.cost_usd).toBeNull();
    expect(t.engine).toBeNull();
  });

  it('хуучин баазад engine багана өгөгдөл алдалгүй нэмэгдэж, дахин нээхэд давхардахгүй', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dokay-')), 'engine.db');
    const db = openDb(file);
    const t = make('хуучин даалгавар');
    db.exec('ALTER TABLE tasks DROP COLUMN engine');
    db.close();
    openDb(file).close();
    openDb(file);
    expect(getTask(t.id)).toMatchObject({ title: t.title, engine: null });
    setStatus(t.id, 'IN_PROGRESS', { engine: 'codex' });
    expect(getTask(t.id)?.engine).toBe('codex');
    expect(getTask(t.id)?.cost_usd).toBeNull();
  });

  it('сервер дахин асахад IN_PROGRESS-д гацсан даалгавар FAILED болж, дахин ажиллуулж болно', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dokay-')), 'orphan.db');
    openDb(file);
    const t = make('тасарсан');
    const queued = make('хүлээсэн');
    setStatus(t.id, 'IN_PROGRESS');
    openDb(file);
    const after = getTask(t.id)!;
    expect(getTask(queued.id)).toMatchObject({ status: 'FAILED', error: expect.stringContaining('сервер зогссон') });
    expect(after.status).toBe('FAILED');
    expect(after.error).toContain('дахин асахад');
    expect(retryTask(t.id)!.status).toBe('READY');
  });

  it('дахин ажиллуулахад оролдлого нэмэгдэж, өмнөх үр дүн цэвэрлэгдэнэ', () => {
    const t = make('амжилтгүй болсон');
    setStatus(t.id, 'FAILED', { error: 'ямар нэг алдаа', cost_usd: 0.02 });
    const again = retryTask(t.id)!;

    expect(again.status).toBe('READY');
    expect(again.attempt).toBe(2);
    expect(again.error).toBeNull();
    expect(again.finished_at).toBeNull();
    expect(listEvents(t.id).some((e) => e.kind === 'task.retry')).toBe(true);
  });

  it('ажиллаж байгаа даалгаврыг дахин эхлүүлэхгүй', () => {
    const t = make('ажиллаж байгаа');
    setStatus(t.id, 'IN_PROGRESS');
    expect(retryTask(t.id)!.attempt).toBe(1);
  });

  it('байхгүй даалгаврыг дахин ажиллуулбал null', () => {
    expect(retryTask(999999)).toBeNull();
  });

  it('архивласан даалгавар жагсаалтаас алга болно, буцааж гаргаж болно', () => {
    const t = make('архивлах даалгавар');
    archiveTask(t.id);
    expect(listTasks().some((x) => x.id === t.id)).toBe(false);
    expect(listTasks(50, true).some((x) => x.id === t.id)).toBe(true);

    archiveTask(t.id, false);
    expect(listTasks().some((x) => x.id === t.id)).toBe(true);
  });

  it('цуцалсан даалгаврын дуусах хугацаа, өртөг хадгалагдана', () => {
    const t = make('цуцлах даалгавар');
    setStatus(t.id, 'IN_PROGRESS');
    setStatus(t.id, 'CANCELLED', { cost_usd: 0.0031 });
    const after = getTask(t.id)!;

    expect(after.status).toBe('CANCELLED');
    expect(after.finished_at).not.toBeNull();
    expect(after.cost_usd).toBeCloseTo(0.0031);
  });

  it('үйл явдлууд дарааллаараа хадгалагдана', () => {
    const t = make('түүхтэй даалгавар');
    addEvent(t.id, 'task.started', { agent: agent.id });
    addEvent(t.id, 'tool', { tool: 'Grep', detail: 'хайх' });
    expect(listEvents(t.id).map((e) => e.kind)).toEqual(['task.started', 'tool']);
  });
});

describe('ажиллаж байгаа процессыг цуцлах', () => {
  it('abort хийхэд cancelled гарч, урсгал зогсоно', async () => {
    const fixture = fileURLToPath(new URL('./fixtures/slow-claude.mjs', import.meta.url));
    const ctrl = new AbortController();
    const events: RunEvent[] = [];

    for await (const e of runAgent({
      agent, prompt: 'удаан ажил', command: process.execPath, commandArgs: [fixture],
      signal: ctrl.signal,
    })) {
      events.push(e);
      if (e.kind === 'state' && e.state === 'THINKING') ctrl.abort();
    }

    expect(events.some((e) => e.kind === 'cancelled')).toBe(true);
    expect(events.some((e) => e.kind === 'error')).toBe(false);
  }, 30000);
});
