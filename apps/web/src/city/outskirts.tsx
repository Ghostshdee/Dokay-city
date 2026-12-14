/* Хотын захын газрууд. Ажил хийдэггүй: чөлөөтэй агентууд энд очиж амардаг.
   Нэмэх, хасах бол PLACES жагсаалтыг засна — байрлал нь гэрүүдийн завсраар өөрөө тооцогдоно. */
import type { ReactNode } from 'react';
import { FELT, Ger, Pad, WOOD, WOOD_DARK } from './Ger.js';
import { outerAngles, outerRadius, polar, type Pt, type Shape } from './layout.js';

export type Place = {
  id: string; name: string;
  /** Гэр бол дотогш нь орно; задгай газар бол хажууд нь зогсоно */
  ger?: { color: string; scale: number; bands: number };
  draw: () => ReactNode;
};
export type PlacedPlace = Place & { at: Pt; angle: number };

/** Баруун дээд завсраас эхэлж, цагийн зүүний дагуу */
export const PLACES: Place[] = [
  { id: 'kitchen', name: 'Хоолны гэр', ger: { color: '#A86A3C', scale: 0.98, bands: 2 }, draw: Bowl },
  { id: 'tea', name: 'Цайны газар', ger: { color: '#7E9B62', scale: 0.8, bands: 1 }, draw: Cup },
  { id: 'rest', name: 'Амралтын гэр', ger: { color: '#6E5F8C', scale: 0.9, bands: 2 }, draw: Moon },
  { id: 'ortoo', name: 'Өртөө', ger: { color: '#8C7A4A', scale: 0.76, bands: 1 }, draw: Flag },
  { id: 'hudag', name: 'Худаг', draw: Well },
  { id: 'ovoo', name: 'Овоо', draw: Ovoo },
  { id: 'uyaa', name: 'Уяа', draw: Hitch },
];

export function placeAll(shape: Shape, gerAngles: number[]): PlacedPlace[] {
  const angles = outerAngles(gerAngles, PLACES.length);
  return PLACES.map((p, i) => ({ ...p, angle: angles[i]!, at: polar(shape, angles[i]!, outerRadius(shape, angles[i]!)) }));
}

export function Outskirts({ places }: { places: PlacedPlace[] }) {
  return (
    <g className="outskirts" aria-hidden="true">
      {places.map(({ id, at, ger, draw }) => (ger ? (
        <g key={id}>
          <Pad x={at.x} y={at.y} color={ger.color} size={ger.scale} />
          <Ger x={at.x} y={at.y} {...ger} />
          <g transform={`translate(${at.x} ${at.y - 20 * ger.scale}) scale(${ger.scale})`}>
            <rect x="-13" y="-10" width="26" height="20" rx="4" className="signboard" />
            {draw()}
          </g>
        </g>
      ) : <g key={id} transform={`translate(${at.x} ${at.y})`}>{draw()}</g>))}
    </g>
  );
}

/* ── Гэрийн хаягны тэмдэг ── */
const INK = '#F0E7D6';

function Bowl() {
  return (
    <g>
      <path d="M -8,-1 L 8,-1 L 5,5 L -5,5 z" fill={INK} />
      <rect x="-9" y="-2.5" width="18" height="1.6" fill={INK} />
      {[-3.5, 0, 3.5].map((x) => <path key={x} d={`M ${x},-4 q 2,-3 0,-6`} stroke={INK} strokeWidth="1.1" fill="none" opacity=".7" />)}
    </g>
  );
}
function Cup() {
  return (
    <g>
      <path d="M -6,-2 L 6,-2 L 4,4 L -4,4 z" fill={INK} />
      <path d="M 6,-1 q 4,1 0,4" stroke={INK} strokeWidth="1.3" fill="none" />
      <path d="M -1,-5 q 2,-3 0,-5" stroke={INK} strokeWidth="1.1" fill="none" opacity=".7" />
    </g>
  );
}
function Moon() {
  return <path d="M 3,-6 a 7,7 0 1 0 0,12 a 5.5,5.5 0 1 1 0,-12 z" fill={INK} />;
}
function Flag() {
  return (
    <g>
      <rect x="-4" y="-7" width="1.6" height="14" fill={WOOD} />
      <path d="M -2.4,-7 L 6,-4.5 L -2.4,-2 z" fill={INK} />
    </g>
  );
}

/* ── Задгай газрууд ── */

/** Уяа — хоёр шон, хөндлөн мод, уясан дээс */
function Hitch() {
  return (
    <g>
      <ellipse cx="0" cy="3" rx="38" ry="9" className="shade" />
      <rect x="-34" y="-26" width="4" height="28" fill={WOOD_DARK} />
      <rect x="30" y="-26" width="4" height="28" fill={WOOD_DARK} />
      <rect x="-34" y="-26" width="68" height="3.5" fill={WOOD} />
      {[-20, -4, 12, 26].map((x) => <path key={x} d={`M ${x},-23 q 3,7 -1,13`} stroke="#6B5A44" strokeWidth="1.4" fill="none" />)}
    </g>
  );
}

/** Худаг — чулуун хүрээ, дам нуруу, хувин */
function Well() {
  return (
    <g>
      <ellipse cx="0" cy="2" rx="26" ry="9" className="shade" />
      <ellipse cx="0" cy="-2" rx="17" ry="7" fill="#4A4A44" />
      <ellipse cx="0" cy="-5" rx="17" ry="7" fill="#6B6B60" />
      <ellipse cx="0" cy="-5" rx="11" ry="4.5" fill="#101512" />
      <rect x="-15" y="-40" width="3" height="36" fill={WOOD_DARK} />
      <rect x="12" y="-40" width="3" height="36" fill={WOOD_DARK} />
      <rect x="-16" y="-42" width="32" height="3" fill={WOOD} />
      <line x1="0" y1="-39" x2="0" y2="-22" stroke="#6B5A44" strokeWidth="1.2" />
      <rect x="-4" y="-22" width="8" height="7" rx="1" fill={WOOD} />
    </g>
  );
}

/** Овоо — чулууны овоолго, мод, хийсэх хадаг */
function Ovoo() {
  const stones: [number, number, number][] = [[-16, -6, 8], [0, -8, 9], [15, -6, 7.5], [-8, -17, 7], [7, -18, 7.5], [0, -27, 6.5]];
  return (
    <g>
      <ellipse cx="0" cy="2" rx="30" ry="10" className="shade" />
      {stones.map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.8} fill={i % 2 ? '#5E5E55' : '#72726A'} />)}
      <rect x="-1.4" y="-58" width="2.8" height="32" fill={WOOD_DARK} />
      {[-52, -46, -40].map((y, i) => (
        <path key={y} d={`M 1.4,${y} q 12,${i % 2 ? 4 : -3} 20,1`} stroke={i % 2 ? FELT : '#6FA8C4'} strokeWidth="2.4" fill="none" opacity=".85" />
      ))}
    </g>
  );
}
