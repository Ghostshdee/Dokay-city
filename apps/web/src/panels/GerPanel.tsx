/* Гэрийн самбар: юу хариуцдаг, юу хийдэггүй, дотор нь хэн байгаа. Бүгд departments.json, agents.json-оос. */
import { useEffect, useState } from 'react';
import { AgentCard } from '../agents/AgentCard.js';
import { get } from '../api/client.js';
import type { Department, DeptBoard } from '../api/types.js';
import { go } from '../state/route.js';
import { useCity } from '../state/useCity.js';
import { useOrder } from '../state/useOrder.js';
import { SectionLinks } from '../ui/SectionLinks.js';
import { usd } from '../ui/format.js';
import { GuardPath } from './GuardPath.js';

type Props = { dept: Department; inside: boolean; onPick: (id: string) => void; onClose: () => void };

export function GerPanel({ dept, inside, onPick, onClose }: Props) {
  const { city, agents, agentOf, deptOf, tasks } = useCity();
  const { prepare } = useOrder();
  const [stats, setStats] = useState<DeptBoard['stats'] | null>(null);
  const mine = agents.filter((a) => a.department === dept.id);

  /* Ажил эхлэх, дуусах бүрд тоог шинэчилнэ */
  const changes = tasks.filter((t) => t.department === dept.id).map((t) => `${t.id}${t.status}`).join();
  useEffect(() => {
    const ctl = new AbortController();
    setStats(null);
    get<DeptBoard>(`departments/${dept.id}`, ctl.signal).then((b) => setStats(b.stats)).catch(() => {});
    return () => ctl.abort();
  }, [dept.id, changes]);

  return (
    <section className="ger-panel" style={{ ['--dept' as string]: dept.color }} aria-labelledby="ger-h">
      <div className="panel-head">
        <h2 id="ger-h">{dept.building}</h2>
        <button className="x" onClick={onClose} aria-label="Гэрийн самбарыг хаах">✕</button>
      </div>
      <p className="ger-sub">{dept.nameMn} · {mine.length} агент</p>
      <p className="ger-duty">{dept.duty}</p>
      {!inside && <button className="btn btn-ghost" onClick={() => go('home', dept.id)}>Гэрт орох</button>}

      {!!dept.does?.length && (
        <>
          <h3>Хийдэг</h3>
          <ul className="does">{dept.does.map((s) => <li key={s}>{s}</li>)}</ul>
        </>
      )}
      {!!dept.doesNot?.length && (
        <>
          <h3>Хийдэггүй</h3>
          <ul className="does not">
            {dept.doesNot.map(({ text, to }) => {
              const other = deptOf(to);
              return (
                <li key={text}>
                  {text}{other && <> <button className="link" onClick={() => onPick(other.id)}>→ {other.building}</button></>}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {!!dept.examples?.length && (
        <>
          <h3>Жишээ зарлиг</h3>
          {dept.examples.map((text) => (
            <button className="sample" key={text} onClick={() => prepare({ title: text, agentId: '', aravtId: '' })}>{text}</button>
          ))}
        </>
      )}
      {agentOf(city.auditor)?.department === dept.id && <GuardPath />}

      <h3>Агентууд</h3>
      <div className="agents">{mine.map((a) => <AgentCard key={a.id} agent={a} />)}</div>

      {dept.origin && (
        <>
          <h3>Номын эх</h3>
          <p>{dept.origin.text} <SectionLinks sections={dept.origin.sections} /></p>
        </>
      )}
      {!!stats?.total && <p className="note">Даалгавар {stats.total} · дууссан {stats.done} · {usd(stats.costUsd)}</p>}
    </section>
  );
}
