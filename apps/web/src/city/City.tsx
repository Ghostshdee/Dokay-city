/* Хотын зураг. Гэр бүр товч: дарахад гэрийнх нь самбар нээгдэнэ.
   Байрлал → layout.ts, барилга → Ger.tsx, хүмүүс → Folk.tsx, захын газрууд → outskirts.tsx. */
import { useState } from 'react';
import type { Department } from '../api/types.js';
import { useCity } from '../state/useCity.js';
import { clip } from '../ui/format.js';
import { NARROW, PHONE, useMedia } from '../ui/useMedia.js';
import { Commander } from './Commander.js';
import { Envoys, Idle, Messengers, Relays, type Seat } from './Folk.js';
import { GOLD, Ger, Pad, Sulde, stand } from './Ger.js';
import { GerButton } from './GerButton.js';
import { Ground } from './Ground.js';
import { Labels, labelPlace, type Tone } from './Labels.js';
import { useYounger } from './StatusBox.js';
import { Warrior } from './Warrior.js';
import { Younger } from './Younger.js';
import { STATE_LABELS, districtState } from './city-state.js';
import { angleOf, gerSpots, shapeOf, stageOf, type Pt } from './layout.js';
import { recentOutcome, stepText } from './live.js';
import { Outskirts, placeAll } from './outskirts.js';
import { useStage } from './useStage.js';

const CENTER: Pt = { x: 0, y: 0 };
/** Зарлигчийн элч хэдий хугацаанд давхих вэ */
const RIDE_MS = 90_000;

/** Нэг пикселд үүнээс олон нэгж ногдвол зураг жижигхэн: гэрийн шошгонд зай үлдээж, захын газрын нэрийг нууна */
const CRAMPED = 1.75;

type Card = { dept: Department; x: number; y: number; above: boolean };

export function City({ picked, onPick }: { picked: string | null; onPick: (id: string) => void }) {
  const { city, departments, agents, tasks, live, jobs, activity } = useCity();
  const phone = useMedia(PHONE);
  const scrolls = useMedia(NARROW);
  const calm = useMedia('(prefers-reduced-motion: reduce)');
  const [card, setCard] = useState<Card | null>(null);

  /* ── Байрлал ── */
  const heart = departments.find((d) => d.isHeart);
  const gers = departments.filter((d) => !d.isHeart);
  const shape = shapeOf(gers.filter((d) => !d.cityPosition).length, phone);
  const spots = gerSpots(shape, gers);
  const stage = useStage(stageOf(shape, spots, phone), scrolls);
  const cramped = stage.unit >= CRAMPED;
  /* Урд завсрын газар хоёр талынхаа гэрийн шошготой шахцалддаг тул жижиг зурагт байхгүй */
  const places = phone ? [] : placeAll(shape, spots.map((p) => angleOf(shape, p)))
    .filter((p) => !cramped || Math.sin((p.angle * Math.PI) / 180) < 0.9);
  const seats: Seat[] = gers.map((dept, i) => ({ dept, at: spots[i]!, feet: labelPlace(spots[i]!, stage.unit, phone ? 1 : 2).feet }));
  /* Их гэрийн бичээч Зарлигчийн хажууд зогсоно */
  const everyone = heart ? [...seats, { dept: heart, at: { x: -74, y: 0 }, feet: 92 }] : seats;

  /* ── Төлөв ── */
  const now = Date.now();
  const inside = (d: Department) => agents.filter((a) => a.department === d.id);
  const states = new Map(departments.map((d) => [d.id, districtState(tasks, d.id, now)]));
  const stateOf = (d: Department) => states.get(d.id)!;
  const atWork = (d: Department) => stateOf(d).working || stateOf(d).waiting;
  const busyGers = new Set(departments.filter(atWork).map((d) => d.id));
  const younger = useYounger();
  const command = activity?.state ?? 'idle';
  const sent = activity?.dispatches ?? [];

  const longest = cramped ? 26 : 30;
  /** Гэрийн нэрийн доорх мөр: чөлөөтэй үед хэдэн агенттай, ажилтай үед яг одоо юу хийж байгаа */
  const noteOf = (d: Department): { note: string; tone?: Tone } => {
    const working = inside(d).filter((a) => jobs.get(a.id)?.wait === false);
    const [one] = working;
    if (stateOf(d).waiting) return { note: STATE_LABELS.waiting, tone: 'wait' };
    if (working.length > 1) return { note: `${working.length} агент ажиллаж байна`, tone: 'live' };
    if (one) {
      const step = live.find((l) => l.agentId === one.id);
      return { note: clip(`${one.mnName ?? one.name}: ${stepText(step?.tool, cramped ? null : step?.detail).toLowerCase()}`, longest), tone: 'live' };
    }
    if (stateOf(d).broken) return { note: STATE_LABELS.broken, tone: 'error' };
    return { note: `${d.nameMn} · ${inside(d).length} агент` };
  };
  const heartNote = () => (activity && command !== 'idle'
    ? { note: clip(`${city.commander.name}: ${activity.label}`, longest), tone: 'live' as const } : noteOf(heart!));
  const label = (d: Department, note: { note: string; tone?: Tone }) =>
    ({ id: d.id, name: d.building, ...(phone ? { note: null } : note) });

  const onHover = (dept: Department | null, at: Pt) => {
    if (!dept || stage.dragging) { setCard(null); return; }
    const above = at.y > 0;
    setCard({ dept, above, ...stage.project({ x: at.x, y: at.y + (above ? -80 : 46) }) });
  };
  const button = (d: Department, at: Pt) => ({
    dept: d, at, onPick, onHover,
    agents: inside(d).length, state: stateOf(d), picked: picked === d.id, summoned: sent.some((x) => x.dept === d.id),
  });

  return (
    <div className={`city-iso${stage.dragging ? ' dragging' : ''}${stage.zoom > 1 ? ' zoomed' : ''}`}>
      <div className="zoom" role="group" aria-label="Хотыг ойртуулах">
        <button onClick={() => stage.zoomTo(stage.zoom - 0.2)} disabled={stage.zoom <= 1} aria-label="Холдуулах">−</button>
        {stage.zoom > 1 && <button onClick={stage.reset} aria-label={`Одоо ${Math.round(stage.zoom * 100)}%. Анхны байдалд буцаах`}>{Math.round(stage.zoom * 100)}%</button>}
        <button onClick={() => stage.zoomTo(stage.zoom + 0.2)} aria-label="Ойртуулах">+</button>
      </div>

      <svg {...stage.svgProps} role="group" tabIndex={0} aria-label={`${city.name}. Гэр дээр дарж сонгоно, сумаар хөдөлгөнө`}>
        <Ground shape={shape} seats={seats} busy={busyGers} />
        {!calm && <Messengers seats={seats.filter((s) => atWork(s.dept))} />}
        {!calm && <Envoys seats={seats} sent={sent.filter((x) => now - Date.parse(x.at) < RIDE_MS)} />}
        <Relays shape={shape} seats={everyone} tasks={tasks} calm={calm} />
        <Outskirts places={places} />
        <Idle shape={shape} seats={everyone} agents={agents} busy={new Set(jobs.keys())} places={calm ? [] : places} recent={recentOutcome(tasks, now)} />

        {/* Урд байгаа нь сүүлд зурагдана */}
        {[...seats.map((s) => ({ d: s.dept, p: s.at })), ...(heart ? [{ d: heart, p: CENTER }] : [])]
          .sort((a, b) => a.p.y - b.p.y)
          .map(({ d, p }) => (d.isHeart ? (
            <GerButton key={d.id} {...button(d, p)}>
              <g aria-hidden="true">
                <Pad x={0} y={0} color={GOLD} lit size={1.33} />
                <Ger x={0} y={0} color={GOLD} scale={1.34} felt lit={busyGers.size > 0 || command !== 'idle'} />
                <Sulde x={-104} y={16} dark />
                <Sulde x={104} y={16} dark={false} />
                {[0, 1, 2].flatMap((i) => [-1, 1].map((side) => (
                  <g key={side * (i + 1)} transform={stand(side * (38 + i * 22), 26 + i * 8, 2)}>
                    <Warrior royal flip={side < 0} title="Их гэрийн харуул" />
                  </g>
                )))}
              </g>
            </GerButton>
          ) : (
            <GerButton key={d.id} {...button(d, p)}>
              <g aria-hidden="true">
                <Pad x={p.x} y={p.y} color={d.color} lit={atWork(d)} />
                <Ger x={p.x} y={p.y} color={d.color} lit={stateOf(d).working} />
                {[-1, 1].map((side) => (
                  <g key={side} transform={stand(p.x + side * 32, p.y + 18, 1.8)}><Warrior flip={side < 0} title="Харуул" /></g>
                ))}
              </g>
            </GerButton>
          )))}

        {/* Их гэрийн өмнө: Зарлигч, дүү. Ажилгүй үедээ алхана. */}
        <g aria-hidden="true">
          {younger.on && (
            <g transform={stand(60, 82, 3.5)}>
              <Younger working={younger.working} title={`${city.younger.name}. ${city.younger.title}${younger.working ? ', ажиллаж байна' : ''}`} />
            </g>
          )}
          <g className={`cmd-walk${command === 'idle' && !busyGers.size ? ' cmd-pace' : ''}`}>
            <ellipse cx="0" cy="96" rx="40" ry="13" className="cmd-shadow" />
            <g transform={stand(0, 96, 3.5)}>
              <Commander busy={busyGers.size > 0 || command !== 'idle'} state={command} title={`${city.commander.name}. ${city.commander.title}`} />
            </g>
          </g>
        </g>

        <Labels
          unit={stage.unit} places={cramped ? [] : places} commander={phone ? null : city.commander.name}
          gers={seats.map((s) => ({ ...label(s.dept, noteOf(s.dept)), at: s.at }))}
          heart={heart ? label(heart, heartNote()) : null}
        />
      </svg>

      {card && (
        <div
          className={`ger-card${card.above ? ' above' : ''}`} aria-hidden="true"
          style={{ ['--x' as string]: `${card.x}px`, ['--y' as string]: `${card.y}px`, ['--dept' as string]: card.dept.color }}
        >
          <b>{card.dept.building}</b>
          <p>{card.dept.duty}</p>
          <small>{inside(card.dept).length} агент{stateOf(card.dept).labels && ` · ${stateOf(card.dept).labels}`}</small>
        </div>
      )}
    </div>
  );
}
