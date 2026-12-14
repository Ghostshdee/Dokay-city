/* Хотын байрлалын тооцоо. Зургаас тусдаа тул тестлэхэд хялбар.

   Их гэр голд нь (0, 0), бусад гэр түүнийг тойрон тэнцүү зайтай. Хажуугаас нь
   харж байгаа тул тойрог зууван болж шахагдана. Өнцөг градусаар, цагийн зүүний
   дагуу: −90° хойд, 0° баруун гар тал, 90° урд тал. */

export type Pt = { x: number; y: number };
/** Тойргийн радиус ба босоо шахалт (1 — жинхэнэ тойрог) */
export type Shape = { radius: number; squash: number };

/** Утсанд нарийн, өндөр; компьютерт өргөн, намхан. Гэр олширвол тойрог томорно. */
export const shapeOf = (gers: number, phone = false): Shape => (phone
  ? { radius: Math.max(330, gers * 44), squash: 0.8 }
  : { radius: Math.max(400, gers * 46), squash: 0.44 });

const rad = (deg: number) => (deg * Math.PI) / 180;
export const polar = ({ squash }: Shape, deg: number, r: number): Pt =>
  ({ x: Math.cos(rad(deg)) * r, y: Math.sin(rad(deg)) * r * squash });
/** Бодит цэгээс өнцөг рүү — тойргийн гаднах гэрт ч тохирно */
export const angleOf = ({ squash }: Shape, p: Pt) => (Math.atan2(p.y / squash, p.x) * 180) / Math.PI;

/** Эхний гэрийн өнцөг. Урд тал (90°) үргэлж чөлөөтэй: тэнд Зарлигч зогсоно. */
export const startAngle = (total: number) => -90 + (total >= 2 && total % 2 === 0 ? 180 / total : 0);

/** Гэр бүрийн байр, тохиргооны дарааллаар. `cityPosition`-той гэр тойргоос гадуур тогтмол зогсоно. */
export function gerSpots(shape: Shape, departments: { cityPosition?: Pt }[]): Pt[] {
  const total = departments.filter((d) => !d.cityPosition).length;
  let i = 0;
  return departments.map((d) => d.cityPosition ?? polar(shape, startAngle(total) + (i++ * 360) / total, shape.radius));
}

/** Гэрүүдийг тойрсон өртөөний зам */
export const laneOf = ({ radius }: Shape) => radius + 96;

/** Зургийн хүрээ — гадна газрууд, шошгууд бүгд багтана */
export function stageOf(shape: Shape, spots: Pt[], phone = false) {
  const ry = shape.radius * shape.squash;
  const reach = (side: number) => Math.max(0, ...spots.map((p) => Math.abs(p.x) + side));
  return phone
    ? { w: 2 * Math.max(shape.radius + 112, reach(90)), h: 2 * ry + 226, cy: 0 }
    : { w: 2 * Math.max(shape.radius + 272, reach(110)), h: 2 * ry + 338, cy: -22 };
}

/* ── Гадна газрууд ── */

/** Гадна тойргийн m газрын өнцөг: хоёр гэрийн дундах завсар бүрд нэг. Завсар дутвал
    хамгийн том завсруудад хоёр хоёроор, илүү бол заримыг нь хоосон үлдээнэ. */
export function outerAngles(gers: number[], m: number): number[] {
  if (!gers.length) return Array.from({ length: m }, (_, k) => -90 + ((k + 0.5) * 360) / m);
  const start = gers[0]!;
  const sorted = gers.map((a) => start + (((a - start) % 360) + 360) % 360).sort((a, b) => a - b);
  const gaps = sorted.map((from, i) => ({ from, size: (sorted[i + 1] ?? start + 360) - from }));
  const n = gaps.length;
  if (n >= m) {
    return Array.from({ length: m }, (_, k) => {
      const g = gaps[Math.floor(((k + 0.5) * n) / m)]!;
      return g.from + g.size / 2;
    });
  }
  const bySize = gaps.map((_, i) => i).sort((a, b) => gaps[b]!.size - gaps[a]!.size || a - b);
  return gaps.flatMap((g, i) => {
    const count = Math.floor(m / n) + (bySize.indexOf(i) < m % n ? 1 : 0);
    return Array.from({ length: count }, (_, j) => g.from + (g.size * (j + 1)) / (count + 1));
  });
}

/** Гадна газрын зай. Диагональд ба хойд талд гэрийн шошго, дүрүүд зай эзэлдэг тул цааш тавина. */
export const outerRadius = ({ radius }: Shape, deg: number) =>
  radius + 180 + 110 * Math.abs(Math.sin(rad(2 * deg))) + (Math.sin(rad(deg)) < -0.5 ? 30 : 0);

/* ── Замууд ── */

const path = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
const lengthOf = (pts: Pt[]) =>
  pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y), 0);

/** Гэрээс Их гэр рүү чиглэсэн зам. Хоёр үзүүрийг нь тайрсан тул элч гэрийн дээгүүр явахгүй. */
export function roadOf(shape: Shape, p: Pt): string {
  const deg = angleOf(shape, p);
  return path([polar(shape, deg, Math.hypot(p.x, p.y / shape.squash) - 92), polar(shape, deg, 128)]);
}

/** a-аас b хүртэл богино талаар нь, 8°-ийн алхамтай нум */
function arc(shape: Shape, a: number, b: number, r: number): Pt[] {
  const d = ((((b - a) % 360) + 540) % 360) - 180;
  const steps = Math.max(1, Math.ceil(Math.abs(d) / 8));
  return Array.from({ length: steps }, (_, k) => polar(shape, a + (d * (k + 1)) / steps, r));
}

/** Өртөөний морьтны зам: эх гэрийн үүднээс тойрог зам руу гарч, богино талаар хүлээн авагчийн үүдэнд */
export function relayRoute(shape: Shape, from: Pt, to: Pt): { d: string; length: number } {
  const lane = laneOf(shape);
  const a = angleOf(shape, from);
  const b = angleOf(shape, to);
  const same = from.x === to.x && from.y === to.y;
  const pts = [
    from, polar(shape, a, lane),
    ...(same ? [...arc(shape, a, a + 24, lane), ...arc(shape, a + 24, a, lane)] : arc(shape, a, b, lane)),
    to,
  ];
  return { d: path(pts), length: lengthOf(pts) };
}

export type Trip = {
  /** animateMotion-ы зам, зогсолтууд, нийт хугацаа (сек) */
  d: string; keyPoints: string; keyTimes: string; dur: number;
  /** Гэрт орж гарах бол дотор нь байх хугацаанд үл харагдана */
  inside: { values: string; keyTimes: string } | null;
};

/** Чөлөөтэй агентын айлчлал: гэрийнхээ үүднээс гадна газарт очиж, `stay` сек болоод буцна,
    дараа нь `rest` сек амарна. Зам тэгш хэмтэй тул очих газар яг хагаст нь. */
export function visitTrip(shape: Shape, o: {
  from: Pt; angle: number; speed: number; stay: number; rest: number; enter: boolean;
}): Trip {
  const lane = laneOf(shape);
  const home = angleOf(shape, o.from);
  const out = [
    o.from, polar(shape, home, lane), ...arc(shape, home, o.angle, lane),
    polar(shape, o.angle, outerRadius(shape, o.angle) - 26),
  ];
  const walk = Math.max(4, lengthOf(out) / o.speed);
  const dur = walk * 2 + o.stay + o.rest;
  const at = (t: number) => (t / dur).toFixed(4);
  const fade = dur * 0.004;
  return {
    d: path([...out, ...out.slice(0, -1).reverse()]),
    dur,
    keyPoints: '0;0.5;0.5;1;1',
    keyTimes: `0;${at(walk)};${at(walk + o.stay)};${at(walk * 2 + o.stay)};1`,
    inside: o.enter ? {
      values: '1;1;0;0;1;1',
      keyTimes: `0;${at(walk)};${at(walk + fade)};${at(walk + o.stay - fade)};${at(walk + o.stay)};1`,
    } : null,
  };
}
