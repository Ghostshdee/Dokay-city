import { describe, expect, it } from 'vitest';
import type { Department, StreamEvent } from '../apps/web/src/api/types.js';
import { permissionText } from '../apps/web/src/agents/agent-text.js';
import { niceMax } from '../apps/web/src/pages/MonthChart.js';
import { eventText } from '../apps/web/src/panels/events.js';
import { isAudit, suggestions, talk } from '../apps/web/src/panels/order.js';
import { visible } from '../apps/web/src/panels/TaskStream.js';
import { loadConfig } from '../apps/server/src/core/config.js';

const cfg = loadConfig();

describe('эхний удаагийн санал', () => {
  const departments = cfg.departments as unknown as Department[];

  it('Их гэр эхэнд, дараа нь гэр бүрээс нэг', () => {
    const list = suggestions(departments);
    expect(list).toHaveLength(4);
    expect(list[0]!.dept.isHeart).toBe(true);
    expect(new Set(list.map((x) => x.dept.id)).size).toBe(4);
    for (const { dept, text } of list) expect(dept.examples![0]).toBe(text);
  });

  it('жишээгүй гэр алгасагдана, тохиргооны дараалал өөрчлөгдөхгүй', () => {
    const before = departments.map((d) => d.id);
    expect(suggestions([{ ...departments[0]!, examples: [] }])).toEqual([]);
    expect(departments.map((d) => d.id)).toEqual(before);
  });
});

describe('ярианы мөрүүд', () => {
  const t = (id: number, status: string, routing_reason = 'автомат') =>
    ({ id, title: `Ажил ${id}\nдэлгэрэнгүй`, status, agent_id: 'a', routing_reason });

  it('хуучнаас шинэ рүү, зарлиг ба хариу нь хосоороо', () => {
    const lines = talk([t(4, 'DONE'), t(3, 'APPROVAL'), t(2, 'FAILED'), t(1, 'DONE')]);
    expect(lines.map((l) => l.text)).toEqual([
      'Ажил 2', 'алдаа гарлаа', 'Ажил 3', 'төлөвлөгөө бэлэн, таны зөвшөөрлийг хүлээж байна', 'Ажил 4', 'хариу бэлэн',
    ]);
    expect(new Set(lines.map((l) => l.key)).size).toBe(6);
  });

  it('нягтлагчийн өөрөө эхлүүлсэн шалгалт таны зарлиг болж харагдахгүй', () => {
    expect(isAudit(t(1, 'DONE', 'нягтлал'))).toBe(true);
    expect(talk([t(2, 'DONE', 'нягтлал'), t(1, 'DONE')]).map((l) => l.id)).toEqual([1, 1]);
  });
});

describe('агентын эрхийн тайлбар', () => {
  const agent = (permissions: object) => ({ permissions }) as Parameters<typeof permissionText>[0];
  const smith = agent({ write: true, writePaths: ['projects'], web: true, runCommands: ['test'] });

  it('хотын ерөнхий зөвшөөрөл хаалттай бол агентынх үйлчлэхгүй', () => {
    expect(permissionText(smith, { write: true, web: true })).toBe('Бичиж болно: projects. Интернэтээс хайна. Тушаал ажиллуулна: test');
    expect(permissionText(smith, { write: false, web: false })).toBe('Зөвхөн уншина');
  });

  it('бичих хавтасгүй агент зөвхөн уншина', () => {
    expect(permissionText(agent({ write: true, writePaths: [], runCommands: ['test'] }), { write: true, web: true })).toBe('Зөвхөн уншина');
  });
});

describe('түүхийн мөр', () => {
  const say = (kind: string, payload: object = {}) => eventText({ kind, payload } as Parameters<typeof eventText>[0], (id) => `«${id}»`, 'Манаач');

  it('серверийн бичдэг үйл явдал бүр ойлгомжтой өгүүлбэр болно', () => {
    for (const [kind, payload, text] of [
      ['task.created', { agent: 'a' }, 'Зарлигийг хүлээн авсан: «a»'],
      ['task.started', { agent: 'a', stage: 'plan' }, '«a» ажлаа эхэлсэн'],
      ['task.started', { agent: 'a', stage: 'apply' }, '«a» төлөвлөгөөгөө хэрэгжүүлж эхэлсэн'],
      ['task.approval', { changes: 2 }, '2 файлын төлөвлөгөө гарсан'],
      ['task.approved', {}, 'Төлөвлөгөөг зөвшөөрсөн'],
      ['task.rejected', {}, 'Төлөвлөгөөг татгалзсан. Файл өөрчлөгдөөгүй'],
      ['task.retry', { attempt: 2 }, '2-р оролдлого'],
      ['task.report', { file: 'notes/a.md' }, 'Тайлан бичсэн: notes/a.md'],
      ['relay.received', { from: 1, agent: 'a' }, 'Өртөөний мэдээ авсан: #1, «a»'],
      ['relay.sent', { to: 2, agent: 'a' }, 'Өртөөгөөр дамжуулсан: #2, «a»'],
      ['aravt.formed', { members: ['a', 'b'] }, 'Аравт бүрдсэн: 2 гишүүн'],
      ['aravt.merged', { ok: 1, total: 2 }, 'Хариуг нэгтгэсэн: 1/2'],
      ['audit.plan', { verdict: 'APPROVE', reason: 'хүрээндээ' }, 'Манаач төлөвлөгөөг зөвшөөрсөн: хүрээндээ'],
      ['audit.diff', { verdict: 'REJECT' }, 'Манаач өөрчлөлтийг татгалзсан'],
      ['audit.skipped', { reason: 'санхүү' }, 'Манаач шалгаагүй: санхүү'],
      ['audit.flag', { reason: 'илүү файл' }, 'Анхаарах зүйл: илүү файл'],
      ['tool', { tool: 'Read', detail: 'menu.js' }, 'Уншиж байна · menu.js'],
      ['error', { message: 'холбоо тасарсан' }, 'Алдаа: холбоо тасарсан'],
      ['cancelled', {}, 'Зогсоосон'],
    ] as const) expect(say(kind, payload), kind).toBe(text);
  });

  it('техникийн мөр харагдахгүй', () => {
    expect(say('state', { state: 'WORKING' })).toBeNull();
    expect(say('aravt.started', { members: ['a'] })).toBeNull();
  });
});

describe('амьд явц', () => {
  it('давтагдсан төлөв, аравтын гишүүдийн төлөв, төгсгөлийн тэмдэг харагдахгүй', () => {
    const events = [
      { kind: 'state', state: 'THINKING' }, { kind: 'state', state: 'THINKING' }, { kind: 'tool', tool: 'Read' },
      { kind: 'state', state: 'WORKING', agent: 'b' }, { kind: 'text', text: 'сайн' }, { kind: 'state', state: 'SUCCESS' }, { kind: 'done' },
    ] as StreamEvent[];
    expect(visible(events).map((e) => (e.kind === 'state' ? e.state : e.kind))).toEqual(['THINKING', 'tool', 'text', 'SUCCESS']);
  });
});

describe('графикийн дээд хязгаар', () => {
  it('хамгийн өндөр баганаас доош биш, дугуй тоо', () => {
    for (const [max, top] of [[0, 1], [7, 8], [42, 50], [101, 200], [640_000, 800_000], [1_000_000, 1_000_000], [8_100_000, 10_000_000]] as const) {
      expect(niceMax(max), String(max)).toBe(top);
    }
  });
});
