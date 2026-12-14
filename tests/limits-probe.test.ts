import { describe, expect, it } from 'vitest';
import {
  FRESH_MS, MIN_GAP_MS, PROBE_ARGS, VIEW_MS, costFromStream, createProber, limitFromStream, shouldProbe,
} from '../apps/server/src/integrations/usage-probe.js';

const NOW = Date.parse('2015-10-10T11:10:00Z');
const saved = (agoMs: number, fiveResetsAt = NOW / 1000 + 3600) => ({
  info: { unifiedWindows: { five_hour: { utilization: 0.9, resetsAt: fiveResetsAt }, seven_day: { utilization: 0.28, resetsAt: NOW / 1000 + 86400 } } },
  updatedAt: new Date(NOW - agoMs).toISOString(),
});
const watching = { lastViewAt: NOW, lastProbeAt: 0, running: false };

describe('хэзээ шалгах', () => {
  it('хэн ч харахгүй бол хэзээ ч шалгахгүй', () => {
    expect(shouldProbe({ ...watching, lastViewAt: NOW - VIEW_MS - 1 }, null, NOW)).toBe(false);
  });
  it('мэдээлэл алга эсвэл 10 минутаас хуучин бол шалгана', () => {
    expect(shouldProbe(watching, null, NOW)).toBe(true);
    expect(shouldProbe(watching, saved(FRESH_MS), NOW)).toBe(true);
    expect(shouldProbe(watching, saved(FRESH_MS - 60_000), NOW)).toBe(false);
  });
  it('шинэ мэдээлэл ч 5 цагийн цонх тэглэгдсэн бол шалгана', () => {
    expect(shouldProbe(watching, saved(60_000, NOW / 1000 - 1), NOW)).toBe(true);
  });
  it('ажиллаж байхад эсвэл саяхан шалгасан бол давхар дуудахгүй', () => {
    expect(shouldProbe({ ...watching, running: true }, null, NOW)).toBe(false);
    expect(shouldProbe({ ...watching, lastProbeAt: NOW - MIN_GAP_MS + 1 }, null, NOW)).toBe(false);
    expect(shouldProbe({ ...watching, lastProbeAt: NOW - MIN_GAP_MS }, null, NOW)).toBe(true);
  });
});

describe('гаралт задлах', () => {
  const stream = [
    '{"type":"system","subtype":"init"}',
    '{"type":"rate_limit_event","rate_limit_info":{"status":"allowed","unifiedWindows":{"five_hour":{"utilization":0.03,"resetsAt":1}}}}',
    '{"type":"rate_limit_event","rate_limit_info":{"status":"allowed","unifiedWindows":{"five_hour":{"utilization":0.04,"resetsAt":1},"seven_day":{"utilization":0.3,"resetsAt":2}}}}',
    '{"type":"rate_limit_event","rate_limit_info":{"status":"allowed"}}',
    '{"type":"result","subtype":"success","total_cost_usd":0.0008}',
    '{"type":"rate_limit_ev',
  ].join('\n');
  it('цонхтой хамгийн сүүлийн мэдээллийг авна, тасархай мөрийг алгасна', () => {
    expect(limitFromStream(stream)?.unifiedWindows?.five_hour?.utilization).toBe(0.04);
    expect(limitFromStream('')).toBeNull();
  });
  it('үнийг result-аас авна', () => {
    expect(costFromStream(stream)).toBe(0.0008);
    expect(costFromStream('{"type":"system"}')).toBeNull();
  });
});

describe('дуудлагын хэлбэр', () => {
  it('хямд, аюулгүй: Haiku, tool-гүй, MCP-гүй, нэг алхам, session хадгалахгүй', () => {
    const a = PROBE_ARGS.join(' ');
    expect(a).toContain('--model haiku');
    expect(PROBE_ARGS[PROBE_ARGS.indexOf('--tools') + 1]).toBe('');
    expect(a).toContain('--strict-mcp-config');
    expect(a).toContain('--max-turns 1');
    expect(a).toContain('--no-session-persistence');
    expect(a).not.toMatch(/--add-dir|--dangerously|bypassPermissions/);
  });
  it('унтраалттай бол харалтыг тэмдэглэх ч процесс асаахгүй', () => {
    let saves = 0;
    const p = createProber({ get: () => null, save: () => { saves++; }, log: () => {}, command: 'алга-команд', enabled: false });
    p.seen(NOW);
    expect(p.clock()).toEqual({ lastViewAt: NOW, lastProbeAt: 0, running: false });
    expect(saves).toBe(0);
  });
});
