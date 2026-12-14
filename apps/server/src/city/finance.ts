import fs from 'node:fs';
import path from 'node:path';
import { createAccess, type Access } from '../core/permissions.js';
import { costByDepartment, spend } from '../core/db.js';
import type { FinanceConfig } from '../core/config.js';

type Row = { date: string; type: 'income'|'expense'; category: string; amount: number; note: string };
type Issue = { line: number; why: string };

/** Энэ сарын хил, компьютерын өөрийнх нь цагийн бүсээр */
export function monthBounds(now: Date) {
  const start = (i: number) => new Date(now.getFullYear(),now.getMonth()+i,1).toISOString();
  return { ym: `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`, fromIso:start(0), toIso:start(1) };
}

function amountOf(s: string) {
  if (!/^(?:\d+|\d{1,3}(?:[ ,\u00a0]\d{3})+)(?:\.\d+)?$/.test(s)) return NaN;
  const n = Number(s.replace(/[ ,\u00a0]/g,''));
  return n <= Number.MAX_SAFE_INTEGER ? n : NaN;
}

// Хашилт доторх шинэ мөрийг хадгалж, алдаанд эхэлсэн мөрийн дугаарыг өгнө.
function* records(raw: string) {
  const text = raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n') + '\n';
  const sep = text.split('\n',1)[0]!.includes(';') ? ';' : ',';
  let line = 1, start = 1, quoted = false, closed = false, invalid = false;
  let cells: string[] = [], value = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === '\n') line++;
    if (quoted) {
      if (c !== '"') value += c;
      else if (text[i+1] === '"') { value += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === sep || c === '\n') {
      cells.push(value.trim());
      value = '';
      closed = false;
      if (c === '\n') {
        if (cells.length > 1 || cells[0] || invalid) yield { cells,line:start,invalid };
        cells = [];
        invalid = false;
        start = line;
      }
    } else if (c === '"' && !value.trim() && !closed) quoted = true;
    else {
      if (c === '"' || (closed && c.trim())) invalid = true;
      value += c;
    }
  }
  if (quoted) yield { cells,line:start,invalid:true };
}

function csv(file: string, folder: string, access: Access, header: string, accept: (fields: string[]) => string | void) {
  const info = { found:false,rows:0,bad:0,badLines:[] as Issue[] };
  function issue(line: number, why: string) {
    info.bad++;
    if (info.badLines.length < 5) info.badLines.push({ line,why });
  }
  const full = path.resolve(folder,file);
  if (!access.allowed(full,'read',folder)) return info;
  try {
    const stat = fs.statSync(full,{throwIfNoEntry:false});
    if (!stat?.isFile()) return info;
    info.found = true;
    if (stat.size > 2 * 1024 * 1024) issue(1,'Файл 2 МБ-аас том байна.');
    else {
      let count = 0;
      const width = header.split(',').length;
      for (const {cells,line,invalid} of records(fs.readFileSync(full,'utf8'))) {
        if (!count && !invalid && cells.join(',').toLowerCase() === header && cells.length === width) {
          count++;
          continue;
        }
        if (count++ > 20000) { issue(line,'20000 мөрийн хязгаараас хэтэрсэн.'); continue; }
        const why = invalid ? 'Хашилт буруу.' : cells.length !== width ? 'Баганын тоо зөрсөн.' : accept(cells);
        if (why) issue(line,why);
        else info.rows++;
      }
    }
  } catch { issue(1,'Файлыг уншиж чадсангүй.'); }
  return info;
}

export function readFinance({folder,config,access = createAccess(folder),now = new Date()}: {
  folder: string; config: FinanceConfig; access?: Access; now?: Date;
}) {
  const {ym,fromIso,toIso} = monthBounds(now);
  const months = Array.from({length:config.months},(_,i) => {
    const key = new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5)-config.months+i,1)).toISOString().slice(0,7);
    return { key,income:0,expense:0,net:0 };
  });
  const totals = new Map(months.map(m => [m.key,m]));
  const spent = new Map<string,number>(), budgets = new Map<string,number>();
  const rows: Row[] = [];
  const ledger = csv(config.files.ledger,folder,access,'date,type,category,amount,note',fields => {
    const [date = '',kind = '',category = '',raw = '',note = ''] = fields;
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10) !== date) return 'Огноо буруу.';
    const type = kind.toLowerCase().replace(/^орлого$/,'income').replace(/^зарлага$/,'expense');
    if (type !== 'income' && type !== 'expense') return 'Орлого эсвэл зарлага гэж бичнэ үү.';
    if (!category) return 'Ангилал дутуу.';
    const amount = amountOf(raw);
    if (!Number.isFinite(amount)) return 'Дүн буруу.';
    rows.push({date,type,category,amount,note});
    const m = totals.get(date.slice(0,7));
    if (!m) return;
    m[type] += amount;
    m.net = m.income - m.expense;
    if (m.key === ym && type === 'expense') spent.set(category,(spent.get(category) ?? 0)+amount);
  });
  const budget = csv(config.files.budget,folder,access,'category,monthly',([name,raw]) => {
    const amount = amountOf(raw ?? '');
    if (!name || !Number.isFinite(amount) || budgets.has(name)) return 'Төсвийн ангилал эсвэл дүн буруу.';
    budgets.set(name,amount);
  });
  const categories = [...new Set([...spent.keys(),...budgets.keys()])]
    .map(name => ({ name,spent:spent.get(name) ?? 0,budget:budgets.get(name) ?? null }))
    .sort((a,b) => b.spent-a.spent || a.name.localeCompare(b.name));
  const recent = rows.reverse().sort((a,b) => b.date.localeCompare(a.date)).slice(0,10);
  const subscriptions = config.subscriptions.filter(s => s.since <= ym);
  const fixedUsd = subscriptions.reduce((sum,s) => sum+s.usdPerMonth,0);
  const byDepartment = costByDepartment(fromIso,toIso);
  const monthUsd = byDepartment.reduce((sum,d) => sum+d.usd,0);
  const tasks = byDepartment.reduce((sum,d) => sum+d.tasks,0);
  return { currency:config.currency,ledger,...(budget.bad ? {budget} : {}),month:months.at(-1)!,months,categories,recent,
    city:{ monthUsd,totalUsd:spend().total,tasks,byDepartment,subscriptions,fixedUsd } };
}
