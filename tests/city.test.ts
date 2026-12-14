import { describe, expect, it } from 'vitest';
import {
  angleOf, gerSpots, laneOf, outerAngles, polar, relayRoute, roadOf, shapeOf, stageOf, type Pt, type Shape,
} from '../apps/web/src/city/layout.js';
import { PLACES, placeAll } from '../apps/web/src/city/outskirts.js';

/** Хэдэн ч гэртэй хот эвтэйхэн харагдах ёстой: шинэ гэр нэмэхэд байрлалыг гараар засах шаардлагагүй */
const TOTALS = [1, 2, 3, 5, 6, 7, 8, 11, 14];
const PHONES = [false, true];
const each = (check: (shape: Shape, spots: Pt[], total: number, phone: boolean) => void) => {
  for (const phone of PHONES) for (const total of TOTALS) {
    const shape = shapeOf(total, phone);
    check(shape, gerSpots(shape, Array.from({ length: total }, () => ({}))), total, phone);
  }
};
/** Төвөөс газар дээрх жинхэнэ зай — шахалтыг буцааж тооцно */
const reach = ({ squash }: Shape, p: Pt) => Math.hypot(p.x, p.y / squash);
const points = (d: string): Pt[] => [...d.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));

type Box = { left: number; right: number; top: number; bottom: number };
const gerBox = (p: Pt, size = 1): Box => ({ left: p.x - 56 * size, right: p.x + 56 * size, top: p.y - 70 * size, bottom: p.y + 20 * size });
const apart = (a: Box, b: Box) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

describe('гэрүүдийн байр', () => {
  it('гэр бүр төвөөс ижил зайд, эхнийх нь урд талд гарахгүй', () => {
    each((shape, spots, total) => {
      for (const p of spots) expect(reach(shape, p)).toBeCloseTo(shape.radius, 6);
      expect(spots[0]!.y, `${total} гэр`).toBeLessThanOrEqual(0);
    });
  });

  it('урд тал чөлөөтэй: тэнд Зарлигч зогсоно', () => {
    each((shape, spots) => {
      for (const p of spots) if (p.y > 0) expect(Math.abs(p.x)).toBeGreaterThan(shape.radius * 0.2);
    });
  });

  it('гэрүүд бие биеэ ч, Их гэрийг ч халхлахгүй', () => {
    each((_, spots, total, phone) => {
      const boxes = spots.map((p) => gerBox(p));
      boxes.forEach((a, i) => {
        for (const b of boxes.slice(i + 1)) expect(apart(a, b), `${total} гэр, утас ${phone}`).toBe(true);
        expect(apart(a, gerBox({ x: 0, y: 0 }, 1.5)), `${total} гэр, утас ${phone}`).toBe(true);
      });
    });
  });

  it('гэргүй хотод ч унахгүй', () => expect(gerSpots(shapeOf(0), [])).toEqual([]));

  it('cityPosition-той гэр тогтмол цэгт, бусад нь байрандаа', () => {
    const shape = shapeOf(7);
    const ring = Array.from({ length: 7 }, () => ({}));
    const fixed = { x: 620, y: -150 };
    expect(gerSpots(shape, [...ring, { cityPosition: fixed }])).toEqual([...gerSpots(shape, ring), fixed]);
    expect(gerSpots(shape, [{}, { cityPosition: fixed }, {}]))
      .toEqual([gerSpots(shape, [{}, {}])[0], fixed, gerSpots(shape, [{}, {}])[1]]);
  });

  it('өнцөг ба цэг хоорондоо буцаж хөрвөнө', () => {
    for (const deg of [-170, -90, -12, 0, 45, 133]) expect(angleOf(shapeOf(7), polar(shapeOf(7), deg, 500))).toBeCloseTo(deg, 6);
  });
});

describe('зургийн хүрээ', () => {
  it('гэр, шошго, захын газар бүгд багтана', () => {
    each((shape, spots, total, phone) => {
      const { w, h, cy } = stageOf(shape, spots, phone);
      /* Дээд, доод зах — хамгийн гадна талын шошготой нь */
      const all = spots.map((at) => ({ at, up: 103, down: 72 }));
      if (!phone) {
        for (const { at, ger } of placeAll(shape, spots.map((p) => angleOf(shape, p)))) {
          all.push({ at, up: ger ? 74 * ger.scale + 12 : 60, down: ger ? 34 * ger.scale + 16 : 30 });
        }
      }
      for (const { at, up, down } of all) {
        const note = `${total} гэр, утас ${phone}, ${Math.round(at.x)}:${Math.round(at.y)}`;
        expect(Math.abs(at.x) + 56, note).toBeLessThanOrEqual(w / 2);
        expect(at.y - up, note).toBeGreaterThanOrEqual(cy - h / 2);
        expect(at.y + down, note).toBeLessThanOrEqual(cy + h / 2);
      }
    });
  });
});

describe('захын газрууд', () => {
  it('гэрүүдийн завсарт тэнцүү хуваагдана', () => {
    for (const total of TOTALS) {
      const gers = Array.from({ length: total }, (_, i) => -90 + (i * 360) / total);
      const angles = outerAngles(gers, PLACES.length);
      expect(angles).toHaveLength(PLACES.length);
      for (const a of angles) for (const g of gers) expect(Math.abs((((a - g) % 360) + 540) % 360 - 180)).toBeGreaterThan(5);
    }
    expect(outerAngles([], 4)).toEqual([-45, 45, 135, 225]);
  });

  it('аль ч гэр, бусад захын газартай давхцахгүй', () => {
    for (const total of [5, 6, 7, 8, 9, 10, 11]) {
      const shape = shapeOf(total);
      const spots = gerSpots(shape, Array.from({ length: total }, () => ({})));
      const boxes = placeAll(shape, spots.map((p) => angleOf(shape, p)))
        .map((p) => ({ name: p.name, box: gerBox(p.at, p.ger?.scale ?? 0.7) }));
      boxes.forEach(({ name, box }, i) => {
        for (const p of spots) expect(apart(box, gerBox(p)), `${total} гэр: ${name}`).toBe(true);
        for (const other of boxes.slice(i + 1)) expect(apart(box, other.box), `${total} гэр: ${name} ба ${other.name}`).toBe(true);
      });
    }
  });
});

describe('замууд', () => {
  it('гэрээс Их гэр рүүх зам хоёр гэрийн гадна талд дуусна', () => {
    each((shape, spots) => {
      for (const p of spots) {
        const [from, to] = points(roadOf(shape, p));
        expect(reach(shape, from!)).toBeCloseTo(shape.radius - 92, 0);
        expect(reach(shape, to!)).toBeCloseTo(128, 0);
      }
    });
  });

  it('өртөөний морьтон үүднээс үүд рүү, гэрүүдийн гадуур, богино талаараа давхина', () => {
    const shape = shapeOf(7);
    const spots = gerSpots(shape, Array.from({ length: 7 }, () => ({})));
    const route = (to: number) => relayRoute(shape, spots[0]!, spots[to]!);
    const all = points(route(3).d);
    expect(all[0]!.x).toBeCloseTo(spots[0]!.x, 0);
    expect(all.at(-1)!.y).toBeCloseTo(spots[3]!.y, 0);
    for (const p of all.slice(1, -1)) expect(reach(shape, p)).toBeCloseTo(laneOf(shape), 0);
    expect(route(1).length).toBeLessThan(route(3).length);
    expect(route(6).length).toBeLessThan(route(3).length);
  });

  it('нэг гэрийн дотор дамжуулсан ч зам хоосон биш', () => {
    const shape = shapeOf(7);
    const at = polar(shape, -90, shape.radius);
    expect(relayRoute(shape, at, at).length).toBeGreaterThan(100);
  });
});
