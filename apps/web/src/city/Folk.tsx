/* Хотын хүмүүс. Бүх хөдөлгөөн хөтөч дотор л явагдана — AI дуудагдахгүй, зардал гарахгүй. */
import type { ReactNode } from 'react';
import { PixelAgent } from '../agents/PixelAgent.js';
import type { AgentState } from '../agents/agent-state.js';
import type { Activity, Agent, Department, Task } from '../api/types.js';
import { FELT, GOLD, GOLD_SOFT, WOOD_DARK } from './Ger.js';
import { relayRoute, visitTrip, type Pt, type Shape } from './layout.js';
import type { PlacedPlace } from './outskirts.js';

/** Гэр, хотын зураг дахь байр, үүдний дүрүүдийн хөлийн түвшин */
export type Seat = { dept: Department; at: Pt; feet: number };

const SIZE = 1.5;
const STEP = 21;

function Figure({ dept, color, state = 'IDLE', title }: { dept: Department; color?: string; state?: AgentState; title?: string }) {
  return (
    <g transform={`translate(${-6.5 * SIZE} ${-18 * SIZE}) scale(${SIZE})`}>
      <PixelAgent look={dept.look} color={color ?? dept.color} state={state} title={title} />
    </g>
  );
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Чөлөөтэй агентууд үүдэндээ эгнэнэ. Дөрөвний нэг нь 10 минут тутам ээлжлэн захын газруудаар очно. */
export function Idle({ shape, seats, agents, busy, places, recent }: {
  shape: Shape; seats: Seat[]; agents: Agent[]; busy: Set<string>;
  places: PlacedPlace[]; recent: Map<string, AgentState>;
}) {
  const turn = Math.floor(Date.now() / 600_000);
  return (
    <g className="folk" aria-hidden="true">
      {seats.flatMap(({ dept, at, feet }) => {
        const idle = agents.filter((a) => a.department === dept.id && a.status === 'active' && !busy.has(a.id));
        return idle.map((a, k) => {
          const name = a.mnName ?? a.name;
          const from = { x: at.x + (k - (idle.length - 1) / 2) * STEP, y: feet };
          if (!places.length || (hash(a.id) + turn) % 4) {
            return (
              <g key={a.id} transform={`translate(${from.x} ${from.y})`}>
                <Figure dept={dept} state={recent.get(a.id)} title={`${name}: чөлөөтэй`} />
              </g>
            );
          }
          const h = hash(`${a.id}:${turn}`);
          const place = places[h % places.length]!;
          const trip = visitTrip(shape, {
            from, angle: place.angle, speed: 20, stay: 25 + (h % 50), rest: 40 + ((h >>> 3) % 60), enter: Boolean(place.ger),
          });
          const timing = { dur: `${trip.dur.toFixed(1)}s`, begin: `${-((h >>> 5) % Math.round(trip.dur))}s`, repeatCount: 'indefinite' };
          return (
            <g key={a.id}>
              <Figure dept={dept} title={`${name}: чөлөөтэй, ${place.name.toLowerCase()} руу явж байна`} />
              <animateMotion {...timing} path={trip.d} keyPoints={trip.keyPoints} keyTimes={trip.keyTimes} calcMode="linear" />
              {trip.inside && <animate {...timing} attributeName="opacity" {...trip.inside} />}
            </g>
          );
        });
      })}
    </g>
  );
}

/** Их гэр, ажилтай гэр хоёрын хооронд замаар нь явагч */
function Rider({ id, dur, delay, back, children }: { id: string; dur: number; delay: number; back?: boolean; children: ReactNode }) {
  return (
    <g className="rider">
      {children}
      <animateMotion
        dur={`${dur}s`} begin={`-${delay}s`} repeatCount="indefinite"
        keyPoints={back ? '1;0;1' : '0;1;0'} keyTimes="0;0.5;1" calcMode="linear"
      >
        <mpath href={`#road-${id}`} />
      </animateMotion>
    </g>
  );
}

/** Ажилтай гэр бүр рүү зарлиг зөөгч элч */
export function Messengers({ seats }: { seats: Seat[] }) {
  return (
    <g aria-hidden="true">
      {seats.map(({ dept }, i) => (
        <Rider key={dept.id} id={dept.id} dur={7} delay={i * 1.6}><Figure dept={dept} color={FELT} state="WORKING" /></Rider>
      ))}
    </g>
  );
}

/** Зарлигч өөрөө туслахдаа ажил өгөхөд алтан туутай элч давхина */
export function Envoys({ sent, seats }: { sent: Activity['dispatches']; seats: Seat[] }) {
  return (
    <g aria-hidden="true">
      {sent.map((x, i) => {
        const seat = seats.find((s) => s.dept.id === x.dept);
        return seat && (
          <Rider key={`${x.at}-${x.to}`} id={x.dept} dur={5} delay={i * 1.2} back>
            <title>{`Зарлиг: ${x.label}`}</title>
            <Figure dept={seat.dept} color={GOLD} state="WORKING" />
            <rect x="9" y="-22" width="7" height="3" rx="1.5" fill={GOLD_SOFT} stroke={GOLD} strokeWidth=".6" />
          </Rider>
        );
      })}
    </g>
  );
}

/** Өртөө: нэг гэрийн хариу дараагийнх руу дамжиж байна */
export function Relays({ shape, seats, tasks, calm }: { shape: Shape; seats: Seat[]; tasks: Task[]; calm: boolean }) {
  const seatOf = (id: string | null | undefined) => seats.find((s) => s.dept.id === id);
  return (
    <g aria-hidden="true">
      {tasks.filter((t) => t.relay_dept && t.status === 'IN_PROGRESS').map((t) => {
        const from = seatOf(t.relay_dept);
        const to = seatOf(t.department);
        if (!from || !to) return null;
        const { d, length } = relayRoute(shape, { x: from.at.x, y: from.feet }, { x: to.at.x, y: to.feet });
        return (
          <g key={t.id} className="relay">
            <path d={d} className="relay-road" />
            <g className="rider">
              <title>{`Өртөө: ${from.dept.building} → ${to.dept.building}`}</title>
              <Figure dept={from.dept} state="WORKING" />
              <rect x="7" y="-34" width="1.6" height="16" fill={WOOD_DARK} />
              <rect x="8.6" y="-34" width="8" height="5" fill={GOLD} />
              {calm
                ? <animateMotion dur="1s" repeatCount="1" fill="freeze" path={d} keyPoints="0.5;0.5" keyTimes="0;1" calcMode="linear" />
                : <animateMotion dur={`${Math.max(4, length / 90).toFixed(1)}s`} repeatCount="indefinite" path={d} />}
            </g>
          </g>
        );
      })}
    </g>
  );
}
