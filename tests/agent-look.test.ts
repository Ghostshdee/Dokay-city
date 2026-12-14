import { describe, expect, it } from 'vitest';
import {
  HELD_TOOLS, METALS, PALETTE_KEYS, TIER_BELT, TOOL_MN, TOOL_RULES, TRIMS, lookOf, palette, seedOf, tierOf, toolOf,
} from '../apps/web/src/agents/agent-look.js';
import { ARM_L, ARM_R, BADGE, BASE, CAPE, HATS, STUDENT_TAIL, TOOLS } from '../apps/web/src/agents/pixel-maps.js';
import { loadConfig } from '../apps/server/src/core/config.js';

const cfg = loadConfig();

describe('загвараар бүс', () => {
  it('Opus алт, Haiku хүрэл, бусад мөнгө', () => {
    expect(tierOf('opus')).toBe('opus');
    expect(tierOf('claude-haiku-5-5')).toBe('haiku');
    expect(tierOf('sonnet')).toBe('sonnet');
    expect(tierOf('өөр загвар')).toBe('sonnet');
    expect(tierOf(undefined)).toBe('sonnet');
    expect(new Set(Object.values(TIER_BELT).map((b) => b[0])).size).toBe(3);
  });
});

describe('үүргээр багаж', () => {
  it('тохиргооны агент бүр гартаа багажтай', () => {
    for (const a of cfg.agents) expect(lookOf(a, false).tool, a.id).not.toBe('none');
  });

  it('англи id дахь үгээр сонгоно', () => {
    for (const [id, tool] of [
      ['security-repository-auditor', 'shield'], ['skill-auditor', 'clipboard'], ['history-scribe', 'quill'],
      ['quantitative-analyst', 'coin'], ['research-analyst', 'magnifier'], ['knowledge-architect', 'book'],
      ['sales-growth-analyst', 'bag'], ['marketing-designer', 'brush'], ['release-manager', 'flag'],
      ['full-stack-engineer', 'wrench'], ['business-strategy-lead', 'staff'],
    ] as const) expect(toolOf(id), id).toBe(tool);
    expect(toolOf('zzz')).toBe('none');
  });

  it('agents.json-ийн `tool` ялна, танихгүй үгийг үл тооно', () => {
    expect(lookOf({ id: 'history-scribe', tool: 'flag' }, false).tool).toBe('flag');
    expect(lookOf({ id: 'history-scribe', tool: 'сүх' }, false).tool).toBe('quill');
  });

  it('багаж бүр зурагтай, монгол нэртэй', () => {
    for (const t of HELD_TOOLS) {
      expect(TOOLS[t], t).toBeDefined();
      expect(TOOL_MN[t].length, t).toBeGreaterThan(1);
    }
    for (const [, tool] of TOOL_RULES) expect(HELD_TOOLS).toContain(tool);
  });
});

describe('агент бүр өөр', () => {
  it('дүр нь id-аас тооцогдоно: дахин ачаалахад ижил', () => {
    expect(seedOf('knowledge-architect')).toBe(seedOf('knowledge-architect'));
    expect(seedOf('a')).not.toBe(seedOf('b'));
  });

  it('эмжээр, төмрийн өнгө олон янз, нэг гэрийн агентууд ялгаатай', () => {
    const looks = cfg.agents.map((a) => lookOf(a, false));
    expect(new Set(looks.map((l) => l.trim)).size).toBe(TRIMS.length);
    expect(new Set(looks.map((l) => l.metal)).size).toBe(METALS.length);
    for (const d of cfg.departments) {
      const same = cfg.agents.filter((a) => a.department === d.id)
        .map((a) => lookOf(a, false)).map((l) => `${l.tool} ${l.trim} ${l.metal} ${l.tier}`);
      if (same.length > 1) expect(new Set(same).size, d.id).toBeGreaterThan(1);
    }
  });

  it('аравтын ноён дүрдээ тэмдэгтэй', () => {
    expect(lookOf({ id: 'x' }, true).leader).toBe(true);
    expect(lookOf({ id: 'x' }, false).leader).toBe(false);
  });
});

describe('24×32 цэгэн зураг', () => {
  const known = new Set(['.', ...PALETTE_KEYS]);
  const check = (name: string, rows: string[]) => rows.forEach((row, i) => {
    if (!row) return;
    expect(row.length, `${name}[${i}]`).toBe(24);
    for (const ch of row) expect(known.has(ch), `${name}[${i}] «${ch}»`).toBe(true);
  });

  it('мөр бүр 24 тэмдэгт, үсэг бүр өнгөтэй', () => {
    expect(BASE).toHaveLength(32);
    for (const [name, rows] of Object.entries({ BASE, ARM_L, ARM_R, CAPE, BADGE })) check(name, rows);
    for (const [name, rows] of Object.entries(HATS)) check(`HATS.${name}`, rows);
    for (const [name, rows] of Object.entries(TOOLS)) check(`TOOLS.${name}`, Object.values(rows));
    check('STUDENT_TAIL', Object.values(STUDENT_TAIL));
  });

  it('өнгө бүр зөв hex, гэрийн өнгө ба бүс нь агентаараа өөрчлөгдөнө', () => {
    const p = palette('#2F5DA8', lookOf({ id: 'x', model: 'opus' }, true));
    for (const v of Object.values(p)) expect(v).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(p['B']).toBe(TIER_BELT.opus[0]);
    expect(p['D']).toBe('#2F5DA8');
  });

  it('нүд, хөл бий', () => {
    expect(BASE.join('')).toContain('E');
    expect(BASE[31]).toContain('o');
  });
});
