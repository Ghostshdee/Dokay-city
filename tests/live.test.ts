import { describe, expect, it } from 'vitest';
import { VERBS, activeJobs, recentOutcome, shortDetail, since, stepText } from '../apps/web/src/city/live.js';
import { parseStreamLine } from '../apps/server/src/engines/index.js';

describe('алхмын бичиг', () => {
  it('файлын замаас нэр нь л', () => {
    expect(shortDetail('D:\\work\\notes\\Эхлэх.md')).toBe('Эхлэх.md');
    expect(shortDetail('apps/web/src/App.tsx')).toBe('App.tsx');
  });

  it('тушаал, хайлтын үг: эхний хэсэг, урт бол тайрна', () => {
    expect(shortDetail('git status -sb')).toBe('git status -sb');
    expect(shortDetail('npm run check && npm run e2e && git log --oneline -5')).toHaveLength(26);
    expect(shortDetail(null)).toBe('');
  });

  it('хэрэгсэл → үйл үг', () => {
    expect(stepText('Read', 'notes/Эхлэх.md')).toBe('Уншиж байна · Эхлэх.md');
    expect(stepText('Grep', 'TODO')).toBe('Хайж байна · TODO');
    expect(stepText('Bash')).toBe('Тушаал ажиллуулж байна');
    expect(stepText(null)).toBe('Бодож байна…');
    expect(stepText('Mystery')).toBe('Mystery ажиллуулж байна');
  });

  it('хөдөлгүүрийн мэдээлдэг хэрэгсэл бүр монгол нэртэй', () => {
    for (const name of ['Read', 'Grep', 'Glob', 'Edit', 'Write', 'Bash']) {
      const line = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input: { file_path: 'a/b.md' } }] } });
      const ev = parseStreamLine(line).find((e) => e.kind === 'tool');
      expect(ev && ev.kind === 'tool' && VERBS[ev.tool], name).toBeTruthy();
    }
  });
});

const now = Date.parse('2015-09-24T12:00:00Z');

describe('хугацаа', () => {
  it('сек, мин, цаг', () => {
    expect(since('2015-09-24T11:59:15Z', now)).toBe('45 сек');
    expect(since('2015-09-24T11:57:00Z', now)).toBe('3 мин');
    expect(since('2015-09-24T10:55:00Z', now)).toBe('1 цаг 5 мин');
    expect(since(null, now)).toBe('');
    expect(since('огноо биш', now)).toBe('');
  });
});

describe('саяхны дүн', () => {
  const t = (agent_id: string, status: string, min: number | null) =>
    ({ agent_id, status, finished_at: min === null ? null : new Date(now - min * 60_000).toISOString() });

  it('10 минутын дотор дууссан ажилд тэмдэг, хуучин ба дуусаагүйд тэмдэггүй', () => {
    const m = recentOutcome([t('a', 'DONE', 2), t('b', 'FAILED', 10), t('c', 'DONE', 11), t('d', 'IN_PROGRESS', null)], now);
    expect([...m]).toEqual([['a', 'SUCCESS'], ['b', 'ERROR']]);
  });

  it('нэг агентын хамгийн сүүлийнх нь (жагсаалтын эхнийх) шийднэ', () => {
    expect(recentOutcome([t('a', 'FAILED', 1), t('a', 'DONE', 3)], now).get('a')).toBe('ERROR');
  });
});

describe('хэн юу хийж байна', () => {
  const t = (id: number, agent_id: string, status: string) => ({ id, agent_id, status, title: `ажил ${id}` });

  it('ажиллаж байгаа нь зөвшөөрөл хүлээж байгаагаасаа түрүүлнэ, дараалал хамаагүй', () => {
    const tasks = [t(1, 'a', 'APPROVAL'), t(2, 'a', 'IN_PROGRESS')];
    for (const list of [tasks, [...tasks].reverse()]) {
      expect(activeJobs(list).get('a')).toEqual({ id: 2, title: 'ажил 2', wait: false });
    }
    expect(activeJobs([t(1, 'a', 'APPROVAL')]).get('a')!.wait).toBe(true);
  });

  it('дууссан, эхлээгүй ажил тоонд орохгүй', () => {
    expect(activeJobs([t(1, 'a', 'DONE'), t(2, 'b', 'READY'), t(3, 'c', 'CANCELLED')]).size).toBe(0);
  });

  it('аравтын гишүүн жагсаалтад байхгүй ч амьд явцаасаа харагдана', () => {
    const live = [{ id: 7, title: 'дэд ажил', agentId: 'b' }, { id: 8, title: 'өөр', agentId: 'a' }];
    const jobs = activeJobs([t(1, 'a', 'IN_PROGRESS'), t(2, 'b', 'APPROVAL')], live);
    expect(jobs.get('a')!.id).toBe(1);
    expect(jobs.get('b')).toEqual({ id: 7, title: 'дэд ажил', wait: false });
  });
});
