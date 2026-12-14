import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { configDir, dataDir } from '../core/paths.js';
import { buildArgs } from './claude.js';
import { buildCodexArgs, buildCodexStdin, parseCodexLine } from './codex.js';
import { parseStreamLine, type RunEvent } from './parse.js';
import { detached, killTree } from './kill-tree.js';
import type { RunOptions } from './options.js';
import { demoInput } from './demo.js';
export { buildArgs, secretDenies, BASH_DENY } from './claude.js';
export { buildSystemPrompt } from './prompt.js';
export { parseStreamLine, type RunEvent } from './parse.js';
export type { RunOptions } from './options.js';

export function engineError(engine: string, message: string) {
  if (/not (?:logged|signed) in|unauthenticated|unauthorized|\b401\b|invalid (?:api key|token)|(?:token|session|credential).*expir|authentication (?:failed|required)|please (?:run .?login|log in|sign in)|codex login/i.test(message)) {
    if (engine === 'claude') return 'Claude Code-д нэвтрээгүй байна. Терминалд claude гэж ажиллуулаад нэвтэрнэ үү.';
    if (engine === 'codex') return 'Codex-д нэвтрээгүй байна. Терминалд codex login гэж ажиллуулаад нэвтэрнэ үү.';
  }
  return message;
}

export async function* runAgent(o: RunOptions): AsyncGenerator<RunEvent> {
  if (o.signal?.aborted) { yield { kind: 'cancelled' }; return; }
  const engine = o.selected?.engine ?? o.agent.engine ?? 'claude';
  const isCodex = engine === 'codex';
  const demo = engine === 'demo';
  const bin = o.selected ? o.selected.bin : { command: o.command ?? engine, args: o.commandArgs ?? [] };
  if (!bin) {
    yield { kind: 'error', message: engine + ' олдсонгүй. Программыг суулгах эсвэл city.local.json дахь engines.' + engine + '.command замыг засна уу.' };
    return;
  }
  const { command } = bin;
  const engineArgs = demo ? [] : isCodex ? buildCodexArgs(o) : buildArgs(o);
  const stdin = demo ? demoInput(o) : isCodex ? buildCodexStdin(o) : o.prompt;
  const args = [...bin.args, ...engineArgs];
  const lastMessageFile = isCodex ? engineArgs[engineArgs.indexOf('-o') + 1] : undefined;
  let lastText = '';
  const parseLine = isCodex ? (line: string): RunEvent[] => parseCodexLine(line).map((event) => {
    if (event.kind === 'text') lastText = event.text;

    return event.kind === 'result' && event.ok ? { ...event, text: lastText } : event;
  }) : parseStreamLine;

  const child = spawn(command, args, {
    cwd: demo ? o.access!.root : o.cwd ?? o.write?.dir ?? o.access?.root ?? process.cwd(),
    detached,

    env: { ...process.env, DOKAY_AGENT: o.agent.id, DOKAY_CONFIG_DIR: configDir(), DOKAY_DATA_DIR: dataDir() },
    windowsHide: true,

    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const queue: RunEvent[] = [];
  let done = false;
  let cancelled = false;
  let wake: (() => void) | null = null;

  let failText = '';
  const push = (e: RunEvent) => {
    if (cancelled && e.kind !== 'cancelled') return;
    if (e.kind === 'result' && !e.ok && e.text.trim()) failText = e.text.trim();
    if (isCodex && e.kind === 'error' && e.message.trim()) failText = e.message.trim();
    if (e.kind === 'error') e = { ...e, message: engineError(engine,e.message) };
    if (e.kind === 'result' && !e.ok) e = { ...e, text: engineError(engine,e.text) };
    queue.push(e);
    wake?.();
  };

  const cleanStderr = (raw: string) =>
    raw
      .replace(/\x1b\[[0-9;]*m/g, '')
      .split('\n')
      .filter((l) => l.trim() && !/^\s*Warning:/i.test(l))
      .join('\n')
      .trim();

  const onAbort = () => {
    cancelled = true;
    push({ kind: 'cancelled' });
    killTree(child);
  };
  o.signal?.addEventListener('abort', onAbort, { once: true });

  let buffer = '';
  child.stdout!.setEncoding('utf8');
  child.stdout!.on('data', (chunk: string) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) for (const e of parseLine(line)) push(e);
  });

  let stderr = '';
  child.stderr!.setEncoding('utf8');
  child.stderr!.on('data', (c: string) => { stderr += c; });

  child.on('error', (err) => { push({ kind: 'error', message: err.message }); done = true; wake?.(); });
  child.on('close', (code) => {
    if (lastMessageFile) {
      try { fs.rmSync(lastMessageFile, { force: true }); } catch {  }
    }
    o.signal?.removeEventListener('abort', onAbort);
    for (const e of parseLine(buffer)) push(e);
    if (cancelled) {
      done = true;
      wake?.();
      return;
    }
    if (code !== 0 || failText) {
      const why = failText || cleanStderr(stderr) || `${command} ${code} кодоор дууслаа`;
      push({ kind: 'error', message: why });
      push({ kind: 'state', state: 'ERROR' });
    }
    done = true;
    wake?.();
  });

  if (stdin !== undefined && child.stdin) {

    child.stdin.on('error', (err) => push({ kind: 'error', message: err.message }));
    child.stdin.end(stdin, 'utf8');
  }

  while (!done || queue.length) {
    if (!queue.length) {
      await new Promise<void>((resolve) => { wake = resolve; });
      wake = null;
      continue;
    }
    yield queue.shift()!;
  }
}
