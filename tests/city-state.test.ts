import { describe, expect, it } from 'vitest';
import { districtState, type DistrictTask } from '../apps/web/src/city/city-state.js';

const now = Date.parse('2015-11-06T08:00:00Z');
const hour = 60 * 60 * 1000;
const task = (status: string, age = 0, department = 'security'): DistrictTask => ({
  department, status, finished_at: new Date(now - age).toISOString(),
});
const state = (...tasks: DistrictTask[]) => districtState(tasks, 'security', now);

describe('гэрийн төлөв', () => {
  it('алдаа 24 цаг харагдаад арилна', () => {
    expect(state(task('FAILED', 24 * hour)).broken).toBe(true);
    expect(state(task('FAILED', 24 * hour + 1)).broken).toBe(false);
    expect(state(task('FAILED', -1)).broken).toBe(false);
    expect(state({ department: 'security', status: 'FAILED' }).broken).toBe(false);
  });

  it('дараа нь амжилттай дууссан ажил алдааг арилгана, өөр гэрийнх арилгахгүй', () => {
    expect(state(task('FAILED', hour), task('DONE')).broken).toBe(false);
    expect(state(task('DONE', hour), task('FAILED')).broken).toBe(true);
    expect(state(task('FAILED', hour), task('DONE', 0, 'knowledge')).broken).toBe(true);
    expect(state(task('FAILED', hour), task('DONE', -1)).broken).toBe(true);
  });

  it('ажил, хүлээлт, алдаа зэрэг байвал бүгдийг хэлнэ: таны шийдвэр хүлээж байгаа нь эхэнд', () => {
    expect(state(task('IN_PROGRESS'), task('APPROVAL'), task('FAILED'))).toEqual({
      working: true, waiting: true, broken: true,
      labels: 'зөвшөөрөл хүлээж байна, ажиллаж байна, алдаа гарсан',
    });
    expect(state()).toEqual({ working: false, waiting: false, broken: false, labels: '' });
  });
});
