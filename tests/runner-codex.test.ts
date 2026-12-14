import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../apps/server/src/core/config.js';
import { findCli } from '../apps/server/src/engines/cli.js';
const WORKSPACE_ROOT = process.cwd();
import { buildArgs, buildSystemPrompt, runAgent, type RunEvent, type RunOptions } from '../apps/server/src/engines/index.js';
import { buildCodexArgs, buildCodexStdin, parseCodexLine } from '../apps/server/src/engines/codex.js';

vi.mock('node:child_process', () => ({ spawn: vi.fn(), execFile: vi.fn() }));
const originalPlatform = process.platform;
afterEach(() => {
  Object.defineProperty(process, 'platform', { value: originalPlatform });
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const agent = loadConfig().agents.find((a) => a.status === 'active')!;
const sample = fs.readFileSync(new URL('./fixtures/codex-sample.jsonl', import.meta.url), 'utf8');

const tools = fs.readFileSync(new URL('./fixtures/codex-tools.jsonl', import.meta.url), 'utf8');
const parseFixture = (raw: string) => raw.split('\n').flatMap(parseCodexLine);
const options: RunOptions = { agent, prompt: 'Төслийг шалга.' };

describe('хоёр хөдөлгүүрийн эхлүүлэх файл', () => {
  it.each(['claude','codex'])('%s бүрхүүлийг шууд ажиллуулахгүй', name => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'shim-'));
    const shim = path.join(dir,name + '.cmd');
    fs.writeFileSync(shim,'IF EXIST "%dp0%node.exe"\r\n"%dp0%tool.js" %*');
    expect(findCli(shim)).toBeNull();
    fs.writeFileSync(path.join(dir,'tool.js'),'');
    expect(findCli(shim)).toEqual({ command:process.execPath,args:[path.join(dir,'tool.js')] });
  });
  it.each(['claude','codex'])('%s олдоогүй', name => expect(findCli(name,'')).toBeNull());
  it('бүтэн замаар программ сонгоно', () => expect(findCli(process.execPath)?.command).toBe(process.execPath));
});

describe('Codex аргумент', () => {
  it('унших шат: хувийн тохиргоог алгасаж, зөвхөн уншина; нэмэлт хавтсанд бичих эрх өгөхгүй', () => {
    const o = { ...options, extraDirs: ['C:/extra'], skillFiles: ['C:/skills/SKILL.md'] };
    const args = buildCodexArgs(o);
    expect(args.slice(0, 4)).toEqual(['exec', '--json', '--ignore-user-config', '--skip-git-repo-check']);
    expect(args[args.indexOf('-s') + 1]).toBe('read-only');
    expect(args[args.indexOf('-C') + 1]).toBe(WORKSPACE_ROOT);
    expect(args).not.toContain('--add-dir');
    expect(args).not.toContain('--ephemeral');
    expect(args.join(' ')).not.toContain('network_access');
    const outputFile = args[args.indexOf('-o') + 1]!;
    expect(path.dirname(outputFile)).toBe(os.tmpdir());
    const nextArgs = buildCodexArgs(options);
    expect(outputFile).not.toBe(nextArgs[nextArgs.indexOf('-o') + 1]);
    expect(args.at(-1)).toBe('-');
    expect(buildCodexStdin(o)).toContain('C:/skills/SKILL.md');
    expect(buildCodexStdin(o)).toContain('C:/extra');
  });

  it('бичих шат: зөвхөн зөвшөөрсөн хавтаст workspace-write, сүлжээг асаахгүй', () => {
    const args = buildCodexArgs({ ...options, write: { dir: 'C:/approved' }, extraDirs: ['C:/extra'] });
    expect(args[args.indexOf('-s') + 1]).toBe('workspace-write');
    expect(args[args.indexOf('-C') + 1]).toBe('C:/approved');
    expect(args).toContain('--ignore-user-config');
    expect(args).not.toContain('--add-dir');
    expect(args.join(' ')).not.toContain('network_access');
  });

  it('анхдагч загвар, effort нэг газраас; Claude-ийн загвар, effort нөлөөлөхгүй', () => {
    const args = buildCodexArgs({ ...options, agent: { ...agent, model: 'claude-model', effort: 'low' } });
    expect(args).not.toContain('-m');
    expect(args).toContain('model_reasoning_effort="medium"');
  });

  it('агентын Codex загвар, effort анхдагчийг солино', () => {
    const args = buildCodexArgs({ ...options, agent: { ...agent, codexModel: 'test-model', codexEffort: 'xhigh' } });
    expect(args[args.indexOf('-m') + 1]).toBe('test-model');
    expect(args).toContain('model_reasoning_effort="xhigh"');
  });

  it.each(['win32', 'linux'] as const)('%s: зөвхөн Windows дээр unelevated sandbox-ийг ил заана', (platform) => {
    Object.defineProperty(process, 'platform', { value: platform });
    expect(buildCodexArgs(options).includes('windows.sandbox="unelevated"')).toBe(platform === 'win32');
  });

  it('систем, ур чадварын заавар prompt-ийн өмнө орно; унтраасан команд орохгүй', () => {
    const withCommands = { ...agent, permissions: { ...agent.permissions, runCommands: ['check'] } };
    const o = { ...options, agent: withCommands, skillFiles: ['skills/test/SKILL.md'] };
    const prompt = buildCodexStdin(o);
    expect(prompt.startsWith(buildSystemPrompt(withCommands))).toBe(true);
    expect(prompt).not.toContain('run-command.mjs');
    expect(prompt).toContain('skills/test/SKILL.md\n\nТөслийг шалга.');
  });

  it('40 000 тэмдэгтийн prompt зөвхөн stdin-д бүтнээр орно', () => {
    const prompt = 'Ө'.repeat(40_000);
    const o = { ...options, prompt };
    const args = buildCodexArgs(o);
    expect(args.at(-1)).toBe('-');
    expect(args.join(' ')).not.toContain(prompt);
    expect(args.join(' ').length).toBeLessThan(32_767);
    expect(buildCodexStdin(o)).toBe(`${buildSystemPrompt(agent)}\n\n${prompt}`);
  });
});

describe('Codex JSONL задлагч', () => {
  it('жишээ урсгал: эхлэл, текст, амжилт; доллар ба rate_limits байхгүй, usage хадгалагдана', () => {
    const events = parseFixture(sample);
    expect(events).toEqual([
      { kind: 'state', state: 'THINKING' },
      { kind: 'state', state: 'THINKING' },
      { kind: 'text', text: 'Хоёр' },
      { kind: 'result', ok: true, text: '', costUsd: undefined, usage: {
        input_tokens: 12, cached_input_tokens: 0, cache_write_input_tokens: 0,
        output_tokens: 5, reasoning_output_tokens: 0,
      } },
      { kind: 'state', state: 'SUCCESS' },
    ]);
    expect(events.some((e) => e.kind === 'limit')).toBe(false);
  });

  it('зохиосон fixture: команд, файл, reasoning болон бүх алдааны хэлбэр', () => {
    const events = parseFixture(tools);
    expect(events.filter((e) => e.kind === 'tool')).toEqual([
      { kind: 'tool', tool: 'Bash', detail: 'rg --files apps' },
      { kind: 'tool', tool: 'Edit', detail: 'apps/example.ts' },
    ]);
    expect(events[0]).toEqual({ kind: 'state', state: 'THINKING' });
    expect(events.filter((e) => e.kind === 'error')).toEqual([
      { kind: 'error', message: 'Файлд хандах эрх алга' },
      { kind: 'error', message: 'Ажил тасарлаа' },
      { kind: 'error', message: 'Холболт тасарлаа' },
    ]);
    expect(events).toContainEqual({ kind: 'result', ok: false, text: 'Ажил тасарлаа', costUsd: undefined });
  });

  it.each(['', '   ', '{тасарсан', 'null', '42', '[]', '{"type":"future.event"}',
    '{"type":"item.completed","item":{"type":"future_item"}}',
    '{"type":"item.completed","item":null}', '{"type":"item.updated","item":{}}',
  ])('эвдэрсэн ба үл мэдэх мөрийг алгасана: %s', (line) => {
    expect(parseCodexLine(line)).toEqual([]);
  });
});

function mockProcess(raw: string, code = 0, stderr = '', writeOutput = false) {
  const child = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(), pid: undefined, kill: vi.fn(),
  });
  vi.mocked(spawn).mockImplementation((_command, args) => {
    queueMicrotask(() => {
      if (writeOutput) {
        const values = args as string[];
        fs.writeFileSync(values[values.indexOf('-o') + 1]!, '2');
      }
      child.stdout.write(raw.slice(0, 17));
      child.stdout.write(raw.slice(17).trimEnd());
      child.stderr.write(stderr);
      child.emit('close', code);
    });
    return child as unknown as ReturnType<typeof spawn>;
  });
  return child;
}

async function collect(o: RunOptions) {
  const events: RunEvent[] = [];
  for await (const event of runAgent(o)) events.push(event);
  return events;
}

describe('хөдөлгүүрийн сонголт ба нийтлэг процесс', () => {
  it('engine байхгүй агент Claude аргумент, задлагчийг яг хэвээр ашиглана', async () => {
    const o = { ...options, agent: { ...agent, engine: undefined } };
    mockProcess('{"type":"result","subtype":"success","result":"бэлэн","total_cost_usd":0.01}\n');
    const events = await collect(o);
    expect(spawn).toHaveBeenCalledWith('claude', buildArgs(o), expect.objectContaining({
      cwd: WORKSPACE_ROOT, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
      env: expect.objectContaining({ DOKAY_AGENT: agent.id }),
    }));
    expect(events).toContainEqual(expect.objectContaining({ kind: 'result', text: 'бэлэн', costUsd: 0.01 }));
  });

  it('Codex: жишээ урсгал-ийн текст result-д дамжиж, usage үлдэнэ, түр файл цэвэрлэгдэнэ', async () => {
    const child = mockProcess(sample, 0, '', true);
    const end = vi.spyOn(child.stdin, 'end');
    const o = { ...options, agent: { ...agent, engine: 'codex' as const } };
    const events = await collect(o);
    const [command, args, spawnOptions] = vi.mocked(spawn).mock.calls.at(-1)!;
    expect(command).toBe('codex');
    expect(args).toContain('--ignore-user-config');
    expect(args?.at(-1)).toBe('-');
    expect(spawnOptions).toMatchObject({ cwd: WORKSPACE_ROOT, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    expect(spawnOptions).not.toHaveProperty('shell', true);
    expect(end).toHaveBeenCalledWith(buildCodexStdin(o), 'utf8');
    expect(child.stdin.read()?.toString('utf8')).toBe(buildCodexStdin(o));
    expect(child.stdin.writableEnded).toBe(true);
    expect(events).toContainEqual(expect.objectContaining({ kind: 'result', ok: true, text: 'Хоёр', usage: expect.objectContaining({ input_tokens: 12 }) }));
    const values = args as string[];
    expect(fs.existsSync(values[values.indexOf('-o') + 1]!)).toBe(false);
  });

  it('Codex бичих шатанд cwd болон -C адил; тестийн командын орлуулгыг дэмжинэ', async () => {
    mockProcess(sample);
    await collect({ ...options, agent: { ...agent, engine: 'codex' }, write: { dir: 'C:/approved' }, command: 'fixture', commandArgs: ['sample'] });
    const [command, args, spawnOptions] = vi.mocked(spawn).mock.calls.at(-1)!;
    expect(command).toBe('fixture');
    expect(args?.slice(0, 2)).toEqual(['sample', 'exec']);
    expect(spawnOptions).toMatchObject({ cwd: 'C:/approved' });
  });

  it('Codex turn.failed-ийн шалтгаан stderr-ээс урьтаж алдаанд үлдэнэ', async () => {
    mockProcess('{"type":"turn.failed","error":{"message":"Үндсэн шалтгаан"}}', 1, 'Бусад алдаа');
    const events = await collect({ ...options, agent: { ...agent, engine: 'codex' } });
    expect(events.at(-2)).toEqual({ kind: 'error', message: 'Үндсэн шалтгаан' });
    expect(events.at(-1)).toEqual({ kind: 'state', state: 'ERROR' });
  });

  it('Codex error үйл явдлын шалтгааныг ерөнхий гарах кодоор дарж бичихгүй', async () => {
    mockProcess('{"type":"error","message":"Бодит алдаа"}', 1);
    const events = await collect({ ...options, agent: { ...agent, engine: 'codex' } });
    expect(events.at(-2)).toEqual({ kind: 'error', message: 'Бодит алдаа' });
  });

  it('Codex процесс мөн нийтлэг цуцлалтыг ашиглана', async () => {
    const ctrl = new AbortController();
    const child = Object.assign(new EventEmitter(), {
      stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(), pid: undefined, kill: vi.fn(),
    });
    child.kill.mockImplementation(() => { child.emit('close', null); return true; });
    vi.mocked(spawn).mockImplementation(() => {
      queueMicrotask(() => child.stdout.write('{"type":"thread.started"}\n'));
      return child as unknown as ReturnType<typeof spawn>;
    });
    const events: RunEvent[] = [];
    for await (const event of runAgent({ ...options, agent: { ...agent, engine: 'codex' }, signal: ctrl.signal })) {
      events.push(event);
      if (event.kind === 'state' && event.state === 'THINKING') ctrl.abort();
    }
    expect(child.kill).toHaveBeenCalledWith('SIGTERM');
    expect(events).toContainEqual({ kind: 'cancelled' });
    expect(events.some((e) => e.kind === 'error')).toBe(false);
  });
});
