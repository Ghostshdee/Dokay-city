/* Шошгууд. Зургийг ойртуулахад ч дэлгэц дээрх хэмжээ нь тогтмол: `unit` нь нэг пикселд
   ногдох зургийн нэгж. Хойд талын гэрийн шошго дээрээ, бусдынх доороо байрлана. */
import type { Pt } from './layout.js';

export type Tone = 'live' | 'wait' | 'error';
export type GerLabel = { id: string; name: string; note: string | null; tone?: Tone; at: Pt };

const LINE = 15;

/** Шошгоны эхний мөрийн байр, доор нь зогсох дүрүүдийн хөлийн түвшин */
export function labelPlace(at: Pt, unit: number, lines: number) {
  const north = at.y < 0;
  const first = north ? at.y - 76 - (lines - 1) * LINE * unit : at.y + 41 + 11 * unit;
  return { first, feet: north ? at.y + 66 : first + ((lines - 1) * LINE + 5) * unit + 28 };
}

function Label({ x, y, unit, name, note, tone, className = '' }: {
  x: number; y: number; unit: number; name: string; note?: string | null; tone?: Tone; className?: string;
}) {
  const width = (note?.length ?? 0) * 6 + 16;
  return (
    <g className={`label ${className} ${tone ?? ''}`} transform={`translate(${x} ${y}) scale(${unit})`}>
      <text className="label-name">{name}</text>
      {note && tone && <rect x={-width / 2} y={LINE - 12} width={width} height="17" rx="8.5" />}
      {note && <text className="label-note" y={LINE}>{note}</text>}
    </g>
  );
}

export function Labels({ gers, heart, commander, places, unit }: {
  gers: GerLabel[];
  heart: Omit<GerLabel, 'at'> | null;
  commander: string | null;
  places: { id: string; name: string; at: Pt; ger?: { scale: number } }[];
  unit: number;
}) {
  return (
    <g className="labels" aria-hidden="true">
      {places.map((p) => (
        <Label
          key={p.id} className="label-place" name={p.name} unit={unit} x={p.at.x}
          y={p.at.y < 0 && p.ger ? p.at.y - 74 * p.ger.scale : p.at.y + (p.ger ? 34 * p.ger.scale : 14) + 11 * unit}
        />
      ))}
      {gers.map((g) => <Label key={g.id} {...g} x={g.at.x} y={labelPlace(g.at, unit, g.note ? 2 : 1).first} unit={unit} />)}
      {commander && <Label className="label-commander" name={commander} x={0} y={100 + 10 * unit} unit={unit} />}
      {heart && <Label {...heart} className="label-heart" x={0} y={100 + (commander ? 27 : 12) * unit} unit={unit} />}
    </g>
  );
}
