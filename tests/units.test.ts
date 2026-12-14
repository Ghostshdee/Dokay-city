import { describe, expect, it } from 'vitest';
import { ARAVT_SIZE, ZUUT_SIZE, formAravts, formState, formZuuts, leaderFirst, readyMembers } from '../apps/server/src/city/units.js';
import { districts, loadConfig } from '../apps/server/src/core/config.js';
import { MAX_PARALLEL, Semaphore } from '../apps/server/src/flow/slots.js';
import { mergeResults, teamStatus } from '../apps/server/src/flow/team.js';
import type { Agent, Department } from '../apps/server/src/core/config.js';

const cfg = loadConfig();
const real = districts(cfg.departments);
const base = cfg.agents.find((a) => a.id === 'full-stack-engineer')!;

const dept = (id: string): Department => ({
  id, name: id.toUpperCase(), nameMn: id, building: 'гэр', duty: 'тест',
  color: '#2F6B3D', grid: [0, 0], look: 'scholar',
});
const many = (n: number, deptId = 'туршилт', status: Agent['status'] = 'active'): Agent[] =>
  Array.from({ length: n }, (_, i) => ({ ...base, id: `а${i + 1}`, seat: i, department: deptId, status }));

describe('аравт бүрдэх', () => {
  it('арав хүртэл нэг аравт', () => {
    const a = formAravts(many(7), [dept('туршилт')]);
    expect(a).toHaveLength(1);
    expect(a[0]!.members).toHaveLength(7);
    expect(a[0]!.full).toBe(false);
  });

  it('яг арав бол дүүрсэн гэж тэмдэглэнэ', () => {
    expect(formAravts(many(ARAVT_SIZE), [dept('туршилт')])[0]!.full).toBe(true);
  });

  it('арваас хэтэрвэл шинэ аравт төрнө', () => {
    const a = formAravts(many(11), [dept('туршилт')]);
    expect(a).toHaveLength(2);
    expect(a[0]!.members).toHaveLength(10);
    expect(a[1]!.members).toHaveLength(1);
    expect(a[1]!.name).toBe('2-р аравт');
  });

  it('хорин тавь — хоёр дүүрэн, нэг дутуу', () => {
    const a = formAravts(many(25), [dept('туршилт')]);
    expect(a.map((x) => x.members.length)).toEqual([10, 10, 5]);
  });

  it('ноён нь гишүүдийн нэг, гаднаас ирэхгүй', () => {
    const a = formAravts(many(7), [dept('туршилт')])[0]!;
    expect(a.members).toContain(a.leader);
  });

  it('ажиллах чадвартай нь ноён болно', () => {
    const list = [
      { ...base, id: 'төлөвлөсөн', seat: 0, department: 'туршилт', status: 'planned' as const },
      { ...base, id: 'амьд', seat: 1, department: 'туршилт', status: 'active' as const },
    ];
    expect(formAravts(list, [dept('туршилт')])[0]!.leader).toBe('амьд');
  });

  it('хэн ч ажиллахгүй бол ч аравт бүрдэнэ, ноён нь эхнийх', () => {
    const a = formAravts(many(3, 'туршилт', 'planned'), [dept('туршилт')])[0]!;
    expect(a.ready).toBe(0);
    expect(a.leader).toBe('а1');
  });

  it('аймаг бүр өөрийн аравттай — хоорондоо холихгүй', () => {
    const a = formAravts([...many(3, 'нэг'), ...many(3, 'хоёр')], [dept('нэг'), dept('хоёр')]);
    expect(a).toHaveLength(2);
    expect(a[0]!.department).toBe('нэг');
    expect(a[1]!.department).toBe('хоёр');
  });

  it('агентгүй аймагт аравт байхгүй', () => {
    expect(formAravts([], [dept('хоосон')])).toEqual([]);
  });
});

describe('зуут бүрдэх', () => {
  it('арван аравт нэгдэж зуут болно', () => {
    const a = formAravts(many(ARAVT_SIZE * ZUUT_SIZE), [dept('туршилт')]);
    const z = formZuuts(a, [dept('туршилт')]);
    expect(a).toHaveLength(10);
    expect(z).toHaveLength(1);
    expect(z[0]!.complete).toBe(true);
  });

  it('дутуу зуутыг бүрдсэн гэж худлаа хэлэхгүй', () => {
    const a = formAravts(many(25), [dept('туршилт')]);
    expect(formZuuts(a, [dept('туршилт')])[0]!.complete).toBe(false);
  });
});

describe('жинхэнэ тохиргоо', () => {
  const members = cfg.agents.filter((a) => real.some((d) => d.id === a.department));
  const state = formState(members, real);

  it('ганц гишүүнтэй гэрийн ноён нь тэр гишүүн', () => {
    const crew = many(1);
    const unit = formAravts(crew,[dept('туршилт')])[0]!;
    expect(unit.members).toEqual([crew[0]!.id]);
    expect(unit.leader).toBe(crew[0]!.id);
    expect(unit.ready).toBe(1);
    expect(readyMembers(unit,crew).map(a => a.id)).toEqual(unit.members);
  });

  it('аймаг бүр яг нэг аравттай — одоогоор арав хүрээгүй', () => {
    expect(state.aravts).toHaveLength(real.length);
  });

  it('мянгат хараахан бүрдээгүй гэдгээ шударгаар хэлнэ', () => {
    expect(state.myangat.complete).toBe(false);
    expect(state.myangat.agents).toBeLessThan(1000);
  });

  it('нэг аравттай нэгдлийг зуут гэж тоохгүй', () => {
    expect(state.myangat.zuuts).toBe(0);
    expect(state.myangat.zuutsForming).toBe(real.length);
  });

  it('Их гэр аравтад орохгүй — хааны өргөө цэргийн нэгж биш', () => {
    const inUnits = state.aravts.flatMap((a) => a.members);
    expect(inUnits).not.toContain('history-scribe');
  });

  it('агент бүр яг нэг аравтад харьяалагдана', () => {
    const all = state.aravts.flatMap((a) => a.members);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(members.map((a) => a.id).sort());
  });
});

describe('даалгавар хуваарилах', () => {
  const aravt = formAravts(
    [...many(2, 'туршилт'), ...many(2, 'туршилт', 'planned').map((a, i) => ({ ...a, id: `т${i}`, seat: 5 + i }))],
    [dept('туршилт')]
  )[0]!;

  it('зөвхөн ажиллах чадвартай гишүүдэд очно', () => {
    const list = readyMembers(aravt, [...many(2, 'туршилт')]);
    expect(list.every((a) => a.status === 'active')).toBe(true);
  });

  it('ноёны үг тайланд тэргүүнд бичигдэнэ', () => {
    const members = many(3, 'туршилт');
    const ordered = leaderFirst({ ...aravt, leader: 'а3' }, members);
    expect(ordered[0]!.id).toBe('а3');
  });
});

describe('зэрэг ажиллах хязгаар', () => {
  it('дөрвөөс хэтрэхгүй', async () => {
    const gate = new Semaphore(MAX_PARALLEL);
    let live = 0;
    let peak = 0;
    await Promise.all(Array.from({ length: 12 }, async () => {
      await gate.acquire();
      live += 1;
      peak = Math.max(peak, live);
      await new Promise((r) => setTimeout(r, 12));
      live -= 1;
      gate.release();
    }));
    expect(peak).toBe(MAX_PARALLEL);
    expect(peak).toBeLessThanOrEqual(4);
  });

  it('ээлж хүлээгчийг тоолно', async () => {
    const gate = new Semaphore(1);
    await gate.acquire();
    const later = gate.acquire();
    expect(gate.waiting).toBe(1);
    gate.release();
    await later;
    expect(gate.waiting).toBe(0);
  });
});

describe('аравтын тайлан нэгтгэх', () => {
  const results = [
    { agentId: 'a', agentName: 'Дарга', taskId: 1, ok: true, text: 'Эхний санал', error: null, costUsd: 0.1 },
    { agentId: 'b', agentName: 'Гишүүн', taskId: 2, ok: true, text: 'Хоёр дахь санал', error: null, costUsd: 0.2 },
    { agentId: 'c', agentName: 'Уначихсан', taskId: 3, ok: false, text: '', error: 'алдаа гарав', costUsd: null },
  ];
  const md = mergeResults('Асуулт', results);

  it('хэн юу хэлснийг нэр нэрээр нь бичнэ', () => {
    expect(md).toContain('## Дарга');
    expect(md).toContain('Эхний санал');
    expect(md).toContain('## Гишүүн');
  });

  it('амжилтгүйг нуухгүй', () => {
    expect(md).toContain('Уначихсан');
    expect(md).toContain('алдаа гарав');
  });

  it('толгойд нь тоо, өртөг; тэг байвал дурдахгүй', () => {
    expect(md).toContain('3 агент ажиллав · 2 амжилттай · 1 амжилтгүй · $0.3000');
    const free = results.slice(0, 2).map((r) => ({ ...r, costUsd: 0 }));
    expect(mergeResults('Асуулт', free).split('\n')[2]).toBe('2 агент ажиллав · 2 амжилттай');
  });

  it('нэг нь болсон бол аравт биелүүлсэнд тооцно', () => {
    expect(teamStatus(results)).toBe('DONE');
  });

  it('бүгд уначихвал амжилтгүй', () => {
    expect(teamStatus([results[2]!])).toBe('FAILED');
  });
});
