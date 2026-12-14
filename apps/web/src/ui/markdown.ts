/* Markdown задлагч. Тэмдэглэлд түгээмэл хэрэглэдэг хэсэг л: гарчиг, догол мөр, жагсаалт (✓ даалгавар),
   ишлэл ба callout (> [!info]), код, хүснэгт, зураас, frontmatter, **тод**, *налуу*, `код`,
   [холбоос](url), [[wiki холбоос]]. Зөвхөн задална; дэлгэцэнд NoteText.tsx гаргана. */

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'b'; c: Inline[] }
  | { t: 'i'; c: Inline[] }
  | { t: 's'; c: Inline[] }
  | { t: 'code'; v: string }
  | { t: 'link'; href: string; c: Inline[] }
  | { t: 'wiki'; target: string; label: string }
  | { t: 'br' };

export type ListItem = { c: Inline[]; checked?: boolean; depth: number };
export type Block =
  | { t: 'h'; level: number; c: Inline[] }
  | { t: 'p'; c: Inline[] }
  | { t: 'ul' | 'ol'; items: ListItem[] }
  | { t: 'quote'; kind: string | null; title: Inline[]; body: Block[] }
  | { t: 'code'; lang: string; v: string }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { t: 'hr' }
  | { t: 'meta'; v: string };

/** Зөвхөн аюулгүй холбоос: http(s), mailto. javascript: г.м. — энгийн текст болно. */
export const safeHref = (href: string) => (/^(https?:\/\/|mailto:)/i.test(href.trim()) ? href.trim() : null);

const INLINE: { re: RegExp; make: (m: RegExpExecArray) => Inline }[] = [
  { re: /`([^`]+)`/, make: (m) => ({ t: 'code', v: m[1]! }) },
  {
    re: /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/,
    make: (m) => ({ t: 'wiki', target: m[1]!.trim(), label: (m[2] ?? m[1]!).trim() }),
  },
  {
    re: /!?\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/,
    make: (m) => {
      if (m[0].startsWith('!')) return { t: 'text', v: `[зураг${m[1] ? `: ${m[1]}` : ''}]` };
      const href = safeHref(m[2]!);
      return href ? { t: 'link', href, c: parseInline(m[1] || href) } : { t: 'text', v: m[1] || m[2]! };
    },
  },
  { re: /\*\*(?=\S)(.+?)\*\*/, make: (m) => ({ t: 'b', c: parseInline(m[1]!) }) },
  { re: /__(?=\S)(.+?)__/, make: (m) => ({ t: 'b', c: parseInline(m[1]!) }) },
  { re: /~~(?=\S)(.+?)~~/, make: (m) => ({ t: 's', c: parseInline(m[1]!) }) },
  { re: /\*(?=\S)([^*]+?)\*/, make: (m) => ({ t: 'i', c: parseInline(m[1]!) }) },
];

/** Мөр доторх тэмдэглэгээ. Хамгийн эрт тохирохыг авна; тэнцвэл жагсаалтын дарааллаар. */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let s = src;
  while (s) {
    let best: { i: number; m: RegExpExecArray; make: (m: RegExpExecArray) => Inline } | null = null;
    for (const { re, make } of INLINE) {
      const m = re.exec(s);
      if (m && (best === null || m.index < best.i)) best = { i: m.index, m, make };
    }
    if (!best) { pushText(out, s); break; }
    if (best.i > 0) pushText(out, s.slice(0, best.i));
    out.push(best.make(best.m));
    s = s.slice(best.i + best.m[0].length);
  }
  return out;
}

function pushText(out: Inline[], v: string) {
  v.split('\n').forEach((part, i) => {
    if (i > 0) out.push({ t: 'br' });
    if (part) out.push({ t: 'text', v: part });
  });
}

const LIST = /^(\s*)([-*+]|\d+[.)])\s+(?:\[( |x|X)\]\s+)?(.*)$/;
const isTableSep = (l: string | undefined) => !!l && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => parseInline(c.trim()));

/** Тэмдэглэлийг блокууд болгоно */
export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out: Block[] = [];
  let i = 0;

  /* frontmatter — зөвхөн файлын эхэнд */
  if (lines[0]?.trim() === '---') {
    const end = lines.indexOf('---', 1);
    if (end > 0) { out.push({ t: 'meta', v: lines.slice(1, end).join('\n') }); i = end + 1; }
  }

  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) { i++; continue; }

    const fence = /^\s*(```|~~~)\s*([\w-]*)/.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith(fence[1]!)) body.push(lines[i++]!);
      i++;
      out.push({ t: 'code', lang: fence[2] ?? '', v: body.join('\n') });
      continue;
    }

    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) { out.push({ t: 'h', level: h[1]!.length, c: parseInline(h[2]!) }); i++; continue; }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push({ t: 'hr' }); i++; continue; }

    if (/^\s*>/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i]!)) body.push(lines[i++]!.replace(/^\s*>\s?/, ''));
      const call = /^\[!([\w-]+)\][+-]?\s*(.*)$/.exec(body[0] ?? '');
      out.push(call
        ? { t: 'quote', kind: call[1]!.toLowerCase(), title: parseInline(call[2] ?? ''), body: parseMarkdown(body.slice(1).join('\n')) }
        : { t: 'quote', kind: null, title: [], body: parseMarkdown(body.join('\n')) });
      continue;
    }

    if (line.trim().startsWith('|') && isTableSep(lines[i + 1])) {
      const head = cells(line);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('|')) rows.push(cells(lines[i++]!));
      out.push({ t: 'table', head, rows });
      continue;
    }

    const li = LIST.exec(line);
    if (li) {
      const ordered = /\d/.test(li[2]!);
      const items: ListItem[] = [];
      while (i < lines.length) {
        const m = LIST.exec(lines[i]!);
        if (!m) {
          /* дараагийн мөр догол — өмнөх зүйлийн үргэлжлэл (гараар таслагдсан мөрийг зайгаар залгана) */
          if (lines[i]!.trim() && /^\s{2,}/.test(lines[i]!) && items.length) {
            items[items.length - 1]!.c.push({ t: 'text', v: ' ' }, ...parseInline(lines[i]!.trim()));
            i++;
            continue;
          }
          break;
        }
        /* Дээд түвшинд жагсаалтын төрөл (• ба 1.) солигдвол шинэ жагсаалт */
        if (items.length && !m[1] && /\d/.test(m[2]!) !== ordered) break;
        items.push({
          depth: Math.floor(m[1]!.replace(/\t/g, '  ').length / 2),
          c: parseInline(m[4]!),
          ...(m[3] !== undefined ? { checked: m[3] !== ' ' } : {}),
        });
        i++;
      }
      out.push({ t: ordered ? 'ol' : 'ul', items });
      continue;
    }

    /* догол мөр — хоосон мөр эсвэл өөр блок хүртэл */
    const para: string[] = [];
    while (
      i < lines.length && lines[i]!.trim()
      && !/^(#{1,6})\s/.test(lines[i]!) && !/^\s*>/.test(lines[i]!) && !/^\s*(```|~~~)/.test(lines[i]!)
      && !LIST.test(lines[i]!) && !(lines[i]!.trim().startsWith('|') && isTableSep(lines[i + 1]))
    ) para.push(lines[i++]!.trim());
    out.push({ t: 'p', c: parseInline(para.join('\n')) });
  }
  return out;
}

/** [[Нэр]]-ийг тэмдэглэлийн зам руу: яг зам → нэр (том жижиг үсэг хамаарахгүй) */
export function resolveWiki(target: string, notes: { path: string; name: string }[]): string | null {
  const t = target.trim().replace(/\.md$/i, '');
  const lower = t.toLocaleLowerCase('mn');
  return notes.find((n) => n.path.replace(/\.md$/i, '') === t)?.path
    ?? notes.find((n) => n.name.toLocaleLowerCase('mn') === lower)?.path
    ?? notes.find((n) => n.path.replace(/\.md$/i, '').toLocaleLowerCase('mn').endsWith(`/${lower}`))?.path
    ?? null;
}
