/* Гэрийн хойморт өлгөх сүлд — city.json → owner.portrait хоосон үед.
   Голд нь есөн хөлт цагаан туг («Нууц товчоо» §202), доор нь гэрийн өнгөт зурвас. */

const GOLD = '#C9A227';
const GOLD_LIT = '#F0D27A';
const FOOT = 262;

/** Нэг туг: жад, дугуй, цагаан дэл, иш. `y` — дэлийн дээд захын байрлал. */
function Tug({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2.5" y="0" width="5" height={(FOOT - y) / s} fill="#8C6E14" />
      <path d="M0 -62 C8 -47 10 -36 0 -18 C-10 -36 -8 -47 0 -62 z" fill={GOLD_LIT} />
      <path d="M-15 -20 C-19 -33 -13 -41 -10 -48 C-8 -37 -8 -28 0 -17 C8 -28 8 -37 10 -48 C13 -41 19 -33 15 -20 z" fill={GOLD} />
      <rect x="-20" y="-16" width="40" height="9" rx="4.5" fill={GOLD} />
      <path
        d="M-18 -7 C-31 20 -27 66 -13 108 C-9 96 -8 86 -6 74 C-4 94 -2 108 0 122 C2 108 4 94 6 74 C8 86 9 96 13 108 C27 66 31 20 18 -7 z"
        fill="#F2EFE4"
      />
      <path
        d="M-11 -5 C-17 24 -16 58 -11 88 M-4 -5 C-6 26 -6 52 -5 70 M4 -5 C6 26 6 52 5 70 M11 -5 C17 24 16 58 11 88"
        fill="none" stroke="#C4CBC0" strokeWidth="1.8"
      />
    </g>
  );
}

export function Emblem({ x, y, w, h, color }: { x: number; y: number; w: number; h: number; color: string }) {
  return (
    <svg className="emblem" x={x} y={y} width={w} height={h} viewBox="0 0 432 326" preserveAspectRatio="xMidYMid slice">
      <rect width="432" height="326" fill="#0D1B19" />
      <ellipse cx="216" cy="150" rx="190" ry="130" fill="#16302B" opacity=".7" />
      <rect x="7" y="7" width="418" height="312" fill="none" stroke={GOLD} strokeWidth="5" />
      <rect x="15" y="15" width="402" height="296" fill="none" stroke={GOLD} strokeWidth="1.5" opacity=".6" />
      {[4, 3, 2, 1].flatMap((k) => [-1, 1].map((side) => (
        <Tug key={side * k} x={216 + side * (14 + k * 42)} y={108 + k * 15} s={0.66 - k * 0.055} />
      )))}
      <Tug x={216} y={92} s={1.06} />
      <rect x="36" y={FOOT} width="360" height="4" fill={GOLD} />
      <rect x="36" y={FOOT + 12} width="360" height="12" fill={color} />
    </svg>
  );
}
