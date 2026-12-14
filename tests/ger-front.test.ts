import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ARC, DEFAULT_SCENE, DESK, SCALE, SCENE_ITEMS, STAGE, arcSlots, drawOrder, nameSize, sceneOf, seatOrder,
} from '../apps/web/src/ger/ger-front.js';
import { districts, loadConfig } from '../apps/server/src/core/config.js';

const cfg = loadConfig();
const PUBLIC = path.resolve(__dirname, '../apps/web/public');

describe('хагас тойргийн суудал', () => {
  it('ганц агент — яг голд, хамгийн ард, хөргийн доор', () => {
    const [s] = arcSlots(1);
    expect(s!.x).toBeCloseTo(ARC.cx, 6);
    expect(s!.y).toBeCloseTo(ARC.backY, 6);
    expect(s!.s).toBeCloseTo(SCALE.back, 6);
  });

  it('хоосон гэрт суудал алга', () => {
    expect(arcSlots(0)).toEqual([]);
  });

  it.each([2, 3, 5, 7, 9, 12])('%i агент — зургийн дотор, голлосон, хоёр зах нь урагшилна', (n) => {
    const slots = arcSlots(n);
    expect(slots).toHaveLength(n);
    for (const s of slots) {
      expect(s.x - (DESK.w * s.s) / 2).toBeGreaterThan(0);
      expect(s.x + (DESK.w * s.s) / 2).toBeLessThan(STAGE.w);
      expect(s.y).toBeGreaterThanOrEqual(ARC.backY - 0.001);
      expect(s.y).toBeLessThan(STAGE.h);
      expect(Math.abs(s.deg)).toBeLessThanOrEqual(ARC.maxDeg + 0.001);
    }
    const xs = slots.map((s) => s.x).sort((a, b) => a - b);
    expect(ARC.cx - xs[0]!).toBeCloseTo(xs.at(-1)! - ARC.cx, 6);
    if (n >= 3) {
      const ends = slots.filter((s) => Math.abs(s.deg) === Math.max(...slots.map((q) => Math.abs(q.deg))));
      for (const e of ends) expect(e.y).toBeGreaterThan(ARC.backY + 20);
    }
  });

  it('суух дараалал: голоос хоёр тийш ээлжлэн, урагшилах тусам том', () => {
    const slots = arcSlots(7);
    expect(slots[0]!.deg).toBe(0);
    expect(slots[1]!.deg).toBeLessThan(0);
    expect(slots[2]!.deg).toBeGreaterThan(0);
    for (let i = 1; i < slots.length; i++) {
      expect(Math.abs(slots[i]!.deg)).toBeGreaterThanOrEqual(Math.abs(slots[i - 1]!.deg) - 0.001);
      expect(slots[i]!.s).toBeGreaterThanOrEqual(slots[i - 1]!.s - 0.001);
    }
  });

  it('зурах дараалал — ард байгаа нь эхэлж', () => {
    const items = arcSlots(5).map((slot, i) => ({ i, slot }));
    const ys = drawOrder(items).map((x) => x.slot.y);
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
  });

  it('config-ын хамгийн олон агенттай дүүрэг ч багтана', () => {
    const most = Math.max(...cfg.departments.map((d) => cfg.agents.filter((a) => a.department === d.id).length));
    for (const s of arcSlots(most)) {
      expect(s.x - (DESK.w * s.s) / 2).toBeGreaterThan(0);
      expect(s.x + (DESK.w * s.s) / 2).toBeLessThan(STAGE.w);
    }
  });
});

describe('дүүргийн гэр (config → scene)', () => {
  it('дүүрэг бүр өөрийн зурагтай, файл нь байгаа, хүрээ нь зургийн дотор', () => {
    for (const d of districts(cfg.departments)) {
      const sc = sceneOf(d.scene);
      expect(sc.image, d.id).not.toBe(DEFAULT_SCENE.image);
      expect(fs.existsSync(path.join(PUBLIC, sc.image)), sc.image).toBe(true);
      const f = sc.frame;
      expect(f.x).toBeGreaterThan(0);
      expect(f.y).toBeGreaterThan(0);
      expect(f.x + f.w).toBeLessThan(STAGE.w);
      expect(f.y + f.h).toBeLessThan(ARC.backY);
      expect(f.w / f.h).toBeGreaterThan(1.2);
      expect(sc.items.length).toBeGreaterThan(0);
      for (const item of sc.items) expect(SCENE_ITEMS).toContain(item);
    }
  });

  it('зураггүй дүүрэг — ерөнхий гэр', () => {
    expect(sceneOf(undefined)).toEqual(DEFAULT_SCENE);
    expect(fs.existsSync(path.join(PUBLIC, DEFAULT_SCENE.image))).toBe(true);
  });

  it('гэр бүр өөр өнгөтэй', () => {
    const colors = districts(cfg.departments).map((d) => d.color.toLowerCase());
    expect(new Set(colors).size).toBe(colors.length);
  });
});

describe('суух дараалал', () => {
  const a = (id: string, status = 'active') => ({ id, status });

  it('ноён эхэнд, идэвхтэй дараа нь, нөөцийнх эцэст — бүлэг дотроо эх дарааллаар', () => {
    const list = [a('p1', 'planned'), a('x'), a('lead'), a('p2', 'planned'), a('y')];
    expect(seatOrder(list, 'lead').map((x) => x.id)).toEqual(['lead', 'x', 'y', 'p1', 'p2']);
  });

  it('ноёнгүй бол идэвхтэйнх эхэнд', () => {
    expect(seatOrder([a('p', 'planned'), a('x')], null).map((x) => x.id)).toEqual(['x', 'p']);
  });
});

describe('ширээн дээрх нэр', () => {
  it('хавтангаас халихгүй, урт нэр жижгэрнэ', () => {
    const s = 9;
    const room = DESK.w * s - 3 * s;
    for (const name of cfg.agents.map((a) => a.mnName ?? a.name)) {
      expect(name.length * 0.58 * nameSize(name, s)).toBeLessThanOrEqual(room + 0.001);
    }
    expect(nameSize('Зэв', s)).toBeGreaterThan(nameSize('Сорхон-шар', s));
  });
});
