/* Сар бүрийн орлого, зарлагын багана. Хулгана эсвэл Tab-аар очиход тоо нь гарна; бүх тоо хүснэгтэд мөн бий. */
import { compact, money } from '../ui/format.js';

export type Month = { key: string; income: number; expense: number; net: number };

/** Тэнхлэгийн дээд утга: хамгийн өндөр баганаас дээш хамгийн ойрын тэгш тоо */
export function niceMax(n: number): number {
  if (n <= 0) return 1;
  const size = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 3, 4, 5, 6, 8, 10].find((k) => k * size >= n)! * size;
}

const monthMn = (key: string) => `${key.slice(0, 4)} оны ${Number(key.slice(5))}-р сар`;

export function MonthChart({ months, currency }: { months: Month[]; currency: string }) {
  const max = niceMax(Math.max(...months.map((m) => Math.max(m.income, m.expense))));
  const height = (n: number) => `${(n / max) * 100}%`;
  return (
    <>
      <p className="legend"><i className="income" />Орлого<i className="expense" />Зарлага</p>
      <div className="chart">
        <div className="chart-axis" aria-hidden="true">{[max, max / 2, 0].map((n) => <span key={n}>{compact(n)}</span>)}</div>
        <ol className="chart-plot">
          {months.map((m) => (
            <li key={m.key} tabIndex={0} aria-label={`${monthMn(m.key)}: орлого ${money(m.income, currency)}, зарлага ${money(m.expense, currency)}`}>
              <span className="bars"><i className="income" style={{ height: height(m.income) }} /><i className="expense" style={{ height: height(m.expense) }} /></span>
              <small>{Number(m.key.slice(5))}</small>
              <span className="tip" aria-hidden="true">
                <small>{monthMn(m.key)}</small>
                <span><i className="income" /><b>{money(m.income, currency)}</b> орлого</span>
                <span><i className="expense" /><b>{money(m.expense, currency)}</b> зарлага</span>
                <span><i /><b>{money(m.net, currency)}</b> үлдэгдэл</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <details>
        <summary>Хүснэгтээр харах</summary>
        <div className="scroll" tabIndex={0} role="region" aria-label="Сарын дүн">
          <table>
            <thead><tr><th scope="col">Сар</th><th scope="col">Орлого</th><th scope="col">Зарлага</th><th scope="col">Үлдэгдэл</th></tr></thead>
            <tbody>
              {[...months].reverse().map((m) => (
                <tr key={m.key}><th scope="row">{m.key}</th><td>{money(m.income, currency)}</td><td>{money(m.expense, currency)}</td><td>{money(m.net, currency)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
