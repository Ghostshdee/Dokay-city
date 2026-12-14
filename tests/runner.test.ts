import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BASH_DENY, buildArgs, buildSystemPrompt, parseStreamLine, runAgent, secretDenies } from '../apps/server/src/engines/index.js';
import { accessFor } from '../apps/server/src/core/access.js';
import { commandPrefix } from '../apps/server/src/engines/prompt.js';
import { loadConfig } from '../apps/server/src/core/config.js';

const cfg = loadConfig();
const agent = cfg.agents.find((a) => a.id === 'information-curator')!;
const writer = cfg.agents.find((a) => a.id === 'full-stack-engineer')!;

describe('stream-json задлагч', () => {
  it('init → THINKING', () => {
    expect(parseStreamLine(JSON.stringify({ type: 'system', subtype: 'init' })))
      .toEqual([{ kind: 'state', state: 'THINKING' }]);
  });

  it('текст блок', () => {
    const line = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: 'Сайн байна' }] } });
    expect(parseStreamLine(line)).toEqual([{ kind: 'text', text: 'Сайн байна' }]);
  });

  it('Grep → ANALYZING, Read → WORKING', () => {
    const grep = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Grep', input: { pattern: 'хайх' } }] } });
    expect(parseStreamLine(grep)).toEqual([
      { kind: 'tool', tool: 'Grep', detail: 'хайх' },
      { kind: 'state', state: 'ANALYZING' },
    ]);
    const read = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: 'C:\\a.md' } }] } });
    expect(parseStreamLine(read)[1]).toEqual({ kind: 'state', state: 'WORKING' });
  });

  it('амжилттай үр дүн → SUCCESS', () => {
    const line = JSON.stringify({ type: 'result', subtype: 'success', result: 'дууслаа', num_turns: 3, total_cost_usd: 0.01 });
    expect(parseStreamLine(line)).toEqual([
      { kind: 'result', ok: true, text: 'дууслаа', costUsd: 0.01, turns: 3 },
      { kind: 'state', state: 'SUCCESS' },
    ]);
  });

  it('алдаатай үр дүн → ERROR', () => {
    const line = JSON.stringify({ type: 'result', subtype: 'error_max_turns', is_error: true, result: '' });
    expect(parseStreamLine(line)[1]).toEqual({ kind: 'state', state: 'ERROR' });
  });

  it('эвдэрсэн мөр, хоосон мөрөнд унахгүй', () => {
    expect(parseStreamLine('{ бүрэн бус')).toEqual([]);
    expect(parseStreamLine('   ')).toEqual([]);
  });
});

describe('команд угсрах', () => {
  const args = buildArgs({ agent, prompt: 'туршилт' });

  it('stream-json, dontAsk горим (plan биш — загвар солигддог), зөвхөн уншдаг хэрэгсэл', () => {
    expect(args).toContain('--output-format');
    expect(args[args.indexOf('--output-format') + 1]).toBe('stream-json');
    expect(args[args.indexOf('--permission-mode') + 1]).toBe('dontAsk');
    const denied = args.slice(args.indexOf('--disallowed-tools') + 1);
    for (const t of ['Write', 'Edit', 'Agent']) expect(denied).toContain(t);
    expect(denied.slice(0, 3)).toEqual(['Bash', 'WebFetch', 'WebSearch']);
    expect(args).not.toContain('--allowed-tools');
    expect(args[args.indexOf('--tools')+1]).toBe('Read,Grep,Glob');
  });

  it('агентын яриа ~/.claude-д хадгалагдахгүй', () => {
    expect(args).toContain('--no-session-persistence');
  });

  it('агентад үүргийн заавар өгнө', () => {
    expect(buildSystemPrompt(writer)).toContain(writer.mnName!);
    expect(buildSystemPrompt(writer)).toContain('Зөвхөн уншиж шинжил');
  });

  it('агент хотын нэрээ мэднэ, өөрийгөө Зарлигч гэж андуурахгүй', () => {
    const p = buildSystemPrompt({ ...writer, mnName: 'Бүтээгч' });
    expect(p).toContain('«Бүтээгч»');
    expect(p).toContain('Хотын захирагчийн дүрээр');
    expect(p).toContain('Монгол хэлээр');
  });

  const city = structuredClone(cfg.city);
  city.commands.test!.enabled = true;
  it('идэвхтэй командын нэрийг яг заана', () => {
    const args = buildArgs({agent:writer, prompt:'x',city});
    expect(args).toContain('Bash(' + commandPrefix + ' test)');
    expect(args).not.toContain('Bash');
    expect(buildSystemPrompt(writer,undefined,[],[],city)).toContain('run-command.mjs');
    expect(buildArgs({ agent, prompt:'x',city })).toContain('Bash');
  });
  it('вэбэд хот болон агент хоёулаа зөвшөөрөх ёстой', () => {
    const researcher = cfg.agents.find(a => a.permissions.web)!;
    const online = { ...city, policy: { ...city.policy, web: true } };
    for (const [a,c,w,ok] of [[researcher,city,undefined,false],[researcher,online,undefined,true],
        [agent,online,undefined,false],[researcher,online,{dir:'out'},false]] as const) {
      const args = buildArgs({ agent:a,city:c,write:w,prompt:'x' });
      expect(args.slice(0,args.indexOf('--max-turns')).includes('WebSearch')).toBe(ok);
      expect(args.slice(args.indexOf('--disallowed-tools')).includes('WebFetch')).toBe(!ok);
    }
  });
  it('хоригийг унших, хайх, бичих бүх хэрэгсэлд дамжуулна', () => {
    const access = accessFor(city);
    for (const tool of ['Read','Grep','Glob','Edit','Write']) {
      expect(secretDenies(access.root,access)).toContain(tool + '(./private/**)');
      expect(secretDenies(access.root,access)).toContain(tool + '(**/.git/**)');
    }
  });
  it('унтраасан команд болон бичих эрхгүй бодлогод хаалга хаалттай', () => {
    for (const config of [cfg.city,{ ...city, policy:{...city.policy,write:false} }]) {
      expect(buildArgs({agent:writer,prompt:'x',city:config})).toContain('Bash');
    }
  });
  it('команд бүр бүртгэлтэй, үнэн зөв тайлагнах заавартай', () => {
    for (const a of cfg.agents) for (const n of a.permissions.runCommands ?? []) expect(city.commands[n]).toBeDefined();
    expect(buildSystemPrompt(writer)).toContain('бодит гаралтаар батал');
  });
  it('файл уншигч ба сүлжээний команд хаалттай', () => {
    const args = buildArgs({agent:writer,city,prompt:'x'});
    for (const denied of BASH_DENY) expect(args).toContain(denied);
  });
  it('нэмэлт хавтас нээхгүй', () => { expect(args).not.toContain('--add-dir'); });
  it('хэмнэлт: MCP, бүх skill-ийн жагсаалт ачаалахгүй', () => {
    expect(args).toContain('--strict-mcp-config');
    expect(args).toContain('--disable-slash-commands');
    expect(args).not.toContain('--mcp-config');
  });

  it('effort зөвхөн тохируулсан агентад', () => {
    const none = buildArgs({ agent: { ...writer, effort: undefined }, prompt: 'т' });
    expect(none).not.toContain('--effort');
    const low = buildArgs({ agent: { ...writer, effort: 'low' }, prompt: 'т' });
    expect(low[low.indexOf('--effort') + 1]).toBe('low');
  });

  it('config: бүх агент effort-той, загварын товч нэртэй', () => {
    for (const a of cfg.agents) {
      expect(['low', 'medium', 'high']).toContain(a.effort);
      expect(['haiku','sonnet','opus']).toContain(a.model);
    }
  });

  it('skill-ийн файлыг заавар болгож, хавтсыг нь уншихаар нээнэ', () => {
    const file = 'skills/note-organization/SKILL.md';
    const a = buildArgs({ agent: writer, prompt: 'т', skills: ['note-organization'], skillFiles: [file] });
    expect(a.join(' ')).toContain(file);
    expect(a[a.lastIndexOf('--add-dir') + 1]).toBe(path.dirname(file));
  });

  it('бичих горимд skill-ийн хавтас нэмж нээхгүй', () => {
    const a = buildArgs({ agent: writer, prompt: 'т', write: { dir: 'C:/w' }, skillFiles: ['C:/s/x/SKILL.md'] });
    expect(a).not.toContain('--add-dir');
  });
});

describe('процесс ажиллуулах (claude-г хиймэл скриптээр орлуулав)', () => {
  it('stdout-ын NDJSON-ыг үйл явдал болгоно', async () => {
    const fixture = fileURLToPath(new URL('./fixtures/fake-claude.mjs', import.meta.url));
    const events = [];
    for await (const e of runAgent({
      agent, prompt: 'туршилт', command: process.execPath, commandArgs: [fixture],
    })) events.push(e);

    expect(events.some((e) => e.kind === 'state' && e.state === 'THINKING')).toBe(true);
    expect(events.some((e) => e.kind === 'tool' && e.tool === 'Grep')).toBe(true);
    expect(events.some((e) => e.kind === 'result' && e.text === 'бэлэн')).toBe(true);
    expect(events.at(-1)).toEqual({ kind: 'state', state: 'SUCCESS' });
  }, 20000);
});
