import { describe, expect, it } from 'vitest';
import { parseActivity } from '../apps/server/src/integrations/claude-activity.js';

const T0 = Date.parse('2015-09-25T13:00:00Z');
const iso = (sec: number) => new Date(T0 + sec * 1000).toISOString();
const order = (sec: number, text = 'зарлиг') => JSON.stringify({ type: 'user', timestamp: iso(sec), message: { content: text } });
const result = (sec: number) => JSON.stringify({ type: 'user', timestamp: iso(sec), message: { content: [{ type: 'tool_result', content: 'ok' }] } });
const tool = (sec: number, name: string, input: Record<string, unknown> = {}) =>
  JSON.stringify({ type: 'assistant', timestamp: iso(sec), message: { content: [{ type: 'tool_use', name, input }] } });
const text = (sec: number) => JSON.stringify({ type: 'assistant', timestamp: iso(sec), message: { content: [{ type: 'text', text: 'бэлэн' }] } });
const deptOf = (id: string) => ({ 'research-analyst': 'knowledge', 'security-repository-auditor': 'security' } as Record<string, string>)[id] ?? null;

describe('Зарлигчийн үйлдэл (jsonl → төлөв)', () => {
  it('эзэн нь бичсэн даруйд бодож байна', () => {
    const a = parseActivity([order(0)], T0 + 5_000, deptOf);
    expect(a.state).toBe('thinking');
  });

  it('файл засаж байхад — ажиллаж байна, шошготой', () => {
    const a = parseActivity([order(0), tool(3, 'Edit')], T0 + 10_000, deptOf);
    expect(a.state).toBe('working');
    expect(a.label).toBe('файл засаж байна');
  });

  it('хотын агентыг туслахаар дуудвал даалгавар өгч байна, гэр нь мэдэгдэнэ', () => {
    const a = parseActivity([order(0), tool(2, 'Agent', { subagent_type: 'security-repository-auditor', description: 'Нууц үг хайх' })], T0 + 5_000, deptOf);
    expect(a.state).toBe('dispatching');
    expect(a.dispatches).toEqual([{ to: 'security-repository-auditor', dept: 'security', label: 'Нууц үг хайх', at: iso(2) }]);
  });

  it('run-task.mjs-ээр илгээсэн ажил тэр агентынхаа гэрт харагдана', () => {
    const cmd = 'node scripts/run-task.mjs research-analyst "Үнийг судал"';
    const a = parseActivity([tool(1, 'PowerShell', { command: cmd })], T0 + 3_000, deptOf);
    expect(a.dispatches[0]).toMatchObject({ to: 'research-analyst', dept: 'knowledge', label: 'Үнийг судал' });
  });

  it('PowerShell Start-Process хэлбэрийн run-task-ийг ч таньна', () => {
    const cmd = `Start-Process -FilePath node -ArgumentList 'scripts/run-task.mjs','research-analyst','"Үнийг судал"' -WindowStyle Hidden`;
    const a = parseActivity([tool(1, 'PowerShell', { command: cmd })], T0 + 3_000, deptOf);
    expect(a.dispatches[0]).toMatchObject({ to: 'research-analyst', dept: 'knowledge', label: 'Үнийг судал' });
  });

  it('танигдахгүй subagent Их гэр рүү', () => {
    const a = parseActivity([tool(1, 'Agent', { subagent_type: 'Explore', description: 'хайх' })], T0 + 2_000, deptOf);
    expect(a.dispatches[0]!.dept).toBe('heart');
  });

  it('хариулаад дууссан бол — хүлээж байна', () => {
    const a = parseActivity([order(0), tool(2, 'Read'), result(3), text(4)], T0 + 6_000, deptOf);
    expect(a.state).toBe('idle');
  });

  it('удаан хөдөлгөөнгүй бол — хүлээж байна, хуучин даалгавар алга', () => {
    const lines = [tool(0, 'Agent', { subagent_type: 'Explore', description: 'x' })];
    const a = parseActivity(lines, T0 + 20 * 60_000, deptOf);
    expect(a.state).toBe('idle');
    expect(a.dispatches).toEqual([]);
  });

  it('дэд агентын (sidechain) мөр, эвдэрсэн мөрийг тоохгүй', () => {
    const side = JSON.stringify({ type: 'assistant', isSidechain: true, timestamp: iso(5), message: { content: [{ type: 'tool_use', name: 'Edit' }] } });
    const a = parseActivity([text(0), side, '{эвдэрсэн'], T0 + 6_000, deptOf);
    expect(a.state).toBe('idle');
  });

  it('урт токен маягийн текстийг нууна', () => {
    const a = parseActivity([tool(1, 'Agent', { subagent_type: 'Explore', description: `x ${'a'.repeat(50)}` })], T0 + 2_000, deptOf);
    expect(a.dispatches[0]!.label).not.toContain('aaaaaaaaaa');
  });
});
