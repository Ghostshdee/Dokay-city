/* Гэрийн дотор талын байрлал. Зөвхөн тооцоо: зураг нь GerFront.tsx, тавилга нь GerProps.tsx.

   Агентууд арын хана руу нуруугаа өгч, хагас тойргоор сууна. Аравтын ноён голд,
   хөргийн доор; бусад нь хоёр тийш урагшилна. Дэвсгэр зураг 2688×1520, бүх
   координат тэр зургийн пикселээр — SVG-ийн viewBox ижил тул хамтдаа томорно. */

export const STAGE = { w: 2688, h: 1520 };

/** Ширээн дээр тавьж болох эд зүйлс. departments.json → scene.items-д эдгээрээс сонгоно. */
export const SCENE_ITEMS = [
  'book', 'scroll', 'hammer', 'gear', 'abacus', 'coins', 'chart', 'map', 'flag', 'slate', 'shield', 'key',
] as const;

export type Scene = { image: string; frame: { x: number; y: number; w: number; h: number }; items?: string[] };

/** Өөрийн зураггүй гэрт хэрэглэх ерөнхий дэвсгэр */
export const DEFAULT_SCENE = {
  image: '/ger/ger-bg.webp',
  frame: { x: 1123, y: 406, w: 440, h: 331 },
  items: ['book', 'scroll'],
};

export const sceneOf = (s: Scene | undefined): Required<Scene> => ({
  image: s?.image ?? DEFAULT_SCENE.image,
  frame: s?.frame ?? DEFAULT_SCENE.frame,
  items: s?.items?.length ? s.items : DEFAULT_SCENE.items,
});

/** Хагас тойрог: голын цэг ард, хоёр үзүүр нь урагш.
    x = cx + rx·sin θ,  y = backY + depth·(1 − cos θ) */
export const ARC = { cx: 1344, rx: 900, backY: 1045, depth: 205, maxDeg: 78, stepDeg: 27 };

/** Дүрийн томрол — ард нь бага, урд нь том */
export const SCALE = { back: 8.2, front: 10 };

/** Зуухны гал — ажилтай үед гэрэлтэнэ */
export const FIRE = { x: 1344, y: 1395 };

export type Slot = { x: number; y: number; s: number; deg: number };

/** n суудал, суух дарааллаар: эхнийх нь голд хамгийн ард, дараагийнх нь хоёр тийш ээлжилнэ */
export function arcSlots(n: number): Slot[] {
  if (n <= 0) return [];
  const step = n > 1 ? Math.min(ARC.stepDeg, (2 * ARC.maxDeg) / (n - 1)) : 0;
  const mid = (n - 1) / 2;
  return Array.from({ length: n }, (_, k) => k)
    .sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b)
    .map((k) => {
      const deg = (k - mid) * step;
      const t = (deg * Math.PI) / 180;
      const y = ARC.backY + ARC.depth * (1 - Math.cos(t));
      const f = (y - ARC.backY) / ARC.depth;           /* 0 — хамгийн ард, 1 — хамгийн урд */
      return { x: ARC.cx + ARC.rx * Math.sin(t), y, s: SCALE.back + (SCALE.front - SCALE.back) * f, deg };
    });
}

/** Ард байгаа нь эхэлж зурагдана — давхцвал урдах нь харагдана */
export const drawOrder = <T extends { slot: Slot }>(xs: T[]): T[] => [...xs].sort((a, b) => a.slot.y - b.slot.y);

type Seatable = { id: string; status: string };

/** Суух дараалал: ноён, идэвхтэй, нөөцийн. Бүлэг дотроо тохиргооны дарааллаар. */
export function seatOrder<T extends Seatable>(agents: T[], leader: string | null): T[] {
  const rank = (a: T) => (a.id === leader ? 0 : a.status === 'active' ? 1 : 2);
  return agents
    .map((a, i) => ({ a, i }))
    .sort((x, y) => rank(x.a) - rank(y.a) || x.i - y.i)
    .map((x) => x.a);
}

/** Ширээний хэмжээ (нэгж нь дүрийн пиксел) */
export const DESK = { w: 24, top: 7.2, panel: 6.2 };

/** Ширээн дээрх нэрийн үсгийн хэмжээ — урт нэр жижгэрч, хавтангаас халихгүй */
export function nameSize(name: string, s: number): number {
  const room = DESK.w * s - 3 * s;
  return Math.min(3.9 * s, room / Math.max(1, name.length * 0.58));
}
