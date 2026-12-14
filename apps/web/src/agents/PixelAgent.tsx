/* Пиксел дүр. Агент бүрд тусдаа зураг зурахгүй: нэг суурь бие дээр давхарга нэмнэ —
     бие → дээл (гэрийн өнгө) → малгай (гэрийн `look`) → багаж (агентын ажил) → төлөв
   Бүгд SVG тэгш өнцөгт. Төлөвийн хөдөлгөөн CSS-ээр тул «хөдөлгөөн багасгах» тохиргоог дагана.

   Хоёр нарийвчлалтай: `detail` өгвөл 24×32 цэгийн дүр (гэр дотор, картууд), үгүй бол
   хөнгөн дүр. Хотын зурагт олон дүр зэрэг гардаг тул тэнд хөнгөнийг нь хэрэглэнэ. */

import { STATE_MN, type AgentState } from './agent-state.js';
import { palette, type AgentLook } from './agent-look.js';
import { ARM_L, ARM_R, BADGE, BASE, CAPE, HATS, STUDENT_TAIL, TOOLS } from './pixel-maps.js';

/* Дээлнээс бусад хэсгийн өнгө бүх агентад ижил */
const METAL = '#8CA394';
const METAL_DARK = '#5B6E63';
const BOOT = '#1E2A23';
const GOLD = '#C9A227';
const WOOD = '#A8794A';
const PAPER = '#EFE4C8';

/** Тэгш өнцөгтүүд: [x, y, өргөн, өндөр, өнгө]. «*» — гэрийн өнгө */
type Box = [number, number, number, number, string];
const Boxes = ({ list, color }: { list: Box[]; color: string }) => (
  <g>{list.map(([x, y, w, h, fill], i) => (
    <rect key={i} x={x} y={y} width={w} height={h} fill={fill === '*' ? color : fill} />
  ))}</g>
);

/** Хөнгөн дүрийн малгай — гэрийн `look`-оор */
const LIGHT_HATS: Record<string, Box[]> = {
  scholar: [[2, -1, 8, 1, '*'], [4, 0, 4, 1, '*']],
  smith: [[3, 0, 6, 1, '*'], [2, 1, 8, 1, '*'], [4, 1, 1, 1, GOLD], [7, 1, 1, 1, GOLD]],
  council: [[3, 0, 6, 1, '*'], [2, 1, 8, 1, GOLD], [8, -3, 1, 3, '*']],
  merchant: [[3, 0, 6, 1, '*'], [2, 1, 8, 1, WOOD], [5, -1, 2, 1, GOLD]],
  steward: [[3, -1, 6, 1, '*'], [1, 0, 10, 1, '*']],
  student: [[3, 0, 6, 1, '*'], [2, 1, 8, 1, '*'], [9, 1, 1, 3, '*']],
  guard: [[3, 0, 6, 1, '*'], [2, 1, 8, 1, '*'], [5, -2, 2, 2, METAL_DARK], [5, -3, 2, 1, GOLD]],
  scribe: [[3, -1, 6, 1, '*'], [2, 0, 8, 1, '*'], [2, 1, 8, 1, WOOD], [5, -2, 2, 1, GOLD]],
  default: [[3, 0, 6, 1, '*']],
};

/** Хөнгөн дүрийн гартаа барьсан зүйл */
const LIGHT_TOOLS: Record<string, Box[]> = {
  scholar: [[10, 9, 3, 4, '*'], [11, 9, 1, 4, METAL]],                                /* ном */
  smith: [[11, 6, 1, 7, METAL_DARK], [10, 5, 3, 2, METAL]],                           /* алх */
  council: [[11, 5, 1, 8, WOOD], [12, 5, 2, 2, '*']],                                 /* туг */
  merchant: [[11, 7, 1, 6, METAL_DARK], [9, 7, 5, 1, GOLD], [9, 8, 1, 1, GOLD], [13, 8, 1, 1, GOLD]], /* жин */
  steward: [[10, 8, 4, 5, WOOD], [10, 9, 2, 1, GOLD], [12, 11, 2, 1, GOLD]],          /* сампин */
  student: [[11, 6, 1, 6, WOOD], [10, 12, 3, 2, METAL_DARK], [11, 5, 1, 1, GOLD]],    /* бийр */
  guard: [[9, 8, 4, 4, '*'], [10, 12, 2, 1, '*'], [10, 9, 2, 2, GOLD]],               /* бамбай */
  scribe: [[10, 8, 3, 5, PAPER], [11, 9, 1, 3, METAL_DARK], [10, 7, 3, 1, WOOD]],     /* хуйлмал */
  default: [[10, 8, 3, 5, '*'], [11, 10, 1, 1, METAL]],
};

/** Толгой дээрх төлөвийн тэмдэг */
function Mark({ state }: { state: AgentState }) {
  if (state === 'THINKING') {
    return (
      <g className="px-think">
        <rect x="4" y="-5" width="1" height="1" fill={METAL} />
        <rect x="6" y="-5" width="1" height="1" fill={METAL} />
        <rect x="8" y="-5" width="1" height="1" fill={METAL} />
      </g>
    );
  }
  if (state === 'APPROVAL') {
    return (
      <g className="px-mark">
        <rect x="5" y="-6" width="2" height="3" fill={GOLD} />
        <rect x="5" y="-2" width="2" height="1" fill={GOLD} />
      </g>
    );
  }
  if (state === 'SUCCESS') {
    return (
      <g className="px-mark">
        <rect x="4" y="-4" width="1" height="2" fill="#4FA96A" />
        <rect x="5" y="-3" width="1" height="2" fill="#4FA96A" />
        <rect x="6" y="-5" width="1" height="2" fill="#4FA96A" />
        <rect x="7" y="-6" width="1" height="2" fill="#4FA96A" />
      </g>
    );
  }
  if (state === 'ERROR') {
    return (
      <g className="px-mark">
        <rect x="5" y="-6" width="2" height="3" fill="#C4272F" />
        <rect x="5" y="-2" width="2" height="1" fill="#C4272F" />
      </g>
    );
  }
  return null;
}

type Run = { x: number; y: number; w: number; fill: string };

/** Мөр бүрийн ижил өнгөтэй дараалсан цэгийг нэг тэгш өнцөгт болгоно (элемент цөөн) */
function runs(rows: (string | undefined)[], pal: Record<string, string>, y0: number, keep: (ch: string) => boolean): Run[] {
  const out: Run[] = [];
  rows.forEach((row, r) => {
    if (!row) return;
    let x = 0;
    while (x < row.length) {
      const ch = row[x]!;
      if (ch === '.' || !keep(ch) || !pal[ch]) { x += 1; continue; }
      let w = 1;
      while (row[x + w] === ch) w += 1;
      out.push({ x, y: y0 + r, w, fill: pal[ch]! });
      x += w;
    }
  });
  return out;
}

const sparse = (m: Record<number, string> | undefined) => {
  const rows: string[] = [];
  for (const [k, v] of Object.entries(m ?? {})) rows[Number(k)] = v;
  return rows;
};

type Parts = { cape: Run[]; armL: Run[]; armR: Run[]; body: Run[]; eyes: Run[]; front: Run[]; tool: Run[] };
const PARTS = new Map<string, Parts>();

function partsOf(look: string, color: string, detail: AgentLook): Parts {
  const key = [look, color, ...Object.values(detail)].join('|');
  const hit = PARTS.get(key);
  if (hit) return hit;
  const pal = palette(color, detail);
  const all = () => true;
  const parts: Parts = {
    cape: detail.leader ? runs(CAPE, pal, 0, all) : [],
    armL: runs(ARM_L, pal, 0, all),
    armR: runs(ARM_R, pal, 0, all),
    body: runs(BASE, pal, 0, (ch) => ch !== 'E'),
    eyes: runs(BASE, pal, 0, (ch) => ch === 'E'),
    front: [
      ...runs(HATS[look] ?? HATS['default']!, pal, -1, all),
      ...(look === 'student' ? runs(sparse(STUDENT_TAIL), pal, 0, all) : []),
      ...(detail.leader ? runs(BADGE, pal, 0, all) : []),
    ],
    tool: detail.tool === 'none' ? [] : runs(sparse(TOOLS[detail.tool]), pal, 0, all),
  };
  PARTS.set(key, parts);
  return parts;
}

const rect = (r: Run, i: number) => <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />;

/** 24×32 цэгийн нарийн дүр. Гадна хэмжээ нь хөнгөн дүртэй ижил: өргөн 13, хөл y=18 */
function Detailed({ look, color, detail }: { look: string; color: string; detail: AgentLook }) {
  const p = partsOf(look, color, detail);
  return (
    <g transform="translate(0.5 0.6667) scale(0.541667)">
      {p.cape.map(rect)}
      {p.armL.map(rect)}
      <g className="px-arm">{p.armR.map(rect)}</g>
      {p.body.map(rect)}
      <g className="px-eyes">{p.eyes.map(rect)}</g>
      {p.front.map(rect)}
      <g className="px-arm">{p.tool.map(rect)}</g>
    </g>
  );
}

type Props = {
  /** Гэрийн хувцас — departments.json → look */
  look?: string;
  /** Дээлний өнгө — гэрийн өнгө */
  color: string;
  state?: AgentState;
  title?: string;
  /** Өгвөл агент бүрт өөр, нарийн дүр (agent-look.ts → lookOf) */
  detail?: AgentLook;
};

/** SVG дотор шууд байрлуулах дүр — `<g>` буцаана. */
export function PixelAgent({ look = 'default', color, state = 'IDLE', title, detail }: Props) {
  return (
    <g className={`px px-${state}${detail ? ' px-hi' : ''}`} shapeRendering="crispEdges">
      {title && <title>{title}</title>}
      <Mark state={state} />
      {detail ? <Detailed look={look} color={color} detail={detail} /> : (
        <>
          {/* Толгой */}
          <rect x="3" y="1" width="6" height="5" fill={METAL} />
          <rect x="3" y="1" width="6" height="1" fill={METAL_DARK} />
          <rect x="4" y="3" width="4" height="2" fill="#0A0F0C" />
          <g className="px-eyes">
            <rect x="4" y="3" width="1" height="1" fill={GOLD} />
            <rect x="7" y="3" width="1" height="1" fill={GOLD} />
          </g>
          <Boxes list={LIGHT_HATS[look] ?? LIGHT_HATS['default']!} color={color} />
          <rect x="5" y="6" width="2" height="1" fill={METAL_DARK} />

          {/* Дээл, бүс */}
          <rect x="2" y="7" width="8" height="8" fill={color} />
          <rect x="4" y="7" width="4" height="1" fill={color} opacity=".55" />
          <rect x="6" y="8" width="1" height="4" fill="#0A0F0C" opacity=".35" />
          <rect x="2" y="12" width="8" height="1" fill={GOLD} />

          {/* Ханцуй, гар */}
          <rect x="1" y="7" width="1" height="5" fill={color} />
          <rect x="10" y="7" width="1" height="5" fill={color} />
          <g className="px-arm"><rect x="1" y="12" width="1" height="1" fill={METAL} /></g>
          <rect x="10" y="12" width="1" height="1" fill={METAL} />

          {/* Гутал */}
          <rect x="3" y="15" width="2" height="3" fill={BOOT} />
          <rect x="7" y="15" width="2" height="3" fill={BOOT} />
          <rect x="2" y="17" width="3" height="1" fill={METAL_DARK} />
          <rect x="7" y="17" width="3" height="1" fill={METAL_DARK} />

          <Boxes list={LIGHT_TOOLS[look] ?? LIGHT_TOOLS['default']!} color={color} />
        </>
      )}
    </g>
  );
}

/** HTML дотор тавих бие даасан хувилбар */
export function AgentBadge({ size = 34, ...agent }: Props & { size?: number }) {
  return (
    <svg
      className="px-badge" width={size} height={size * 1.4} viewBox="-1 -7 16 26"
      role="img" aria-label={agent.title ?? STATE_MN[agent.state ?? 'IDLE']}
    >
      <PixelAgent {...agent} />
    </svg>
  );
}
