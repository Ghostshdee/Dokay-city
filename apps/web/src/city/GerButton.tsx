/* Гэрийн товч: хулгана, гар, хүрэлтээр дарагдана. Анхааруулгын тэмдэг дээврийн баруун талд. */
import type { ReactNode } from 'react';
import type { Department } from '../api/types.js';
import { StateMarker } from './Ger.js';
import type { districtState } from './city-state.js';
import type { Pt } from './layout.js';

type Props = {
  dept: Department; at: Pt; agents: number;
  state: ReturnType<typeof districtState>;
  picked: boolean;
  /** Зарлигч саяхан энд ажил өгсөн */
  summoned: boolean;
  onPick: (id: string) => void;
  /** Танилцуулах картыг гаргана, `null` — хураана */
  onHover: (dept: Department | null, at: Pt) => void;
  children: ReactNode;
};

export function GerButton({ dept, at, agents, state, picked, summoned, onPick, onHover, children }: Props) {
  const classes = [
    'district-iso', dept.isHeart && 'heart', (state.working || state.waiting) && 'live', picked && 'on', summoned && 'summoned',
  ].filter(Boolean).join(' ');
  return (
    <g
      className={classes} style={{ ['--dept' as string]: dept.color }}
      role="button" tabIndex={0} aria-pressed={picked}
      aria-label={[`${dept.building}. ${dept.duty} ${agents} агент.`, state.labels].filter(Boolean).join(' ')}
      onClick={() => { onHover(null, at); onPick(dept.id); }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();                      /* Space хуудсыг гүйлгэхгүй */
        onHover(null, at);
        onPick(dept.id);
      }}
      onPointerEnter={(e) => { if (e.pointerType !== 'touch') onHover(dept, at); }}
      onPointerLeave={() => onHover(null, at)}
      onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onHover(dept, at); }}
      onBlur={() => onHover(null, at)}
    >
      {children}
      <g aria-hidden="true" transform={`translate(${at.x + 52} ${at.y - 46})`}>
        {state.waiting && <StateMarker kind="waiting" />}
        {state.broken && <g transform={`translate(0 ${state.waiting ? 30 : 0})`}><StateMarker kind="broken" /></g>}
      </g>
    </g>
  );
}
