import { loadConfig } from '../apps/server/src/core/config.js';

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTask, openDb, setStatus, spend, totalCost } from '../apps/server/src/core/db.js';
import { monthBounds, readFinance } from '../apps/server/src/city/finance.js';

const NOW = new Date('2025-09-29T05:00:00.000Z');

const roots: string[] = [];
afterEach(() => {
  while (roots.length) fs.rmSync(roots.pop()!, { recursive: true, force: true });
});

function fixture(files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-'));
  roots.push(root);
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return { folder: path.join(root,'finance'),config:loadConfig().finance,now:NOW };
}

const header = 'date,type,category,amount,note\n';
describe('сарын бүртгэл', () => {
  it('хоосон хавтсанд саруудыг тэгээр бөглөнө', () => {
    const r = readFinance(fixture({}));
    expect(r.ledger).toEqual({found:false,rows:0,bad:0,badLines:[]});
    expect(r.months).toHaveLength(12);
    expect(r.months[0]).toEqual({key:'2024-10',income:0,expense:0,net:0});
    expect(r.month).toEqual({key:'2025-09',income:0,expense:0,net:0});
  });
  it('хашилт, мөнгөн дүн, сар, төсөв, захиалгыг ялгана', () => {
    const f = fixture({
      'finance/ledger.csv':'\uFEFF'+header+'2025-09-05,орлого,А,"450,000","нэг, ""хоёр"""\n'+
        '2025-09-02,expense,Б,450 000,\n2025-09-03,зарлага,В,10,"хоёр\nмөр"\n2025-08-09,income,А,5,\n',
      'finance/budget.csv':'category;monthly\r\nБ;500,000\r\nГ;50\r\nБ;буруу',
    });
    f.config.subscriptions = [{name:'А',since:'2025-09',usdPerMonth:7},{name:'Б',since:'2025-10',usdPerMonth:1}];
    const r = readFinance(f);
    expect(r.ledger).toMatchObject({rows:4,bad:0,found:true});
    expect(r.budget?.bad).toBe(1);
    expect(r.month).toEqual({key:'2025-09',income:450000,expense:450010,net:-10});
    expect(r.months.at(-2)?.income).toBe(5);
    expect(r.categories).toEqual([{name:'Б',spent:450000,budget:500000},{name:'В',spent:10,budget:null},{name:'Г',spent:0,budget:50}]);
    expect(r.recent[0]?.note).toBe('нэг, "хоёр"');
    expect(r.recent[1]?.note).toBe('хоёр\nмөр');
    expect(r.city.fixedUsd).toBe(7);
  });
  it('алдаатай мөрүүдийг тоолж, эхний тавын дугаарыг харуулна', () => {
    const bad = ['2025-02-29,income,x,1,','2025-09-09,x,x,1,','2025-09-09,expense,,1,',
      '2025-09-09,income,А,-2,','x','x','2025-09-09,income,А,1,"дутуу'];
    const r = readFinance(fixture({'finance/ledger.csv':header+bad.join('\r\n')}));
    expect(r.ledger.bad).toBe(7);
    expect(r.ledger.badLines.map(b => b.line)).toEqual([2,3,4,5,6]);
  });
  it('мөр болон файлын хязгаарыг мэдээлнэ', () => {
    const r = readFinance(fixture({'finance/ledger.csv':header+'2025-09-02,expense,Б,2,\n'.repeat(20001)}));
    expect(r.ledger).toMatchObject({rows:20000,bad:1});
    expect(r.recent).toHaveLength(10);
    const big = readFinance(fixture({'finance/ledger.csv':'x'.repeat(2*1024*1024+1)}));
    expect(big.ledger.badLines[0]?.why).toContain('2 МБ');
  });
  it('сарын хил компьютерын цагийн бүсээр: Улаанбаатарт өмнөх өдрийн 16:00 UTC', () => {
    expect(monthBounds(new Date('2025-09-30T17:00:00.000Z'))).toEqual({
      ym: '2025-10', fromIso: '2025-09-30T16:00:00.000Z', toIso: '2025-10-31T16:00:00.000Z',
    });
    expect(monthBounds(new Date('2025-09-30T15:59:59.999Z'))).toEqual({
      ym: '2025-09', fromIso: '2025-08-31T16:00:00.000Z', toIso: '2025-09-30T16:00:00.000Z',
    });
    expect(monthBounds(new Date('2025-12-15T00:00:00.000Z')).toIso).toBe('2025-12-31T16:00:00.000Z');
  });
});

describe('бодит db зардал', () => {
  let db: ReturnType<typeof openDb>;
  let dbDir = '';
  beforeAll(() => {
    dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'finance-db-'));
    db = openDb(path.join(dbDir, 'test.db'));
  });

  afterAll(() => {
    db.close();
    try { fs.rmSync(dbDir, { recursive: true, force: true }); } catch {  }
  });

  const add = (department: string, cost: number | null, createdAt: string, parentId?: number) => {
    const t = createTask({ title: 'тест', department, agentId: 'agent-x', reason: 'тест', parentId });
    setStatus(t.id, 'DONE', cost === null ? {} : { cost_usd: cost });
    db.prepare('UPDATE tasks SET created_at = ? WHERE id = ?').run(createdAt, t.id);
    return t.id;
  };

  it('энэ сарын зардал гэр гэрээр, их → бага; сарын хил, өртөггүй, эцэг даалгаврыг тоолохгүй', () => {
    add('engineering', 1.5, '2025-09-15T03:00:00.000Z');
    add('engineering', 0.5, '2025-08-31T16:00:00.000Z');
    add('engineering', 100, '2025-08-31T15:59:59.999Z');
    add('finance', 3, '2025-09-20T00:00:00.000Z');
    add('finance', 100, '2025-09-30T16:00:00.000Z');
    add('design', null, '2025-09-10T00:00:00.000Z');
    const parent = add('security', 7, '2025-09-12T00:00:00.000Z');
    add('security', 3, '2025-09-12T00:00:00.000Z', parent);
    add('security', 4, '2025-09-12T00:00:00.000Z', parent);

    const r = readFinance({
      folder: path.join(dbDir, 'finance'), config: loadConfig().finance, now: NOW,
    });
    expect(r.city.byDepartment).toEqual([
      { id: 'security', usd: 7, tasks:2 },
      { id: 'finance', usd: 3, tasks:1 },
      { id: 'engineering', usd: 2, tasks:2 },
    ]);
    expect(r.city.monthUsd).toBe(12);
  });

  it('spend(): аравтын эцэг даалгаврыг нийлбэрт давхар тоолохгүй', () => {
    const before = spend().total;
    const today = new Date().toISOString();
    const parent = add('security', 5, today);
    add('security', 2, today, parent);
    add('security', 3, today, parent);
    expect(spend().total - before).toBeCloseTo(5);
  });
});

describe('totalCost — төлөвлөх + хэрэгжүүлэх шат', () => {
  it('хоёуланг нэмнэ, нэг нь алга бол нөгөөг нь, хоёулаа алга бол null', () => {
    expect(totalCost(0.0879, 0.1)).toBeCloseTo(0.1879);
    expect(totalCost(null, 0.1)).toBe(0.1);
    expect(totalCost(0.05, null)).toBe(0.05);
    expect(totalCost(null, undefined)).toBeNull();
  });
});
