/* Гэрийн дотор тал. Хэн нэгэн ажиллавал гэр гэрэлтэж, гал дүрэлзэнэ, толгой дээр нь
   юу хийж байгаа нь гарна. Байрлал → ger-front.ts, тавилга → GerProps.tsx. */
import { useState } from 'react';
import { PixelAgent } from '../agents/PixelAgent.js';
import { STATE_MN, type AgentState } from '../agents/agent-state.js';
import { TIER_MN, TOOL_MN, lookOf } from '../agents/agent-look.js';
import { since, stepText, type Job, type Live } from '../city/live.js';
import type { Agent, Department } from '../api/types.js';
import { clip, firstLine } from '../ui/format.js';
import { PHONE, useMedia } from '../ui/useMedia.js';
import { Desk } from './GerProps.js';
import { Emblem } from './Emblem.js';
import { ARC, DEFAULT_SCENE, DESK, FIRE, STAGE, arcSlots, drawOrder, sceneOf, seatOrder } from './ger-front.js';

type Props = {
  dept: Department;
  agents: Agent[];
  /** Ажилтай агент → даалгавар */
  jobs: Map<string, Job>;
  leader: string | null;
  /** Ажилтай агентын яг одоогийн алхам */
  live: Map<string, Live>;
  /** Саяхан дуусгасан агентууд */
  recent: Map<string, 'SUCCESS' | 'ERROR'>;
  portrait: string | null;
};

/** Дүр ширээнээсээ том — ард нь суусан ч цээж, толгой нь тод */
const BODY = 1.4;
/** SVG бичвэрийн өргөнийг ойролцоогоор */
const textW = (s: string, size: number) => s.length * size * 0.56;

/** Зургийн харагдах хэсэг. Утсанд зөвхөн ширээнүүдийг багтааж тайрна. */
function viewOf(phone: boolean, n: number) {
  if (!phone) return { x: 0, y: 0, w: STAGE.w, h: STAGE.h, font: 36 };
  const half = Math.max(620, ...arcSlots(n).map((s) => Math.abs(s.x - ARC.cx) + (DESK.w * s.s) / 2 + 30));
  return { x: ARC.cx - half, y: 330, w: half * 2, h: STAGE.h - 330, font: half / 15 };
}
type View = ReturnType<typeof viewOf>;

/** Ажлын бөмбөлөг: даалгавар, доор нь яг одоогийн алхам */
function JobBubble({ x, y, text, step, wait, view }: { x: number; y: number; text: string; step?: string; wait: boolean; view: View }) {
  const f = view.font;
  const w = Math.max(textW(text, f), step ? textW(step, f * 0.85) : 0) + f * 1.4;
  const h = f * (step ? 3.1 : 2);
  const left = Math.min(Math.max(x - w / 2, view.x + 8), view.x + view.w - w - 8);
  const top = y - f * 0.7 - h;
  return (
    <g className={`gf-bubble${wait ? ' wait' : ''}`} fontSize={f}>
      <rect x={left} y={top} width={w} height={h} rx={f * 0.45} />
      <path d={`M ${x - 14} ${top + h} L ${x} ${y} L ${x + 14} ${top + h} z`} />
      <text x={left + w / 2} y={top + f * 1.32}>{text}</text>
      {step && <text className="gf-step" x={left + w / 2} y={top + f * 2.5} fontSize={f * 0.85}>{step}</text>}
    </g>
  );
}

export function GerFront({ dept, agents, jobs, leader, live, recent, portrait }: Props) {
  const [missing, setMissing] = useState<string[]>([]);
  const lost = (src: string) => setMissing((all) => (all.includes(src) ? all : [...all, src]));
  const own = sceneOf(dept.scene);
  const scene = missing.includes(own.image) ? { ...DEFAULT_SCENE, items: own.items } : own;
  const f = scene.frame;

  const seated = seatOrder(agents, leader);
  const slots = arcSlots(seated.length);
  const view = viewOf(useMedia(PHONE), seated.length);
  const working = seated.filter((a) => jobs.has(a.id)).length;
  const now = Date.now();

  return (
    <svg
      className={`ger-front${working ? ' lit' : ''}`}
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      role="img"
      aria-label={`${dept.building}: ${agents.length} агент, ${working ? `${working} нь ажиллаж байна` : 'одоо ажил алга'}`}
    >
      <defs>
        <radialGradient id="gf-fireglow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFD27A" stopOpacity=".75" />
          <stop offset="55%" stopColor="#F08A3C" stopOpacity=".3" />
          <stop offset="100%" stopColor="#F08A3C" stopOpacity="0" />
        </radialGradient>
      </defs>

      <image href={scene.image} width={STAGE.w} height={STAGE.h} onError={() => lost(scene.image)} />
      {portrait && !missing.includes(portrait)
        ? <image href={portrait} x={f.x} y={f.y} width={f.w} height={f.h} preserveAspectRatio="xMidYMid slice" onError={() => lost(portrait)} />
        : <Emblem x={f.x} y={f.y} w={f.w} h={f.h} color={dept.color} />}

      <rect className="gf-dim" width={STAGE.w} height={STAGE.h} />
      {working > 0 && <ellipse className="gf-fire" cx={FIRE.x} cy={FIRE.y} rx="330" ry="150" fill="url(#gf-fireglow)" />}

      {drawOrder(seated.map((a, i) => ({ a, slot: slots[i]! }))).map(({ a, slot: { x, y, s } }) => {
        const b = s * BODY;
        const job = jobs.get(a.id);
        const done = recent.get(a.id);
        const state: AgentState = job ? (job.wait ? 'APPROVAL' : 'WORKING') : done ?? (a.status === 'active' ? 'IDLE' : 'WAITING');
        const look = lookOf(a, a.id === leader);
        const lv = live.get(a.id);
        const step = job && !job.wait && lv
          ? clip([stepText(lv.tool, lv.detail), lv.startedAt && since(lv.startedAt, now)].filter(Boolean).join(' · '), 40)
          : undefined;
        const about = [
          `${a.mnName ?? a.name}${a.role ? `, ${a.role}` : ''}${a.id === leader ? ' (аравтын ноён)' : ''}`,
          job ? `${STATE_MN[state]}: ${firstLine(job.title)}` : a.status === 'active' ? STATE_MN[state] : 'нөөцөд',
          TIER_MN[look.tier],
          look.tool !== 'none' && `гартаа ${TOOL_MN[look.tool]}`,
        ].filter(Boolean).join(' · ');
        return (
          <g key={a.id} className={`gf-agent ${a.status}${job ? ' busy' : ''}`}>
            <title>{about}</title>
            {job && <ellipse className="gf-glow" cx={x} cy={y - 6 * s} rx={13 * s} ry={4 * s} />}
            <g className="gf-body" transform={`translate(${x - 6.5 * b} ${y - 18 * b}) scale(${b})`}>
              <PixelAgent look={dept.look} color={dept.color} state={state} detail={look} />
            </g>
            <Desk
              x={x} y={y} s={s} color={dept.color} items={scene.items}
              name={clip(a.mnName ?? a.name, 11)} lead={a.id === leader} planned={a.status !== 'active'}
            />
            {job && (
              <JobBubble
                x={x} y={y - 18 * b - 5 * s} view={view} wait={job.wait} step={step}
                text={job.wait ? 'Зөвшөөрөл хүлээж байна' : clip(firstLine(job.title), 24)}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
