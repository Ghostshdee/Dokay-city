import { describe, expect, it } from 'vitest';
import { STATE_MN, type AgentState } from '../apps/web/src/agents/agent-state.js';
import { HATS } from '../apps/web/src/agents/pixel-maps.js';
import { loadConfig } from '../apps/server/src/core/config.js';
import { parseStreamLine } from '../apps/server/src/engines/index.js';

describe('төлөвийн нэрс', () => {
  it('найман төлөв бүгд монгол нэртэй', () => {
    expect(Object.keys(STATE_MN)).toHaveLength(8);
    for (const name of Object.values(STATE_MN)) expect(name.trim().length).toBeGreaterThan(2);
  });

  it('серверээс ирдэг төлөв бүр нэртэй', () => {
    const fromServer = [
      { type: 'system', subtype: 'init' },
      { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Grep', input: {} }] } },
      { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: {} }] } },
      { type: 'result', subtype: 'success', result: '' },
      { type: 'result', subtype: 'error_max_turns', is_error: true, result: '' },
    ].flatMap((line) => parseStreamLine(JSON.stringify(line)))
      .flatMap((e) => (e.kind === 'state' ? [e.state] : []));
    expect(fromServer.length).toBeGreaterThan(0);
    for (const s of fromServer) expect(STATE_MN[s as AgentState], s).toBeDefined();
  });
});

describe('гэрийн хувцас', () => {
  const looks = loadConfig().departments.map((d) => (d as { look?: string }).look ?? '');

  it('гэр бүр өөрийн гэсэн малгайтай, хоёр гэр ижил хувцаслахгүй', () => {
    for (const look of looks) expect(Object.keys(HATS), look).toContain(look);
    expect(new Set(looks).size).toBe(looks.length);
  });

  it('өөрийн хувцас сонгоогүй шинэ гэрт ерөнхий малгай бий, хэрэглэгдээгүй зураг үлдээгүй', () => {
    expect(HATS['default']).toBeDefined();
    expect(Object.keys(HATS).filter((k) => k !== 'default').sort()).toEqual([...looks].sort());
  });
});
