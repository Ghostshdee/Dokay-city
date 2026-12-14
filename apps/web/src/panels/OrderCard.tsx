/* Зарлиг буулгах самбар. Эхний удаад жишээ санал болгож, дараа нь ажлын явцыг яриа болгон харуулна. */
import { useEffect, useRef, type FormEvent } from 'react';
import { AgentSelect } from '../agents/AgentSelect.js';
import { Commander } from '../city/Commander.js';
import { useCity } from '../state/useCity.js';
import { useOrder } from '../state/useOrder.js';
import { useRun } from '../state/useRun.js';
import { hm, plain } from '../ui/format.js';
import { suggestions, talk } from './order.js';

export function OrderCard() {
  const { city, departments, tasks, loaded, units, chat, activity, agentOf, deptOf } = useCity();
  const { title, setTitle, agentId, setAgentId, aravtId, setAravtId, input, prepare } = useOrder();
  const { submit, submitTeam, open, error } = useRun();
  const log = useRef<HTMLDivElement>(null);

  const { owner, commander } = city;
  const busy = tasks.some((t) => t.status === 'IN_PROGRESS');
  const fresh = loaded && !tasks.length && !chat.length;
  const lines = chat.length ? [] : talk(tasks);
  const aravts = units?.aravts.filter((a) => a.ready > 1) ?? [];
  const team = aravts.find((a) => a.id === aravtId);

  const size = chat.length + lines.map((l) => l.text).join().length;
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [size]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const text = title.trim();
    if (!text || !await (aravtId ? submitTeam(text, aravtId) : submit(text, agentId))) return;
    setTitle('');
    input.current?.blur();      /* утасны гарыг хааж, явцыг харуулна */
  };

  return (
    <section className="card order" aria-labelledby="order-h">
      <h2 id="order-h" className="card-title">Зарлиг буулгах</h2>
      <div className="z-body">
        <svg className="speaker-avatar" viewBox="-3 -20 20 39" role="img" aria-label={`${commander.name}. ${commander.title}`}>
          <Commander busy={busy} state={activity?.state} />
        </svg>
        <div className="z-chat" ref={log} role="log" aria-label="Зарлиг, хариу" tabIndex={0}>
          {fresh && (
            <>
              <p className="z-line"><b>{commander.name}</b> {owner.title}, хот бэлэн боллоо. Юунаас эхлэх вэ?</p>
              <div className="samples">
                {suggestions(departments).map(({ dept, text }) => (
                  <button className="sample" key={dept.id} style={{ ['--dept' as string]: dept.color }} onClick={() => prepare({ title: text })}>
                    <b>{dept.building}</b> {text}
                  </button>
                ))}
              </div>
            </>
          )}
          {chat.map((l, i) => (
            <p className={`z-line${l.role === 'khan' ? ' mine' : ''}`} key={`${l.at}-${i}`}>
              <b>{l.role === 'khan' ? owner.title : commander.name} {hm(l.at)}</b> {plain(l.text)}
            </p>
          ))}
          {lines.map((l) => (l.mine ? (
            <p className="z-line mine" key={l.key}><b>{owner.title}</b> «{l.text}»</p>
          ) : (
            <p className="z-line" key={l.key}>
              <b>{agentOf(l.agentId)?.mnName ?? l.agentId}</b> <button className="link" onClick={() => open(l.id)}>{l.text}</button>
            </p>
          )))}
        </div>
      </div>
      {error && <p className="speech" role="alert">{error}</p>}
      <form className="composer" onSubmit={send}>
        <div className="composer-input">
          <input ref={input} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={8000} placeholder="Юу хийлгэх вэ?" aria-label="Зарлиг" />
          <button className="send" disabled={!title.trim()} aria-label="Зарлиг буулгах">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
          </button>
        </div>
        <div className="composer-row">
          <AgentSelect value={agentId} onChange={setAgentId} label="Хэн хийх вэ" />
          {aravts.length > 0 && (
            <select className="pick" value={aravtId} onChange={(e) => setAravtId(e.target.value)} aria-label="Аравтаар хийлгэх">
              <option value="">Нэг агентаар</option>
              {aravts.map((a) => <option key={a.id} value={a.id}>{deptOf(a.department)?.building}: {a.ready} агент зэрэг</option>)}
            </select>
          )}
        </div>
        {team && <p className="note">{team.ready} агент ажиллана, зардал {team.ready} дахин.</p>}
      </form>
    </section>
  );
}
