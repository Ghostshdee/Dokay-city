/* «Нууц товчоо»-ны зүйлийн дугаарыг (§147, §232–234) бичвэрээс олж, холбоос болгоно. */

export type SectionRef = { label: string; n: number };

const REF = /§\s*(\d{1,3})(?:\s*[–-]\s*(\d{1,3}))?/g;
const ok = (n: number) => n >= 1 && n <= 282;

/** Тохиргооны «147», «232–234» → «§147», «§232–234» */
export function refOf(section: string): SectionRef {
  return { label: `§${section}`, n: parseInt(section, 10) };
}

/** Бичвэрийг энгийн хэсэг ба зүйлийн дугаар болгон салгана. Номд байхгүй дугаар энгийн бичвэр хэвээр. */
export function splitSections(text: string): (string | SectionRef)[] {
  const out: (string | SectionRef)[] = [];
  let from = 0;
  for (const m of text.matchAll(REF)) {
    const n = Number(m[1]);
    if (!ok(n) || (m[2] && !ok(Number(m[2])))) continue;
    if (m.index > from) out.push(text.slice(from, m.index));
    out.push({ label: m[0].replace(/\s+/g, ''), n });
    from = m.index + m[0].length;
  }
  if (from < text.length) out.push(text.slice(from));
  return out;
}

/** Хаягийн «§147» → 147 */
export function sectionOf(arg: string | null): number | null {
  const n = Number(/^§(\d{1,3})$/.exec(arg ?? '')?.[1]);
  return ok(n) ? n : null;
}

/** Гарчгийн «(§128–129)» тухайн зүйлийг багтааж байгаа эсэх */
export function covers(heading: string, n: number): boolean {
  return [...heading.matchAll(REF)].some((m) => Number(m[1]) <= n && n <= Number(m[2] ?? m[1]));
}
