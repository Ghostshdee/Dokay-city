/* Гэрийн тавилга: намхан ширээ, дээр нь ажлын эд зүйлс. Ямар эд зүйл тавихыг
   departments.json → scene.items-д бичнэ. Бүгд пиксел загварын тэгш өнцөгтүүд. */
import { DESK, nameSize } from './ger-front.js';

const WOOD = '#B07A42';
const WOOD_LIT = '#D6A365';
const WOOD_DARK = '#6E4524';
const GOLD = '#C9A227';
const GOLD_LIT = '#F0D27A';
const PAPER = '#EFE4C8';
const PAPER_DARK = '#D2C29A';
const STEEL = '#9AA6A0';
const STEEL_DARK = '#5B6E63';
const INK = '#1C1A16';

/** Хоёр өнгийг холино (0 — a, 1 — b) */
function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i]! - v) * t)).join(' ')})`;
}

type R = [number, number, number, number, string];   /* x, y, w, h, өнгө — 6×5 нүдэнд */

/** Эд зүйл бүр 6×5 нүдтэй жижиг зураг. Ёроолын дунд нь (3, 5) ширээн дээр тулна. */
export function itemRects(kind: string, c: string): R[] {
  switch (kind) {
    case 'book': return [
      [0, 1.2, 3, 3, PAPER], [3, 1.2, 3, 3, PAPER_DARK], [2.8, 1.2, 0.4, 3, c],
      [0.4, 2, 2, 0.3, STEEL_DARK], [0.4, 2.8, 2, 0.3, STEEL_DARK], [3.6, 2, 2, 0.3, STEEL_DARK],
      [0, 4.2, 6, 0.8, c],
    ];
    case 'scroll': return [
      [0.6, 2.2, 4.8, 2.2, PAPER], [0, 1.8, 0.9, 3, WOOD], [5.1, 1.8, 0.9, 3, WOOD],
      [2.8, 2.2, 0.5, 2.2, '#B4232E'], [1.2, 2.8, 1.2, 0.3, PAPER_DARK],
    ];
    case 'hammer': return [
      [2.7, 1.4, 0.7, 3.6, WOOD], [1, 0.6, 4, 1.4, STEEL], [1, 0.6, 4, 0.4, '#C4CEC8'], [4.4, 0.6, 0.6, 1.4, STEEL_DARK],
    ];
    case 'gear': return [
      [1, 1.2, 4, 3.6, STEEL], [2.4, 0.4, 1.2, 1, STEEL], [0.2, 2.4, 1, 1.2, STEEL], [4.8, 2.4, 1, 1.2, STEEL],
      [1, 1.2, 4, 0.4, '#C4CEC8'], [2.4, 2.4, 1.2, 1.2, INK],
    ];
    case 'abacus': return [
      [0.2, 0.6, 5.6, 0.6, WOOD_DARK], [0.2, 4.2, 5.6, 0.6, WOOD_DARK], [0.2, 0.6, 0.6, 4.2, WOOD_DARK], [5.2, 0.6, 0.6, 4.2, WOOD_DARK],
      [0.8, 1.7, 4.4, 0.2, WOOD_LIT], [0.8, 2.6, 4.4, 0.2, WOOD_LIT], [0.8, 3.5, 4.4, 0.2, WOOD_LIT],
      [1.2, 1.4, 0.7, 0.8, '#B4232E'], [2, 1.4, 0.7, 0.8, '#B4232E'], [3.6, 2.3, 0.7, 0.8, GOLD],
      [1.2, 3.2, 0.7, 0.8, GOLD], [4.2, 3.2, 0.7, 0.8, '#B4232E'],
    ];
    case 'coins': return [
      [0.8, 3.4, 2, 1.6, GOLD], [0.8, 2.6, 2, 0.8, GOLD_LIT], [0.8, 3.4, 2, 0.3, '#8C6E14'],
      [3.2, 2.4, 2, 2.6, GOLD], [3.2, 1.6, 2, 0.8, GOLD_LIT], [3.2, 3.3, 2, 0.3, '#8C6E14'],
    ];
    case 'chart': return [
      [0.2, 0.3, 5.6, 4.4, PAPER], [0.2, 4.7, 5.6, 0.3, WOOD_DARK], [0.8, 3.9, 4.4, 0.2, STEEL_DARK],
      [1, 2.9, 0.8, 1, c], [2.1, 2.3, 0.8, 1.6, c], [3.2, 2.5, 0.8, 1.4, c], [4.3, 1.2, 0.8, 2.7, GOLD],
    ];
    case 'map': return [
      [0.6, 1, 4.8, 3.6, PAPER], [0, 0.8, 0.8, 4, WOOD], [5.2, 0.8, 0.8, 4, WOOD],
      [1.2, 3.4, 0.6, 0.6, '#B4232E'], [2, 2.8, 0.6, 0.6, '#B4232E'], [2.8, 2.2, 0.6, 0.6, '#B4232E'], [3.8, 1.6, 0.8, 0.8, c],
      [1.2, 1.5, 1.4, 0.3, '#7A9B6A'],
    ];
    case 'flag': return [
      [1.2, 0, 0.5, 4.6, WOOD_DARK], [1.7, 0.3, 3.4, 2.1, c], [1.7, 0.3, 3.4, 0.4, mix(c, '#FFFFFF', 0.35)],
      [0.4, 4.4, 2, 0.6, INK],
    ];
    case 'slate': return [
      [0.2, 0.6, 5.6, 4.2, WOOD], [0.7, 1.1, 4.6, 3.2, '#23332C'],
      [1.2, 1.7, 2.4, 0.3, '#E8EFE9'], [1.2, 2.4, 3.4, 0.3, '#E8EFE9'], [1.2, 3.1, 1.6, 0.3, '#E8EFE9'],
    ];
    case 'shield': return [
      [1.4, 0.4, 3.2, 4.4, '#B4232E'], [0.6, 1.2, 4.8, 2.8, '#B4232E'], [1.4, 0.4, 3.2, 0.4, '#D9464E'],
      [2.5, 2, 1, 1.2, GOLD_LIT], [0.6, 2.4, 4.8, 0.3, STEEL_DARK],
    ];
    case 'key': return [
      [0.4, 1.4, 1.8, 1.8, GOLD], [0.9, 1.9, 0.8, 0.8, INK], [2.2, 2, 3.2, 0.6, GOLD],
      [4.6, 2.6, 0.5, 1, GOLD], [3.8, 2.6, 0.5, 0.7, GOLD], [2.2, 2, 3.2, 0.2, GOLD_LIT],
    ];
    default: return [[1, 2, 4, 3, PAPER]];
  }
}

function Item({ kind, x, y, u, color }: { kind: string; x: number; y: number; u: number; color: string }) {
  return (
    <g transform={`translate(${x - 3 * u} ${y - 5 * u}) scale(${u})`} className="gf-item" data-item={kind} shapeRendering="crispEdges">
      {itemRects(kind, color).map(([rx, ry, w, h, f], i) => <rect key={i} x={rx} y={ry} width={w} height={h} fill={f} />)}
    </g>
  );
}

type DeskProps = {
  /** Суудлын цэг — дүрийн хөл (ширээний ёроол) */
  x: number; y: number; s: number;
  color: string; items: string[];
  name: string; lead: boolean; planned: boolean;
};

export function Desk({ x, y, s, color, items, name, lead, planned }: DeskProps) {
  const w = DESK.w * s;
  const topY = y - DESK.top * s;
  const panelY = topY + 1.2 * s;
  const panelH = DESK.panel * s;
  const fs = nameSize(name, s);
  const u = s * 1.15;
  return (
    <g className={`gf-desk${lead ? ' lead' : ''}${planned ? ' planned' : ''}`}>
      {/* хөл */}
      <rect x={x - w / 2 + 1.2 * s} y={panelY + panelH - 0.2 * s} width={1.6 * s} height={1.4 * s} fill={WOOD_DARK} />
      <rect x={x + w / 2 - 2.8 * s} y={panelY + panelH - 0.2 * s} width={1.6 * s} height={1.4 * s} fill={WOOD_DARK} />
      {/* урд хавтан — гэрийн өнгөөр будсан, алтан хүрээтэй */}
      <rect
        x={x - w / 2 + 0.6 * s} y={panelY} width={w - 1.2 * s} height={panelH}
        fill={mix(color, '#1A120C', 0.45)} stroke={lead ? GOLD_LIT : GOLD} strokeWidth={lead ? 0.6 * s : 0.35 * s}
      />
      <rect x={x - w / 2 + 1.4 * s} y={panelY + 0.8 * s} width={w - 2.8 * s} height={0.3 * s} fill={GOLD} opacity=".55" />
      {/* дээд хавтан */}
      <rect x={x - w / 2} y={topY} width={w} height={1.3 * s} fill={WOOD_LIT} />
      <rect x={x - w / 2} y={topY + 1.0 * s} width={w} height={0.3 * s} fill={WOOD_DARK} />
      {/* ажлын эд зүйлс — ширээний хоёр захад, дүрийн өмнө давхцахгүй */}
      {items.slice(0, 2).map((k, i) => (
        <Item key={k + i} kind={k} x={x + (i === 0 ? -1 : 1) * (w / 2 - 3.6 * u)} y={topY + 0.2 * s} u={u} color={color} />
      ))}
      {/* нэрийн хавтан */}
      <text className="gf-name" x={x} y={panelY + panelH / 2 + fs * 0.36} fontSize={fs}>{name}</text>
    </g>
  );
}
