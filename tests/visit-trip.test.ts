import { describe, expect, it } from 'vitest';
import { gerSpots, laneOf, shapeOf, visitTrip } from '../apps/web/src/city/layout.js';

const shape = shapeOf(7);
const spots = gerSpots(shape, Array.from({ length: 7 }, () => ({})));
const from = spots[2]!;
const trip = (enter: boolean) => visitTrip(shape, { from, angle: -40, speed: 20, stay: 40, rest: 60, enter });
const times = (s: string) => s.split(';').map(Number);
const points = (d: string) => [...d.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));

describe('чөлөөтэй агентын айлчлал', () => {
  it('гэрийнхээ үүднээс гарч, хагаст нь очоод, ирсэн замаараа буцна', () => {
    const all = points(trip(false).d);
    expect(trip(false).keyPoints).toBe('0;0.5;0.5;1;1');
    expect(all).toEqual([...all].reverse());
    expect(all[0]!.x).toBeCloseTo(from.x, 0);
    expect(all[0]!.y).toBeCloseTo(from.y, 0);
  });

  it('очсон газраа зогсож, гэртээ ирээд амарна', () => {
    const { dur, keyTimes, inside } = trip(false);
    const [, arrive, leave, home] = times(keyTimes);
    expect(leave! - arrive!).toBeCloseTo(40 / dur, 3);
    expect(1 - home!).toBeCloseTo(60 / dur, 3);
    expect(inside).toBeNull();
  });

  it('гэрт айлчилбал дотор нь байх хугацаанд үл харагдана', () => {
    const { inside, keyTimes } = trip(true);
    const t = times(inside!.keyTimes);
    expect(inside!.values.split(';')).toHaveLength(t.length);
    expect(t).toEqual([...t].sort((a, b) => a - b));
    expect(t[1]).toBe(times(keyTimes)[1]);
    expect(t[4]).toBe(times(keyTimes)[2]);
  });

  it('бусад гэрийн дээгүүр алхахгүй: гэрээс гарсны дараа тойрог замаас дотогш орохгүй', () => {
    const reach = points(trip(true).d).slice(1, -1).map((p) => Math.hypot(p.x, p.y / shape.squash));
    expect(Math.min(...reach)).toBeGreaterThanOrEqual(laneOf(shape) - 1);
  });
});
