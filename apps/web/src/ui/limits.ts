/* Ашиглалтын хязгаар. Ирсэн хувь нь тухайн агшны зураг тул цонх шинэчлэгдсэний дараа
   хуучин хувийг харуулахгүй: «91%» гэж улайгаад байвал худлаа болно. */

import type { LimitWindow } from '../api/types.js';
import { hm } from './format.js';

export type LimitView = {
  /** null — цонх шинэчлэгдсэн, одоогийн хувь тодорхойгүй */
  pct: number | null;
  level: '' | 'warm' | 'hot' | 'stale';
  foot: string;
};

/** «4 цаг 6 минутын дараа» */
export function untilMn(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min} минутын дараа`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} цаг ${min % 60} минутын дараа`;
  return `${Math.floor(h / 24)} хоног ${h % 24} цагийн дараа`;
}

/** resetsAt нь секундээр, now нь миллисекундээр. */
export function limitView(w: LimitWindow, now: number): LimitView {
  const resetMs = w.resetsAt * 1000;
  if (resetMs <= now) {
    return {
      pct: null,
      level: 'stale',
      foot: `Шинэчлэгдсэн: ${hm(new Date(resetMs).toISOString())}. Шинэ хувь дараагийн даалгавраар ирнэ`,
    };
  }
  const pct = Math.min(100, Math.round(w.utilization * 100));
  const level = pct >= 90 ? 'hot' : pct >= 70 ? 'warm' : '';
  return { pct, level, foot: `${untilMn(resetMs - now)} шинэчлэгдэнэ` };
}
