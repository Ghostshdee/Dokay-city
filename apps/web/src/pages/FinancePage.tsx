/* Санхүү: ажлын хавтасны CSV файлаас орлого, зарлага, төсвийг нэгтгэнэ. Тооцоог сервер хийнэ. */
import { useEffect, useState } from 'react';
import { get } from '../api/client.js';
import { useCity } from '../state/useCity.js';
import { useOrder } from '../state/useOrder.js';
import { money, usd } from '../ui/format.js';
import { MonthChart, type Month } from './MonthChart.js';

type Check = { found: boolean; rows: number; bad: number; badLines: { line: number; why: string }[] };
export type Finance = {
  currency: string; file: string;
  ledger: Check; budget?: Check;
  month: Month; months: Month[];
  categories: { name: string; spent: number; budget: number | null }[];
  recent: { date: string; type: 'income' | 'expense'; category: string; amount: number; note: string }[];
  city: {
    monthUsd: number; totalUsd: number; tasks: number; fixedUsd: number;
    byDepartment: { id: string; usd: number; tasks: number }[];
    subscriptions: { name: string; usdPerMonth: number; since: string }[];
  };
};

const SAMPLE = `date,type,category,amount,note
2026-01-05,орлого,Борлуулалт,450000,Эхний өдөр
2026-01-06,зарлага,Бараа,120000,"Цай, сүү"`;

function Empty({ file }: { file: string }) {
  const { departments } = useCity();
  const { prepare } = useOrder();
  const examples = departments.find((d) => d.look === 'steward')?.examples ?? [];
  return (
    <section className="board">
      <h2>Бүртгэл хоосон</h2>
      <p>Ажлын хавтасны <code>{file}</code> файлд орлого, зарлагаа бичээрэй. Мөр бүр нэг гүйлгээ:</p>
      <pre className="md-code" tabIndex={0}><code>{SAMPLE}</code></pre>
      {examples.length > 0 && <p>Эсвэл агентаар хийлгээрэй:</p>}
      {examples.map((text) => <button className="sample" key={text} onClick={() => prepare({ title: text })}>{text}</button>)}
    </section>
  );
}

function Bad({ check, what }: { check?: Check; what: string }) {
  if (!check?.bad) return null;
  return (
    <p className="board err" role="alert">
      {what}: {check.bad} мөрийг уншиж чадсангүй, дүнд ороогүй. {check.badLines.map((b) => `${b.line}-р мөр: ${b.why}`).join(' ')}
    </p>
  );
}

function CityCost({ city }: { city: Finance['city'] }) {
  const { deptOf } = useCity();
  if (!city.totalUsd && !city.subscriptions.length) return <p className="note">Хот одоогоор зардал гаргаагүй. Жишээ горимд зардал гардаггүй.</p>;
  return (
    <ul className="amounts">
      {city.byDepartment.map((d) => <li key={d.id}><span>{deptOf(d.id)?.building ?? d.id}, {d.tasks} ажил</span><b>{usd(d.usd)}</b></li>)}
      {city.subscriptions.map((s) => <li key={s.name}><span>{s.name}, сар бүр</span><b>{usd(s.usdPerMonth)}</b></li>)}
      <li><span>Энэ сар нийт</span><b>{usd(city.monthUsd + city.fixedUsd)}</b></li>
    </ul>
  );
}

export function FinancePage() {
  const [data, setData] = useState<Finance | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { get<Finance>('finance').then(setData).catch((e: Error) => setError(e.message)); }, []);

  const cash = (n: number) => money(n, data!.currency);
  return (
    <div className="finance">
      <h1>Санхүү</h1>
      <p className="page-sub">Таны бичсэн бүртгэлийг нэгтгэж харуулна. Санхүүгийн зөвлөгөө биш.</p>
      {error && <p className="err" role="alert">{error}</p>}
      {data && (
        <>
          <Bad check={data.ledger} what="Бүртгэл" />
          <Bad check={data.budget} what="Төсөв" />
          {data.ledger.rows === 0 ? <Empty file={data.file} /> : (
            <>
              <dl className="totals">
                {([['Энэ сарын орлого', data.month.income], ['Энэ сарын зарлага', data.month.expense], ['Үлдэгдэл', data.month.net]] as const).map(([label, n]) => (
                  <div className="board" key={label}><dt>{label}</dt><dd>{cash(n)}</dd></div>
                ))}
              </dl>
              <section className="board">
                <h2>Сүүлийн {data.months.length} сар</h2>
                <MonthChart months={data.months} currency={data.currency} />
              </section>
              <section className="board">
                <h2>Энэ сарын зарлага, ангиллаар</h2>
                {data.categories.length === 0 && <p className="note">Энэ сард зарлага бичээгүй байна.</p>}
                <ul className="categories">
                  {data.categories.map((c) => {
                    const over = c.budget !== null && c.spent > c.budget;
                    const full = Math.max(...data.categories.map((x) => Math.max(x.spent, x.budget ?? 0)));
                    return (
                      <li key={c.name} className={over ? 'over' : undefined}>
                        <span>{c.name}</span><b>{cash(c.spent)}</b>
                        <div className="meter"><i style={{ width: `${(c.spent / full) * 100}%` }} />{c.budget !== null && <u style={{ left: `${(c.budget / full) * 100}%` }} />}</div>
                        <small>{c.budget === null ? 'Төсөв тавиагүй' : over ? `⚠ Төсвөөс ${cash(c.spent - c.budget)} хэтэрсэн (төсөв ${cash(c.budget)})` : `Төсвөөс ${cash(c.budget - c.spent)} үлдсэн`}</small>
                      </li>
                    );
                  })}
                </ul>
              </section>
              <section className="board">
                <h2>Сүүлийн гүйлгээ</h2>
                <ul className="amounts">
                  {data.recent.map((r, i) => (
                    <li key={i}><span>{r.date} · {r.category}{r.note && <small> {r.note}</small>}</span><b>{r.type === 'income' ? '+' : '−'}{cash(r.amount)}</b></li>
                  ))}
                </ul>
              </section>
            </>
          )}
          <section className="board">
            <h2>Хотын өөрийн зардал</h2>
            <CityCost city={data.city} />
          </section>
        </>
      )}
    </div>
  );
}
