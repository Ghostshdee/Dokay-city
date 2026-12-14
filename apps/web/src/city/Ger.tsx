/* Хотын зургийн барилга: гэр, тавцан, сүлд, үүдний тэмдэг. Цэг бүр нь гэрийн хаалганы доор (0, 0).

   Гэр: цагаан эсгий хана, хар хээт гурван бүслүүр, унь, тооно, хоёр хавтаст модон хаалга.
   Гэрийн өнгө нь дээвэр, бүслүүр, хаалганы хээгээр илэрнэ. Их гэр цагаан, алтан бүслүүртэй. */

export const GOLD = '#C9A227';
export const GOLD_SOFT = '#F0D27A';
export const FELT = '#EFEADC';
export const WOOD = '#B0793C';
export const WOOD_DARK = '#7A5426';
const FELT_ROOF = '#E2DBCA';
const PATTERN = '#2E2C26';

/** Өнгийг эсгийн цагаантай холино */
function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number, t: number) => Math.round(c + (t - c) * amount);
  return `rgb(${mix((n >> 16) & 255, 239)} ${mix((n >> 8) & 255, 234)} ${mix(n & 255, 220)})`;
}

/** Пиксел дүрийн (13×18) хөлийг заасан цэгт тавина */
export const stand = (x: number, y: number, s: number) => `translate(${x - 6.5 * s} ${y - 18 * s}) scale(${s})`;

const TOONO = { y: -64, rx: 15 };
const RIBS = [-44, -31, -16, 0, 16, 31, 44];

type GerProps = {
  x: number; y: number; color: string; scale?: number;
  /** Их гэр — цагаан эсгий, алтан бүслүүр */
  felt?: boolean;
  /** Дотор нь ажил явж байна: хаалга, тооноор гэрэл, утаа */
  lit?: boolean;
  /** Хээт бүслүүрийн тоо */
  bands?: number;
};

export function Ger({ x, y, color, scale = 1, felt = false, lit = false, bands = 3 }: GerProps) {
  const wall = felt ? FELT : tint(color, 0.42);
  const roof = felt ? FELT_ROOF : tint(color, 0.1);
  const dark = felt ? GOLD : PATTERN;
  const lite = felt ? GOLD_SOFT : tint(color, 0.3);
  const toono = { cx: 0, cy: TOONO.y, rx: TOONO.rx, ry: TOONO.rx * 0.42 };

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} className={lit ? 'ger lit' : 'ger'}>
      <ellipse cx="0" cy="5" rx="56" ry="19" className="shade" />
      {lit && <ellipse cx="0" cy="18" rx="46" ry="16" className="doorglow" />}

      {/* Дээвэр, унь */}
      <path d={`M -48,-30 L 0,${TOONO.y - 2} L 48,-30 a 48,17 0 0 1 -96,0 z`} fill={roof} />
      {RIBS.map((rx) => (
        <line
          key={rx} className="uni"
          x1={(rx / 48) * TOONO.rx * 0.9} y1={TOONO.y + 1} x2={rx} y2={-30 + (1 - Math.abs(rx) / 48) * 14}
        />
      ))}
      <path d="M -48,-30 a 48,17 0 0 0 96,0" fill="none" stroke={dark} strokeWidth="2" opacity=".45" />

      {/* Хана, хээт бүслүүр */}
      <path d="M -44,0 v -30 a 44,16 0 0 1 88,0 v 30 a 44,16 0 0 1 -88,0 z" fill={wall} />
      {[-6, -15, -24].slice(0, bands).map((by) => (
        <g key={by} fill="none" strokeWidth={felt ? 5 : 4.5}>
          <path d={`M -44,${by} a 44,16 0 0 0 88,0`} stroke={dark} />
          <path
            d={`M -44,${by} a 44,16 0 0 0 88,0`} stroke={lite}
            strokeDasharray={felt ? undefined : '2 4'} opacity={felt ? 0.3 : 0.9}
          />
        </g>
      ))}

      {/* Хаалга, босго */}
      <rect x="-16" y="-34" width="32" height="46" rx="2" fill={WOOD} stroke={WOOD_DARK} strokeWidth="2" />
      {[-13, 1].map((dx) => (
        <g key={dx}>
          <rect x={dx} y="-31" width="12" height="40" className={lit ? 'doorlight' : 'doorway'} />
          <rect x={dx + 3} y="-26" width="6" height="18" fill="none" stroke={color} strokeWidth="1.5" opacity=".9" />
        </g>
      ))}
      <rect x="-17" y="10" width="34" height="5" rx="2" fill={WOOD_DARK} />

      {/* Тооно, утаа */}
      <ellipse {...toono} fill="#15190F" />
      {lit && <ellipse {...toono} rx={TOONO.rx - 2.5} ry={(TOONO.rx - 2.5) * 0.42} className="toonolight" />}
      <ellipse {...toono} fill="none" stroke={felt ? GOLD : WOOD_DARK} strokeWidth="2.5" />
      {lit && (
        <g className="smoke">
          {[4.5, 6, 3.6, 5.2].map((r) => <circle key={r} cx="0" cy={TOONO.y - 2} r={r} />)}
        </g>
      )}
    </g>
  );
}

/** Гэрийн доорх дугуй тавцан */
export function Pad({ x, y, color, lit, size = 1 }: { x: number; y: number; color: string; lit?: boolean; size?: number }) {
  return (
    <ellipse
      cx={x} cy={y} rx={84 * size} ry={37 * size}
      className={`tile${lit ? ' tile-lit' : ''}`} style={{ ['--tile' as string]: color }}
    />
  );
}

/** Сүлд — хар эсвэл цагаан. Жадан үзүүр, дугуй суурь, дэлний хялгас. */
export function Sulde({ x, y, dark }: { x: number; y: number; dark: boolean }) {
  const hair = dark ? '#1C1C1A' : FELT;
  return (
    <g transform={`translate(${x} ${y})`} className="sulde">
      <rect x="-1.5" y="-58" width="3" height="58" fill={WOOD_DARK} />
      <path d="M -2.5,-72 L 0,-80 L 2.5,-72 L 0,-68 z" fill="#C4CEC8" />
      <ellipse cx="0" cy="-62" rx="16" ry="4.5" fill={hair} />
      {[-13, -9, -5, 0, 5, 9, 13].map((tx) => (
        <line key={tx} x1={tx} y1="-61" x2={tx * 1.35} y2={-46 + Math.abs(tx) * 0.5} stroke={hair} strokeWidth="1.6" />
      ))}
      <ellipse cx="0" cy="-64" rx="6" ry="2.6" fill={GOLD} />
    </g>
  );
}

/** Гэрийн дээрх анхааруулга. Өнгөнөөс гадна дүрсээрээ ялгарна. */
export function StateMarker({ kind }: { kind: 'waiting' | 'broken' }) {
  return (
    <g className={`state-marker state-marker-${kind}`}>
      {kind === 'waiting' ? <path d="M 0,-13 L 13,11 H -13 Z" /> : <rect x="-12" y="-12" width="24" height="24" rx="4" />}
      <text x="0" y="7" textAnchor="middle">{kind === 'waiting' ? '!' : '×'}</text>
    </g>
  );
}
