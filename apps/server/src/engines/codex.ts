import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import type { RunOptions } from './options.js';
import type { RunEvent } from './parse.js';
import { buildSystemPrompt, webAllowed } from './prompt.js';

export function buildCodexArgs(o: RunOptions): string[] {
  const args = ['exec', '--json', '--ignore-user-config', '--skip-git-repo-check'];

  if (process.platform === 'win32') args.push('-c', 'windows.sandbox="unelevated"');
  const model = o.agent.codexModel ?? o.city?.engines.codex.model;
  if (model) args.push('-m', model);
  args.push('-c', webAllowed(o.agent,o.city,o.write) ? 'web_search="live"' : 'web_search="disabled"',
    '-c', `model_reasoning_effort="${o.agent.codexEffort ?? o.city?.engines.codex.effort ?? 'medium'}"`,
    '-s', o.write && o.city?.policy.write !== false && o.agent.permissions.write ? 'workspace-write' : 'read-only',
    '-C', o.cwd ?? o.write?.dir ?? o.access?.root ?? process.cwd(),
    '-o', path.join(os.tmpdir(), `dokay-codex-${randomUUID()}.txt`),
  );

  args.push('-');
  return args;
}

export function buildCodexStdin(o: RunOptions): string {
  const instructions = [buildSystemPrompt(o.agent, o.write, o.skills, o.skillFiles, o.city, o.departments)];

  if (!o.write && o.extraDirs?.length) instructions.push('Унших нэмэлт хавтас:', ...o.extraDirs);
  return [...instructions, o.prompt].join('\n\n');
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}

export function parseCodexLine(line: string): RunEvent[] {
  let msg: Record<string, unknown> | undefined;
  try { msg = record(JSON.parse(line)); } catch { return []; }
  if (!msg) return [];
  const type = msg['type'];
  if (type === 'thread.started' || type === 'turn.started') return [{ kind: 'state', state: 'THINKING' }];
  if (type === 'turn.completed') {
    const rawUsage = record(msg['usage']);
    const usage = rawUsage && Object.fromEntries(
      Object.entries(rawUsage).filter((entry): entry is [string, number] => typeof entry[1] === 'number')
    );
    return [
      { kind: 'result', ok: true, text: '', costUsd: undefined, usage },
      { kind: 'state', state: 'SUCCESS' },
    ];
  }
  if (type === 'turn.failed' || type === 'error') {
    const message = record(msg['error'])?.['message'] ?? msg['message'];
    const text = typeof message === 'string' ? message : 'Codex ажиллахад алдаа гарлаа';
    return [
      ...(type === 'turn.failed' ? [{ kind: 'result' as const, ok: false, text, costUsd: undefined }] : []),
      { kind: 'error', message: text },
      { kind: 'state', state: 'ERROR' },
    ];
  }
  if (type !== 'item.started' && type !== 'item.completed') return [];
  const item = record(msg['item']);
  if (!item) return [];
  switch (item['type']) {
    case 'agent_message':
      return type === 'item.completed' && typeof item['text'] === 'string' && item['text'].trim()
        ? [{ kind: 'text', text: item['text'].trim() }] : [];
    case 'command_execution':
      return type === 'item.started' ? [
        { kind: 'tool', tool: 'Bash', detail: typeof item['command'] === 'string' ? item['command'] : undefined },
        { kind: 'state', state: 'WORKING' },
      ] : [];
    case 'file_change': {
      if (type !== 'item.completed' || !Array.isArray(item['changes'])) return [];
      const events: RunEvent[] = [];
      for (const change of item['changes']) {
        const file = record(change)?.['path'];
        if (typeof file === 'string') events.push({ kind: 'tool', tool: 'Edit', detail: file });
      }
      if (events.length) events.push({ kind: 'state', state: 'WORKING' });
      return events;
    }
    case 'reasoning':
      return [{ kind: 'state', state: 'THINKING' }];
    case 'error':
      return type === 'item.completed' && typeof item['message'] === 'string'
        ? [{ kind: 'error', message: item['message'] }, { kind: 'state', state: 'ERROR' }] : [];
    default:
      return [];
  }
}
