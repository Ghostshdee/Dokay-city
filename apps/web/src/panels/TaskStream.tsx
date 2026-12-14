/* Ажлын явц мөр мөрөөр. Ажиллаж байхад өөрөө нээлттэй, дуусахад эвхэгдэнэ;
   хүн өөрөө нээж хаасан бол тэр чигээрээ үлдэнэ. */
import { useEffect, useRef, useState } from 'react';
import type { StreamEvent } from '../api/types.js';
import { STATE_MN, type AgentState } from '../agents/agent-state.js';
import { VERBS } from '../city/live.js';
import { useCity } from '../state/useCity.js';
import type { Stream } from '../state/useRun.js';
import { clip, usd } from '../ui/format.js';
import { VERDICT } from './events.js';

const stateMn = (s: string) => STATE_MN[s as AgentState] ?? (s === 'CANCELLED' ? 'зогссон' : s.toLowerCase());

function Line({ event, who, auditor }: { event: StreamEvent; who?: string; auditor: string }) {
  switch (event.kind) {
    case 'state': return <><span className="k">төлөв</span><span>{stateMn(event.state)}</span></>;
    case 'text': return <><span className="k">{who ?? 'бичвэр'}</span><span>{clip(event.text, 300)}</span></>;
    case 'tool': return <><span className="k">{who ?? 'алхам'}</span><span className="tool">{VERBS[event.tool] ?? event.tool}{event.detail ? ` · ${event.detail}` : ''}</span></>;
    case 'error': return <><span className="k">{who ?? 'алдаа'}</span><span className="err">{event.message}</span></>;
    case 'cancelled': return <><span className="k">зогссон</span><span>Та зогсоосон</span></>;
    case 'approval': return <><span className="k">төлөвлөгөө</span><span className="gold">{event.plan.changes.length} файл. Зөвшөөрөл хүлээж байна</span></>;
    case 'audit': return (
      <>
        <span className="k">манаа</span>
        <span className={event.verdict === 'APPROVE' ? 'gold' : 'err'}>
          {auditor} {event.stage === 'plan' ? 'төлөвлөгөөг' : 'өөрчлөлтийг'} {VERDICT[event.verdict] ?? event.verdict}{event.reason && `: ${event.reason}`}
        </span>
      </>
    );
    case 'result': return <><span className="k">{who ?? 'дүн'}</span><span className={event.ok ? undefined : 'err'}>{event.ok ? 'дууслаа' : 'алдаатай'}{event.costUsd ? ` · ${usd(event.costUsd)}` : ''}</span></>;
    case 'done': return null;
  }
}

/** Төлөв нь өмнөхтэйгээ ижил мөр, аравтын гишүүдийн төлөв давхар мэдээлэл тул харуулахгүй */
export function visible(events: readonly StreamEvent[]): StreamEvent[] {
  let last = '';
  return events.filter((e) => {
    if (e.kind === 'done') return false;
    if (e.kind !== 'state') return true;
    const fresh = !e.agent && e.state !== last;
    last = e.state;
    return fresh;
  });
}

export function TaskStream({ stream }: { stream: Stream }) {
  const { city, agentOf } = useCity();
  const [touched, setTouched] = useState<boolean | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const open = touched ?? stream.active;
  const steps = stream.events.filter((e) => e.kind === 'tool').length;

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [stream.events.length, open]);

  return (
    <section className="stream-box">
      <button className="fold-head" onClick={() => setTouched(!open)} aria-expanded={open} aria-controls="stream-body">
        <span className={`chev${open ? ' open' : ''}`} aria-hidden="true">▸</span>
        <span className="fold-title">Явц</span>
        <span className="fold-state">{stream.active ? stateMn(stream.state) : `${steps} алхам`}</span>
      </button>
      {open && (
        <div className="stream" id="stream-body" ref={box} role="log" aria-label="Явц" tabIndex={0}>
          {visible(stream.events).map((event, i) => (
            <div className="line" key={i}><Line event={event} who={agentOf(event.agent)?.mnName} auditor={agentOf(city.auditor)?.mnName ?? 'Нягтлагч'} /></div>
          ))}
        </div>
      )}
    </section>
  );
}
