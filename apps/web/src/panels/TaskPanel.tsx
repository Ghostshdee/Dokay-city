/* Нээлттэй даалгавар: явц, төлөвлөгөөний зөвшөөрөл, хариу, бодит өөрчлөлт, түүх. */
import { useState } from 'react';
import { useCity } from '../state/useCity.js';
import { useRun } from '../state/useRun.js';
import { NoteText } from '../ui/NoteText.js';
import { State } from '../ui/State.js';
import { duration, firstLine, hm, usd, when, withoutPlan } from '../ui/format.js';
import { RelayForm } from './RelayForm.js';
import { TaskApproval } from './TaskApproval.js';
import { TaskStream } from './TaskStream.js';
import { eventText } from './events.js';

export function TaskPanel() {
  const { city, agentOf } = useCity();
  const run = useRun();
  const [file, setFile] = useState<{ id: number; path: string } | null>(null);
  const { detail, openId, streams } = run;
  const stream = openId === null ? undefined : streams[openId];
  const nameOf = (id: string) => agentOf(id)?.mnName ?? agentOf(id)?.name ?? id;

  const head = (
    <div className="panel-head">
      <h2>Даалгавар{openId !== null && ` #${openId}`}</h2>
      <button className="x" onClick={run.close} aria-label="Даалгаврын самбарыг хаах">✕</button>
    </div>
  );
  if (!detail) return <section className="task-panel">{head}<p className="note" role="status">{run.error ?? 'Ачаалж байна…'}</p></section>;

  const { task, plan, applied, relay, members } = detail;
  const running = detail.summary.running || !!stream?.active;
  const links = [...relay.chain, ...relay.next];
  const meta = [
    task.started_at && when(task.started_at),
    duration(detail.summary.durationMs),
    task.engine === 'demo' ? 'жишээ горим' : task.cost_usd ? usd(task.cost_usd) : '',
    task.attempt > 1 && `${task.attempt}-р оролдлого`,
  ].filter(Boolean).join(' · ');
  const history = detail.events.flatMap((e) => {
    const text = eventText(e, nameOf, city.auditor ? nameOf(city.auditor) : 'Нягтлагч');
    return text ? [{ ...e, text }] : [];
  });

  return (
    <section className="task-panel">
      {head}
      <p className="task-title">{firstLine(task.title)}</p>
      <p className="note">{nameOf(task.agent_id)} · {task.routing_reason}</p>
      <p><State of={task.status} /> <span className="note">{meta}</span></p>
      {run.error && <p className="err" role="alert">{run.error}</p>}
      {task.title.includes('\n') && <details><summary>Зарлигийн бүтэн бичвэр</summary><p className="pre">{task.title}</p></details>}

      {links.length > 1 && (
        <nav className="relay-chain" aria-label="Өртөөний гинж">
          {links.map((l) => (
            <button key={l.id} className="link" aria-current={l.id === task.id || undefined} title={l.title} onClick={() => run.open(l.id)}>
              #{l.id} {nameOf(l.agentId)}
            </button>
          ))}
        </nav>
      )}

      {task.parent_id && <button className="link" onClick={() => run.open(task.parent_id!)}>← Аравтын даалгавар #{task.parent_id}</button>}
      {members.length > 0 && (
        <section aria-labelledby="members-h">
          <h3 id="members-h">Аравтын гишүүд</h3>
          {members.map((m) => (
            <button className="task-row" key={m.id} onClick={() => run.open(m.id)}><span className="t">{nameOf(m.agentId)}</span><State of={m.status} /></button>
          ))}
        </section>
      )}

      {stream && <TaskStream key={`stream-${task.id}`} stream={stream} />}
      {plan && task.status === 'APPROVAL' && <TaskApproval detail={detail} busy={running} />}
      {task.error && <p className="err pre">{task.error}</p>}
      {task.output && (
        <section className="answer" aria-labelledby="answer-h">
          <h3 id="answer-h">{task.status === 'APPROVAL' ? 'Агентын тайлбар' : 'Хариу'}</h3>
          <NoteText text={withoutPlan(task.output)} />
        </section>
      )}
      {applied && (
        <section className="approval done">
          <h3>Бодитоор өөрчлөгдсөн</h3>
          {applied.changed.length === 0 && <p>Нэг ч файл өөрчлөгдөөгүй.</p>}
          <ul className="changes">{applied.changed.map((f) => <li key={f}><code>{f}</code></li>)}</ul>
          {applied.unexpected.length > 0 && <p className="err">Төлөвлөгөөнд байгаагүй файл өөрчлөгдсөн: {applied.unexpected.join(', ')}</p>}
        </section>
      )}

      <div className="actions">
        {running
          ? <button className="btn btn-ghost" onClick={() => run.cancel(task.id)}>Зогсоох</button>
          : !task.parent_id && <button className="btn btn-ghost" onClick={() => run.retry(task.id)}>{task.status === 'READY' ? 'Ажиллуулах' : 'Дахин ажиллуулах'}</button>}
        {!running && task.status !== 'READY' && city.policy.write && (
          <button className="btn btn-ghost" onClick={async () => { const path = await run.report(task.id); if (path) setFile({ id: task.id, path }); }}>Тайлан бичих</button>
        )}
        {!running && !task.parent_id && (
          <button className="btn btn-ghost" onClick={() => run.archive(task.id, !task.archived)}>{task.archived ? 'Архиваас гаргах' : 'Архивлах'}</button>
        )}
      </div>
      {file?.id === task.id && <p className="note">Тайлан: {file.path}</p>}
      {!relay.block && !running && <RelayForm key={`relay-${task.id}`} task={task} />}

      {history.length > 0 && (
        <details className="history">
          <summary>Түүх ({history.length})</summary>
          <ol>{history.map((e) => <li key={e.id}><time>{hm(e.at)}</time> {e.text}</li>)}</ol>
        </details>
      )}
    </section>
  );
}
