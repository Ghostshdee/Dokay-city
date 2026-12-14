/* Газар, зам. Их гэрээс гэр бүр рүү зам гарч, ажилтай гэрийнх нь гэрэлтэнэ. */
import type { Department } from '../api/types.js';
import { laneOf, roadOf, type Pt, type Shape } from './layout.js';

const CELL = 64;

export function Ground({ shape, seats, busy }: { shape: Shape; seats: { dept: Department; at: Pt }[]; busy: Set<string> }) {
  const { radius, squash } = shape;
  const row = CELL * squash;
  const lane = laneOf(shape);
  const far = radius + 340;
  const ring = `M ${-lane} 0 a ${lane} ${lane * squash} 0 1 0 ${lane * 2} 0 a ${lane} ${lane * squash} 0 1 0 ${-lane * 2} 0`;
  return (
    <>
      <defs>
        <radialGradient id="nightsky" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#17241B" />
          <stop offset="100%" stopColor="#0A0F0C" stopOpacity="0" />
        </radialGradient>
        <pattern id="grid" patternUnits="userSpaceOnUse" width={CELL} height={row}>
          <path d={`M 0 ${row / 2} L ${CELL / 2} 0 L ${CELL} ${row / 2} L ${CELL / 2} ${row} z`} className="grid-line" />
          <circle cx={CELL / 2} cy="0" r="1.1" className="grid-node" />
        </pattern>
        <radialGradient id="gridfade">
          <stop offset="0%" stopColor="#fff" />
          <stop offset="70%" stopColor="#fff" stopOpacity=".55" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="gridmask"><ellipse rx={far} ry={far * squash} fill="url(#gridfade)" /></mask>
        <radialGradient id="warmglow">
          <stop offset="0%" stopColor="#F0D27A" stopOpacity=".5" />
          <stop offset="100%" stopColor="#F0D27A" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className="ground" aria-hidden="true">
        <ellipse rx={radius + 300} ry={(radius + 300) * squash} fill="url(#nightsky)" />
        <ellipse rx={radius + 150} ry={(radius + 150) * squash} className="plaza" />
        <rect x={-far} y={-far * squash} width={far * 2} height={far * 2 * squash} fill="url(#grid)" mask="url(#gridmask)" />
        {[0.42, 0.72, 1].map((k) => (
          <ellipse key={k} rx={radius * k} ry={radius * k * squash} className="plazaring" />
        ))}
      </g>

      <g className="roads" aria-hidden="true">
        <path d={ring} className="ring" />
        <path d={ring} className="energy-ring" />
        {seats.map(({ dept, at }) => {
          const live = busy.has(dept.id);
          return (
            <g key={dept.id} style={{ ['--dept' as string]: dept.color }}>
              <path id={`road-${dept.id}`} d={roadOf(shape, at)} className={`road${live ? ' road-live' : ''}`} />
              <path d={roadOf(shape, at)} className={`energy${live ? ' energy-live' : ''}`} />
            </g>
          );
        })}
      </g>
    </>
  );
}
