/* Сүүлийн даалгаврууд */
import { toHash } from '../state/route.js';
import { useCity } from '../state/useCity.js';
import { useRun } from '../state/useRun.js';
import { State } from '../ui/State.js';
import { firstLine } from '../ui/format.js';
import { isAudit } from './order.js';

export const EMPTY_BOOK = 'Хөх дэвтэр хоосон байна. Зарлиг буулгамагц энд бичигдэнэ.';

export function RecentCard() {
  const { tasks, loaded } = useCity();
  const { open, openId } = useRun();
  return (
    <section className="card recent" aria-labelledby="recent-h">
      <div className="card-head">
        <h2 id="recent-h" className="card-title">Даалгавар</h2>
        {tasks.length > 0 && <a className="link" href={toHash('tasks')} aria-label="Бүх даалгаврыг харах">Бүгд</a>}
      </div>
      {loaded && !tasks.length && <p className="note">{EMPTY_BOOK}</p>}
      {tasks.filter((t) => !isAudit(t)).slice(0, 5).map((t) => (
        <button className={`task-row${openId === t.id ? ' on' : ''}`} key={t.id} onClick={() => open(t.id)} title={t.title}>
          <span className="t">{firstLine(t.title)}</span>
          <State of={t.status} />
        </button>
      ))}
    </section>
  );
}
