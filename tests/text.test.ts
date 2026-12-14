import { describe, expect, it } from 'vitest';
import { parseHash, toHash } from '../apps/web/src/state/route.js';
import { clip, compact, duration, firstLine, hm, money, plain, usd, when, withoutPlan } from '../apps/web/src/ui/format.js';
import { covers, refOf, sectionOf, splitSections } from '../apps/web/src/ui/sections.js';
import { statusMn } from '../apps/web/src/pages/pages.js';

/** Таслагдашгүй зайг энгийн зай болгож уншихад хялбар болгоно */
const spaces = (s: string) => s.replace(/\u00A0/g, ' ');

describe('тоо, огноо', () => {
  it('мөнгө: мянгачилсан зай, сөрөг тэмдэг, таслагдахгүй', () => {
    expect(spaces(money(1250000, '₮'))).toBe('1 250 000 ₮');
    expect(spaces(money(-999, '₮'))).toBe('−999 ₮');
    expect(spaces(money(12.5, '$'))).toBe('12.50 $');
    expect(money(1250000, '₮')).not.toContain(' ');
  });

  it('графикийн тэнхлэг: мянга, сая, тэрбум', () => {
    expect([0, 950, 450_000, 1_200_000, -3_000_000, 2e9].map((n) => spaces(compact(n))))
      .toEqual(['0', '950', '450 мянга', '1.2 сая', '-3 сая', '2 тэрбум']);
  });

  it('агентын зардал: жижиг нь 0 болж алга болохгүй, зардалгүйг үгээр', () => {
    expect([null, 0, 0.0042, 0.129, 3].map(usd)).toEqual(['зардалгүй', 'зардалгүй', '$0.0042', '$0.13', '$3.00']);
  });

  it('хугацаа', () => {
    expect([null, 900, 12_400, 200_000].map(duration)).toEqual(['', '0.9 сек', '12.4 сек', '3 мин 20 сек']);
  });

  it('огноо энэ компьютерын цагаар, эвдэрсэн огноонд хоосон', () => {
    const iso = new Date(2015, 8, 24, 18, 5).toISOString();
    expect(hm(iso)).toBe('18:05');
    expect(when(iso)).toBe('9/24 18:05');
    expect([hm(null), hm('өчигдөр'), when(undefined)]).toEqual(['', '', '']);
  });
});

describe('бичвэр', () => {
  it('эхний мөр, тайралт, markdown тэмдэггүй хувилбар', () => {
    expect(firstLine('Нэг\nХоёр')).toBe('Нэг');
    expect(clip('Шихихутаг', 9)).toBe('Шихихутаг');
    expect(clip('Мэдлэг цуглуулагч', 8)).toBe('Мэдлэг…');
    expect(plain('## Гарчиг\n**тод** ба `код`')).toBe('Гарчиг\nтод ба код');
  });

  it('хариун доторх төлөвлөгөөний JSON харагдахгүй, өөр JSON хэвээр', () => {
    const plan = '```json\n{"summary":"x","changes":[]}\n```';
    const other = '```json\n{"үнэ":2500}\n```';
    expect(withoutPlan(`Бэлэн.\n\n${plan}`)).toBe('Бэлэн.');
    expect(withoutPlan(other)).toBe(other);
    expect(withoutPlan('```json\n{эвдэрсэн\n```')).toContain('эвдэрсэн');
  });

  it('төлөв монголоор, танихгүй нь хэвээр', () => {
    expect(statusMn('APPROVAL')).toBe('зөвшөөрөл хүлээж байна');
    expect(statusMn('NEW_STATE')).toBe('NEW_STATE');
  });
});

describe('хаяг', () => {
  it('хуудас ба дотоод зам, кирилл үсэгтэй ч буцаж уншигдана', () => {
    expect(parseHash('')).toEqual({ page: 'home', arg: null });
    expect(parseHash('#home/engineering')).toEqual({ page: 'home', arg: 'engineering' });
    for (const [page, arg] of [['notes', 'Хийх зүйлс.md'], ['tovchoo', '§147'], ['tasks', null]] as const) {
      expect(parseHash(toHash(page, arg))).toEqual({ page, arg });
    }
  });

  it('танихгүй эсвэл эвдэрсэн хаяг нүүр хуудас руу', () => {
    expect(parseHash('#admin')).toEqual({ page: 'home', arg: null });
    expect(parseHash('#%E0%A4%A')).toEqual({ page: 'home', arg: null });
  });
});

describe('«Нууц товчоо»-ны зүйлийн дугаар', () => {
  it('бичвэрээс олж, эхний дугаарыг нь заана', () => {
    expect(splitSections('Зэвийг (§147) ба хишигтнийг (§ 229 – 234) үз.')).toEqual([
      'Зэвийг (', { label: '§147', n: 147 }, ') ба хишигтнийг (', { label: '§229–234', n: 229 }, ') үз.',
    ]);
    expect(refOf('232–234')).toEqual({ label: '§232–234', n: 232 });
  });

  it('282-оос хойш зүйл байхгүй тул холбоос болгохгүй', () => {
    expect(splitSections('§283 ба §0')).toEqual(['§283 ба §0']);
    expect(splitSections('§280–290')).toEqual(['§280–290']);
    expect([sectionOf('§282'), sectionOf('§283'), sectionOf('toli.md'), sectionOf(null)]).toEqual([282, null, null, null]);
  });

  it('гарчиг тухайн зүйлийг багтааж байгаа эсэх', () => {
    expect(covers('Тэмүжин баригдсан нь (§79–82)', 81)).toBe(true);
    expect(covers('Тэмүжин баригдсан нь (§79–82)', 83)).toBe(false);
    expect(covers('Хоёр газар (§147, §201)', 201)).toBe(true);
    expect(covers('Дугааргүй гарчиг', 1)).toBe(false);
  });
});
