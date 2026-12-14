import { describe, expect, it } from 'vitest';
import { departmentBoard } from '../apps/server/src/city/department.js';
import { loadConfig } from '../apps/server/src/core/config.js';
import type { Task } from '../apps/server/src/core/db.js';

const cfg = loadConfig();
const eng = cfg.departments.find((d) => d.id === 'engineering')!;
const know = cfg.departments.find((d) => d.id === 'knowledge')!;

const task = (over: Partial<Task>): Task => ({
  id: 1, title: 'ажил', department: 'engineering', agent_id: 'full-stack-engineer',
  status: 'DONE', project: null, routing_reason: 'туршилт',
  created_at: '2015-09-20T00:00:00.000Z', started_at: null, finished_at: null,
  output: null, error: null, attempt: 1, cost_usd: null, archived: 0,
  plan: null, applied: null, parent_id: null, relay_from: null, ...over,
});

describe('хэлтсийн самбар', () => {
  it('зөвхөн өөрийн агентуудыг авна', () => {
    const b = departmentBoard(eng, cfg.agents, [], []);
    expect(b.agents.length).toBeGreaterThan(0);
    expect(b.agents.every((a) => cfg.agents.find((x) => x.id === a.id)!.department === 'engineering')).toBe(true);
  });

  it('өөр хэлтсийн даалгаврыг тоохгүй', () => {
    const tasks = [task({ id: 1 }), task({ id: 2, department: 'knowledge' })];
    expect(departmentBoard(eng, cfg.agents, tasks, []).stats.total).toBe(1);
    expect(departmentBoard(know, cfg.agents, tasks, []).stats.total).toBe(1);
  });

  it('төлөв бүрээр тоолно', () => {
    const tasks = [
      task({ id: 1, status: 'DONE' }),
      task({ id: 2, status: 'FAILED' }),
      task({ id: 3, status: 'APPROVAL' }),
      task({ id: 4, status: 'REJECTED' }),
    ];
    const s = departmentBoard(eng, cfg.agents, tasks, []).stats;
    expect(s).toMatchObject({ total: 4, done: 1, failed: 1, approval: 1, rejected: 1 });
  });

  it('өртгийг нэмнэ, бичигдээгүйг нь тэгээр тооцно', () => {
    const tasks = [task({ id: 1, cost_usd: 0.25 }), task({ id: 2, cost_usd: null }), task({ id: 3, cost_usd: 0.5 })];
    expect(departmentBoard(eng, cfg.agents, tasks, []).stats.costUsd).toBeCloseTo(0.75);
  });

  it('сүүлийн даалгаврыг 8-аар хязгаарлана', () => {
    const many = Array.from({ length: 20 }, (_, i) => task({ id: i + 1 }));
    expect(departmentBoard(eng, cfg.agents, many, []).recent).toHaveLength(8);
  });

  it('skill байхгүй бол бүгд «дутуу» болно', () => {
    const b = departmentBoard(eng, cfg.agents, [], []);
    expect(b.agents.every((a) => a.ready.length === 0)).toBe(true);
    expect(b.agents.some((a) => a.pending.length > 0)).toBe(true);
  });

  it('бичих эрхтэй агентын зам харагдана', () => {
    const b = departmentBoard(eng, cfg.agents, [], []);
    const writer = b.agents.find((a) => a.id === 'full-stack-engineer')!;
    expect(writer.canWrite).toBe(true);
    expect(writer.writePaths).toContain('projects');
  });

  it('бичих эрхгүй агентад зам алга', () => {
    const b = departmentBoard(cfg.departments.find(d => d.id === 'security')!, cfg.agents, [], []);
    for (const a of b.agents) expect(a.writePaths.length > 0).toBe(a.canWrite);
    expect(b.agents.filter((a) => !a.canWrite).length).toBeGreaterThan(0);
  });

  it('хамгаалагч бичихгүй, сургалтын агент зөвхөн гаралтдаа бичнэ', () => {
    const extra = (a: (typeof cfg.agents)[number]) =>
      (a.permissions.writePaths ?? []).filter((p) => p !== `outputs/${a.id}`);

    for (const a of cfg.agents.filter((x) => x.department === 'security')) expect(a.permissions.write).toBe(false);
    for (const a of cfg.agents.filter((x) => x.department === 'school')) expect(extra(a)).toEqual([]);

    const all = cfg.agents.flatMap(extra);
    for (const p of all) expect(p).not.toMatch(/^(config|data|scripts|logs)/);
  });

  it('командыг зөвхөн тохируулсан хэлтэс хэрэглэнэ', () => {
    const runners = cfg.agents.filter(a => a.permissions.runCommands?.length);
    expect([...new Set(runners.map(a => a.department))]).toEqual(['engineering']);
  });

  it('хамаарах repo байхгүй хэлтэс ч унахгүй', () => {
    expect(departmentBoard({ ...know, projects:[] }, cfg.agents, [], []).repos).toEqual([]);
  });
});

describe('Нууц товчооны нэр', () => {
  const named = cfg.agents.filter((a) => a.mnName);

  it('нэр давхардахгүй, тайлбартай, id англиар хэвээр', () => {
    expect(named.length).toBeGreaterThanOrEqual(16);
    expect(new Set(named.map((a) => a.mnName)).size).toBe(named.length);
    for (const a of named) {
      expect(a.origin?.text.length ?? 0).toBeGreaterThan(10);
      expect(a.id).toMatch(/^[a-z-]+$/);
    }
  });

  it('дүүргийн самбарт монгол нэр гарна', () => {
    const b = departmentBoard(eng, cfg.agents, [], []);
    expect(b.agents.find((a) => a.id === 'debugging-specialist')?.mnName).toBe(cfg.agents.find(a => a.id === 'debugging-specialist')?.mnName);
  });
});
