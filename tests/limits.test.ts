import { describe, expect, it } from 'vitest';
import { limitView, untilMn } from '../apps/web/src/ui/limits.js';

const NOW = Date.UTC(2015, 8, 21, 13, 12);
const view = (utilization: number, minutes: number) => limitView({ utilization, resetsAt: NOW / 1000 + minutes * 60 }, NOW);

describe('ашиглалтын хязгаар', () => {
  it('шинэчлэгдсэн цонхны хуучин хувийг харуулахгүй', () => {
    const v = view(0.91, -122);
    expect(v).toMatchObject({ pct: null, level: 'stale' });
    expect(v.foot).toMatch(/^Шинэчлэгдсэн: \d\d:\d\d\./);
  });

  it('хүчинтэй цонхонд хувь, үлдсэн хугацаа', () => {
    expect(view(0.67, 90)).toEqual({ pct: 67, level: '', foot: '1 цаг 30 минутын дараа шинэчлэгдэнэ' });
  });

  it('70%-аас шар, 90%-аас улаан, 100%-аас хэтэрч бичигдэхгүй', () => {
    expect(view(0.7, 5).level).toBe('warm');
    expect(view(0.9, 5).level).toBe('hot');
    expect(view(1.3, 5).pct).toBe(100);
  });

  it('үлдсэн хугацаа минут, цаг, хоногоор', () => {
    expect(untilMn(20_000)).toBe('1 минутын дараа');
    expect(untilMn(246 * 60_000)).toBe('4 цаг 6 минутын дараа');
    expect(untilMn(50 * 3_600_000)).toBe('2 хоног 2 цагийн дараа');
  });
});
