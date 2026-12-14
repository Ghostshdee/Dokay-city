import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { codexLimitsFromText, getCodexLimits } from '../apps/server/src/integrations/codex-limits.js';

const ev = (ts: string, p5: number, p7: number, extra = {}) => JSON.stringify({
  timestamp: ts, type: 'event_msg',
  payload: { type: 'token_count', info: {}, rate_limits: {
    limit_id: 'codex', plan_type: 'plus',
    primary: { used_percent: p5, window_minutes: 300, resets_at: 2000000000 },
    secondary: { used_percent: p7, window_minutes: 10080, resets_at: 2000500000 }, ...extra } },
});

describe('codex-limits', () => {
  it('хамгийн сүүлийн token_count-ыг авна, хувийг 0–1 болгоно', () => {
    const txt = [ev('2015-11-05T01:00:00Z', 10, 3), '{"type":"response_item","payload":{}}', ev('2015-11-05T02:00:00Z', 42.5, 7)].join('\n');
    const r = codexLimitsFromText(txt)!;
    expect(r.info.unifiedWindows.five_hour).toEqual({ utilization: 0.425, resetsAt: 2000000000 });
    expect(r.info.unifiedWindows.seven_day?.utilization).toBeCloseTo(0.07);
    expect(r.plan).toBe('plus');
    expect(r.updatedAt).toBe('2015-11-05T02:00:00Z');
  });
  it('цонхыг урт нь (минут)-аар танина — дараалал солигдсон ч', () => {
    const o = JSON.parse(ev('t', 0, 0));
    const rl = o.payload.rate_limits;
    [rl.primary, rl.secondary] = [{ used_percent: 70, window_minutes: 10080, resets_at: 5 }, { used_percent: 20, window_minutes: 300, resets_at: 4 }];
    const r = codexLimitsFromText(JSON.stringify(o))!;
    expect(r.info.unifiedWindows.five_hour?.utilization).toBeCloseTo(0.2);
    expect(r.info.unifiedWindows.seven_day?.utilization).toBeCloseTo(0.7);
  });
  it('өөр limit_id, тасархай мөр, хязгааргүй текст → null', () => {
    expect(codexLimitsFromText(ev('t', 1, 1, { limit_id: 'other' }))).toBeNull();
    expect(codexLimitsFromText('{"rate_limits": {tasarkhai')).toBeNull();
    expect(codexLimitsFromText('')).toBeNull();
  });
  it('хавтсаас хамгийн шинэ бүртгэлийг уншина', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cx-'));
    const d1 = path.join(root, '2015', '11', '04'), d2 = path.join(root, '2015', '11', '05');
    fs.mkdirSync(d1, { recursive: true }); fs.mkdirSync(d2, { recursive: true });
    fs.writeFileSync(path.join(d1, 'a.jsonl'), ev('2015-11-04T00:00:00Z', 90, 50));
    fs.writeFileSync(path.join(d2, 'b.jsonl'), ev('2015-11-05T00:00:00Z', 12, 34) + '\n');
    const r = getCodexLimits(root)!;
    expect(r.info.unifiedWindows.five_hour?.utilization).toBeCloseTo(0.12);
    expect(getCodexLimits(path.join(root, 'алга'))).toBeNull();
    fs.rmSync(root, { recursive: true, force: true });
  });
});
