/* Хөх дэвтэр: хотод хийсэн бүх даалгавар */
import { EMPTY_BOOK } from '../panels/RecentCard.js';
import { useCity } from '../state/useCity.js';
import { useRun } from '../state/useRun.js';
import { State } from '../ui/State.js';
import { firstLine, usd, when } from '../ui/format.js';

export function TasksPage() {
  const { tasks, loaded, archived, showArchived, agentOf, deptOf } = useCity();
  const { open, openId } = useRun();
  return (
    <>
      <h1>Даалгавар</h1>
      <p className="page-sub">Хотын Хөх дэвтэр. Сүүлийн 50 зарлиг, хариуны хамт.</p>
      <label className="check"><input type="checkbox" checked={archived} onChange={(e) => showArchived(e.target.checked)} /> Архивласныг харуулах</label>
      {loaded && !tasks.length && <p className="board">{EMPTY_BOOK}</p>}
      <div className="task-list">
        {tasks.map((t) => (
          <button className={`task-row wide${openId === t.id ? ' on' : ''}${t.archived ? ' old' : ''}`} key={t.id} onClick={() => open(t.id)}>
            <span className="t">{firstLine(t.title)}</span>
            <small>#{t.id} · {deptOf(t.department)?.building ?? t.department} · {agentOf(t.agent_id)?.mnName ?? t.agent_id} · {when(t.created_at)}{t.cost_usd ? ` · ${usd(t.cost_usd)}` : ''}</small>
            <State of={t.status} />
          </button>
        ))}
      </div>
    </>
  );
}
