import type { LimitWindow } from '../api/types.js';
import { limitView } from '../ui/limits.js';

/** Ашиглалтын хязгаарын нэг цонх */
export function LimitBar({ name, window }: { name: string; window?: LimitWindow }) {
  if (!window) return null;
  const v = limitView(window, Date.now());
  return (
    <div className="limit">
      <div className="limit-head"><span>{name}</span><b className={v.level}>{v.pct === null ? '…' : `${v.pct}%`}</b></div>
      <div className="limit-track"><div className={v.level} style={{ width: `${v.pct ?? 0}%` }} /></div>
      <small>{v.foot}</small>
    </div>
  );
}
