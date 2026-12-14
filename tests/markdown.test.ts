import { describe, expect, it } from 'vitest';
import { parseInline, parseMarkdown, resolveWiki, safeHref } from '../apps/web/src/ui/markdown.js';

describe('мөр доторх', () => {
  it('тод, налуу, код, холбоос, wiki', () => {
    expect(parseInline('**тод** ба *налуу* `код`')).toEqual([
      { t: 'b', c: [{ t: 'text', v: 'тод' }] }, { t: 'text', v: ' ба ' },
      { t: 'i', c: [{ t: 'text', v: 'налуу' }] }, { t: 'text', v: ' ' }, { t: 'code', v: 'код' },
    ]);
    expect(parseInline('[[Жишээ.мн|Жишээ]]')).toEqual([{ t: 'wiki', target: 'Жишээ.мн', label: 'Жишээ' }]);
    expect(parseInline('[[Хийх зүйлс#finance]]')).toEqual([{ t: 'wiki', target: 'Хийх зүйлс', label: 'Хийх зүйлс' }]);
    expect(parseInline('[сайт](https://sample-site.mn)')).toEqual([{ t: 'link', href: 'https://sample-site.mn', c: [{ t: 'text', v: 'сайт' }] }]);
  });

  it('javascript: холбоос ажиллахгүй — текст болно; зураг ачаалахгүй', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(parseInline('[дар](javascript:alert(1))')[0]).toMatchObject({ t: 'text' });
    expect(parseInline('![лого](https://x.y/a.png)')).toEqual([{ t: 'text', v: '[зураг: лого]' }]);
  });

  it('snake_case, үржих тэмдэг эвдрэхгүй; мөр шилжилт хадгалагдана', () => {
    expect(parseInline('file_name_here')).toEqual([{ t: 'text', v: 'file_name_here' }]);
    expect(parseInline('a\nb')).toEqual([{ t: 'text', v: 'a' }, { t: 'br' }, { t: 'text', v: 'b' }]);
  });
});

describe('блок', () => {
  const md = [
    '---', 'tags: [төлөв]', '---',
    '# CURRENT', '',
    '> [!info] Жишээ', '> - **Хот:** нэг дэлгэц', '> - Тест 278',
    '',
    '- [x] дууссан', '- [ ] хийх', '  - дэд зүйл',
    '1. нэг', '2. хоёр',
    '',
    '| Төсөл | Төлөв |', '|---|---|', '| Жишээ | хагас |',
    '',
    '```ts', 'const a = 1;', '```',
    '---',
    'энгийн мөр', 'үргэлжлэл',
  ].join('\n');
  const b = parseMarkdown(md);

  it('frontmatter, гарчиг, callout, жагсаалт, хүснэгт, код, зураас, догол', () => {
    expect(b.map((x) => x.t)).toEqual(['meta', 'h', 'quote', 'ul', 'ol', 'table', 'code', 'hr', 'p']);
    expect(b[1]).toMatchObject({ t: 'h', level: 1 });
    const q = b[2] as Extract<typeof b[number], { t: 'quote' }>;
    expect(q.kind).toBe('info');
    expect(q.body[0]).toMatchObject({ t: 'ul' });
    const ul = b[3] as Extract<typeof b[number], { items: unknown }>;
    expect(ul.items.map((x) => [x.checked, x.depth])).toEqual([[true, 0], [false, 0], [undefined, 1]]);
    const tb = b[5] as Extract<typeof b[number], { t: 'table' }>;
    expect(tb.head).toHaveLength(2);
    expect(tb.rows).toHaveLength(1);
    expect(b[6]).toMatchObject({ t: 'code', lang: 'ts', v: 'const a = 1;' });
    expect((b[8] as Extract<typeof b[number], { t: 'p' }>).c).toContainEqual({ t: 'br' });
  });

  it('хоосон, зөвхөн текст', () => {
    expect(parseMarkdown('')).toEqual([]);
    expect(parseMarkdown('сайн уу')).toEqual([{ t: 'p', c: [{ t: 'text', v: 'сайн уу' }] }]);
  });
});

describe('[[wiki]] → зам', () => {
  const notes = [
    { path: 'CURRENT.md', name: 'CURRENT' },
    { path: 'Ажлууд/Жишээ.мн.md', name: 'Жишээ.мн' },
    { path: 'Тэмдэглэл/Сургамж — CDN.md', name: 'Сургамж — CDN' },
  ];
  it('нэрээр, замаар, том жижиг үсэг хамаарахгүй; олдохгүй бол null', () => {
    expect(resolveWiki('Жишээ.мн', notes)).toBe('Ажлууд/Жишээ.мн.md');
    expect(resolveWiki('Ажлууд/Жишээ.мн', notes)).toBe('Ажлууд/Жишээ.мн.md');
    expect(resolveWiki('current', notes)).toBe('CURRENT.md');
    expect(resolveWiki('Байхгүй', notes)).toBeNull();
  });
});
