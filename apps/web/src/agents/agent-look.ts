/* Агентын төрх: бүс (загвар), багаж (ажил), эмжээр ба төмөр (хүн бүр өөр).
   Зургийг нь pixel-maps.ts, дэлгэцэнд буулгахыг PixelAgent.tsx хийнэ. */

export type Tier = 'opus' | 'sonnet' | 'haiku';

/** Гартаа барих багаж. agents.json-ийн `tool` талбарт эдгээрийн аль нэгийг бичнэ. */
export const HELD_TOOLS = [
  'magnifier', 'wrench', 'clipboard', 'shield', 'quill', 'staff', 'coin', 'book', 'brush', 'flag', 'bag',
] as const;
export type HeldTool = (typeof HELD_TOOLS)[number] | 'none';

export type AgentLook = { tier: Tier; leader: boolean; tool: HeldTool; trim: string; metal: string };

/** Бүсний өнгө [үндсэн, гэрэлтэй, сүүдэр] — загвараар */
export const TIER_BELT: Record<Tier, [string, string, string]> = {
  opus: ['#D4A62A', '#F4D46A', '#8C6A14'],
  sonnet: ['#B9C3BE', '#E6ECE8', '#6F7C76'],
  haiku: ['#B87333', '#DE9A5A', '#7A4A1E'],
};
export const TIER_MN: Record<Tier, string> = { opus: 'Opus, алтан бүс', sonnet: 'Sonnet, мөнгөн бүс', haiku: 'Haiku, хүрэл бүс' };

export const tierOf = (model: string | undefined): Tier =>
  /opus/i.test(model ?? '') ? 'opus' : /haiku/i.test(model ?? '') ? 'haiku' : 'sonnet';

/** Монгол хээний өнгө — эмжээр */
export const TRIMS = ['#E9D9A6', '#F2F2EC', '#46C2B8', '#D94A4A'];
/** Нүүрний төмөр */
export const METALS = ['#9AA6A0', '#B8A48A', '#A3B1BD', '#8F9A8A'];

/** Англи id доторх үгээр багаж сонгоно. Дээрээс доош, эхний таарсан нь. */
export const TOOL_RULES: [RegExp, HeldTool][] = [
  [/security|guard/, 'shield'],
  [/compliance|qa|auditor|review/, 'clipboard'],
  [/procurement|asset|sales|growth/, 'bag'],
  [/quant|risk|ledger|finance/, 'coin'],
  [/knowledge-architect|teacher/, 'book'],
  [/documentation|writer|scribe|content|capture|curator|author|history/, 'quill'],
  [/research|analyst|scout|debug/, 'magnifier'],
  [/marketing|design|video|editor|\bux\b|\bui\b/, 'brush'],
  [/release|delivery|project|requirements/, 'flag'],
  [/maintenance|reliability|engineer|architect|developer|devops|stack/, 'wrench'],
  [/lead|manager|strategy|strategist/, 'staff'],
];

export function toolOf(id: string): HeldTool {
  for (const [re, tool] of TOOL_RULES) if (re.test(id)) return tool;
  return 'none';
}

/** Тогтмол «санамсаргүй» тоо id-аас (FNV-1a) */
export function seedOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

const isTool = (v: string | undefined): v is HeldTool => HELD_TOOLS.some((t) => t === v);

export function lookOf(a: { id: string; model?: string; tool?: string }, leader: boolean): AgentLook {
  const s = seedOf(a.id);
  return {
    tier: tierOf(a.model),
    leader,
    tool: isTool(a.tool) ? a.tool : toolOf(a.id),
    trim: TRIMS[s % TRIMS.length]!,
    metal: METALS[Math.floor(s / TRIMS.length) % METALS.length]!,
  };
}

/** Хэрэгслийн монгол нэр — тайлбарт */
export const TOOL_MN: Record<HeldTool, string> = {
  magnifier: 'томруулдаг шил', wrench: 'гаечны түлхүүр', clipboard: 'шалгах самбар', shield: 'бамбай',
  quill: 'үзэг', staff: 'таяг', coin: 'зоос', book: 'ном', brush: 'бийр', flag: 'туг', bag: 'уут', none: '',
};

/** Хоёр өнгийг холино (0 — a, 1 — b) */
export function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** Цэгэн зургийн үсэг → өнгө. Дүүргийн өнгө, бүс, эмжээр, төмрөөс тооцно. */
export function palette(color: string, look: AgentLook): Record<string, string> {
  const metal = look.metal;
  const [belt, beltLit, beltDark] = TIER_BELT[look.tier];
  return {
    o: '#16120E', w: mixHex(metal, '#FFFFFF', 0.55), m: mixHex(metal, '#FFFFFF', 0.25), M: metal,
    k: mixHex(metal, '#000000', 0.3), K: mixHex(metal, '#000000', 0.5), V: '#0B1210', v: '#2A4A4E', E: '#F0D27A',
    h: mixHex(color, '#FFFFFF', 0.35), d: mixHex(color, '#FFFFFF', 0.15), D: color,
    S: mixHex(color, '#000000', 0.28), s: mixHex(color, '#000000', 0.5),
    T: look.trim, t: mixHex(look.trim, '#000000', 0.3), B: belt, b: beltLit, n: beltDark,
    G: '#2B1F18', g: '#4A3528', R: '#B4232E',
    C: mixHex(color, '#000000', 0.1), c: mixHex(color, '#FFFFFF', 0.25), x: mixHex(color, '#000000', 0.45),
    F: '#6B4A2E', f: '#8A6440', y: '#D4A62A', Y: '#F4D46A', r: '#B4232E',
    L: '#8FE3EE', l: '#3C8C96', P: '#EFE4C8', p: '#CDBE95', W: '#A8743F', u: '#6E4524', I: '#B9C3BE', i: '#6F7C76',
  };
}

/** Цэгэн зурагт хэрэглэж болох үсгүүд — тест шалгана */
export const PALETTE_KEYS = Object.keys(palette('#000000', { tier: 'sonnet', leader: false, tool: 'none', trim: '#000000', metal: '#000000' }));
