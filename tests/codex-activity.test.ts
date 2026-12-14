import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { newestActivitySessionFiles } from '../apps/server/src/integrations/codex-limits.js';
import { codexActivityFromFiles, readCodexActivity } from '../apps/server/src/integrations/codex-activity.js';

const now = Date.parse('2015-11-06T03:00:00Z');
const event = (type: string) => JSON.stringify({ type: 'event_msg', payload: { type } });
const file = (type: string, age = 0) => ({ text: event(type), mtimeMs: now - age });

describe('Хөдөлгүүрийн бодит ажил', () => {
  afterEach(() => vi.restoreAllMocks());
  it('хуучин хавтас дахь шинэ файлыг оруулж, хамгийн шинэ тавыг сонгоно', async () => {
    const entry = (name: string, directory = false) => ({
      name, isDirectory: () => directory, isFile: () => !directory,
    });
    vi.spyOn(fs.promises, 'readdir').mockImplementation((async (dir: string) => {
      if (dir === 'sessions') return [entry('old', true), entry('new', true)];
      if (dir === path.join('sessions', 'old')) return [entry('rollout-old.jsonl')];
      return Array.from({ length: 6 }, (_, i) => entry(`rollout-${i}.jsonl`));
    }) as unknown as typeof fs.promises.readdir);
    vi.spyOn(fs.promises, 'stat').mockImplementation((async (file: string) => ({
      mtimeMs: file.includes('old') ? 100 : Number(/rollout-(\d)/.exec(file)?.[1]),
    })) as typeof fs.promises.stat);
    const files = await newestActivitySessionFiles('sessions');
    expect(files.map((f) => f.mtimeMs)).toEqual([100, 5, 4, 3, 2]);
  });
  it('унших эрхгүй бол тодорхойгүй', async () => {
    vi.spyOn(fs.promises, 'readdir').mockRejectedValue(Object.assign(new Error('хаалттай'), { code: 'EACCES' }));
    expect((await readCodexActivity('sessions', now)).state).toBe('unknown');
  });
  it('дууссан болон цуцалсан сесс сул байна', () => {
    for (const type of ['task_complete', 'turn_aborted']) {
      expect(codexActivityFromFiles([file(type)], now).state).toBe('idle');
    }
  });
  it.each([
    [0, 'working'], [120_000, 'unknown'], [600_000, 'unknown'],
    [1_800_000, 'idle'], [3_600_000, 'idle'],
  ])('эхэлсэн сессийн нас %i бол %s', (age, state) => {
    expect(codexActivityFromFiles([file('task_started', Number(age))], now).state).toBe(state);
  });
  it('тасархай сүүлийн мөрийг алгасаж хамгийн сүүлийн үйл явдлыг авна', () => {
    const text = [event('task_started'), event('task_complete'), '{"type":'].join('\n');
    expect(codexActivityFromFiles([{ text, mtimeMs: now }], now).state).toBe('idle');
    expect(codexActivityFromFiles([{ text: `${text}\n${event('task_started')}`, mtimeMs: now }], now).state).toBe('working');
  });
  it('олон файлыг ажил → тодорхойгүй → сул эрэмбээр нэгтгэнэ', () => {
    const idle = file('task_complete'), unknown = file('task_started', 600_000);
    expect(codexActivityFromFiles([idle, unknown, file('task_started')], now).state).toBe('working');
    expect(codexActivityFromFiles([idle, unknown], now).state).toBe('unknown');
    expect(codexActivityFromFiles([idle, { error: true }], now).state).toBe('unknown');
  });
  it('амьдралын үйл явдалгүй бол наснаас тооцно', () => {
    expect(codexActivityFromFiles([{ text: event('token_count'), mtimeMs: now }], now).state).toBe('working');
  });
  it('файлгүй бол сул, шалгасан цагийг өгнө', async () => {
    expect(codexActivityFromFiles([], now)).toEqual({ state: 'idle', updatedAt: new Date(now).toISOString() });
    expect((await readCodexActivity('tests/fixtures/absent-codex-sessions', now)).state).toBe('idle');
  });
});
