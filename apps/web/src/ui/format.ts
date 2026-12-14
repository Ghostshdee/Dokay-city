/* Тоо, огноо, бичвэрийг дэлгэцэнд гаргах хэлбэр */

const NBSP = '\u00A0';
const two = (n: number) => String(n).padStart(2, '0');
const date = (iso: string | null | undefined) => {
  const d = new Date(iso ?? '');
  return Number.isNaN(d.getTime()) ? null : d;
};

/** «18:05» */
export const hm = (iso: string | null | undefined) => {
  const d = date(iso);
  return d ? `${two(d.getHours())}:${two(d.getMinutes())}` : '';
};

/** «9/24 18:05» — жагсаалтад багтах богино огноо */
export const when = (iso: string | null | undefined) => {
  const d = date(iso);
  return d ? `${d.getMonth() + 1}/${d.getDate()} ${hm(iso)}` : '';
};

/** «12.4 сек», «3 мин 20 сек» */
export function duration(ms: number | null | undefined): string {
  if (ms == null) return '';
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} сек`;
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)} мин ${s % 60} сек`;
}

/** Доллар. Жижиг зардал 0.00 болж алга болохгүй; зардалгүйг үгээр хэлнэ. */
export function usd(n: number | null | undefined): string {
  if (!n) return 'зардалгүй';
  return `$${n < 0.01 ? n.toFixed(4) : n.toFixed(2)}`;
}

/** «1 250 000 ₮» — мянгачилсан зай нь мөр таслахгүй */
export function money(n: number, currency: string): string {
  const s = (Number.isInteger(n) ? String(Math.abs(n)) : Math.abs(n).toFixed(2))
    .replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return `${n < 0 ? '−' : ''}${s}${NBSP}${currency}`;
}

/** Графикийн тэнхлэгт: «450 мянга», «1.2 сая» */
export function compact(n: number): string {
  const unit = [[1e9, 'тэрбум'], [1e6, 'сая'], [1e3, 'мянга']].find(([size]) => Math.abs(n) >= (size as number));
  return unit ? `${Number((n / (unit[0] as number)).toFixed(1))}${NBSP}${unit[1]}` : String(n);
}

/** Олон мөртэй даалгаврын эхний мөр */
export const firstLine = (s: string) => s.split('\n')[0] ?? s;

/** Markdown тэмдэгтийг (**, `, #) хасаж цэвэр текст болгоно */
export const plain = (s: string) =>
  s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/^#{1,6}\s+/gm, '');

/** Урт бичвэрийг «…»-ээр тайрна */
export function clip(s: string, max: number): string {
  const t = s.trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Агентын хариунаас төлөвлөгөөний JSON-ыг хасна: түүнийг зөвшөөрлийн самбар ойлгомжтойгоор харуулдаг */
export const withoutPlan = (text: string) => text.replace(/```json\s*([\s\S]*?)```/g, (block, json: string) => {
  try { return Array.isArray((JSON.parse(json) as { changes?: unknown }).changes) ? '' : block; } catch { return block; }
}).trim();
