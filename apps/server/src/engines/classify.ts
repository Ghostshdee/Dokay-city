import { killTree, detached } from './kill-tree.js';
import { spawn } from 'node:child_process';
import type { Agent } from '../core/config.js';
import { parseStreamLine } from './parse.js';

export type ClassifyOptions = {

  command?: string;
  commandArgs?: string[];

  timeoutMs?: number;
  model?: string;
};

export function classifyPrompt(text: string, agents: Agent[]): string {
  const rows = agents.map((a) => {
    const kw = a.routingKeywords.slice(0, 6).join(', ');
    return `- ${a.id} (${a.department}) — ${a.name}${kw ? `. Түлхүүр үг: ${kw}` : ''}`;
  });
  return [
    'Доорх даалгаврыг хамгийн тохирох агентад оноо.',
    '',
    'АГЕНТУУД:',
    ...rows,
    '',
    'ДААЛГАВАР:',
    text,
    '',
    'Жагсаалтад энэ ажлыг үнэхээр хийх агент байхгүй бол хамгийн ойрхныг нь хүчээр бүү сонго — зөвхөн none гэж бич.',
    'Зөвхөн нэг мөр бич: сонгосон агентын id (эсвэл none). Тайлбар, цэг, хашилт бүү нэм.',
  ].join('\n');
}

export function classifyArgs(prompt: string, model: string): string[] {
  return [
    '-p', prompt,
    '--output-format', 'stream-json',
    '--verbose',
    '--model', model,
    '--max-turns', '1',

    '--permission-mode', 'dontAsk',

    '--strict-mcp-config', '--tools', '', '--setting-sources', '',
    '--disable-slash-commands',
    '--no-session-persistence',
    '--effort', 'low',
    '--disallowed-tools',
    'Bash', 'WebFetch', 'WebSearch', 'Read', 'Grep', 'Glob', 'Write', 'Edit', 'Agent',
  ];
}

export async function classify(
  text: string,
  agents: Agent[],
  o: ClassifyOptions = {}
): Promise<string | null> {
  if (!o.command || !agents.length) return null;

  const args = [
    ...(o.commandArgs ?? []),
    ...classifyArgs(classifyPrompt(text, agents), o.model ?? 'haiku'),
  ];

  const child = spawn(o.command ?? 'claude', args, { windowsHide: true, detached, stdio: ['ignore', 'pipe', 'pipe'] });

  return new Promise<string | null>((resolve) => {
    let out = '';
    let answer: string | null = null;
    let settled = false;

    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };

    const timer = setTimeout(() => {
      killTree(child);
    }, o.timeoutMs ?? 15000);

    child.stderr.resume();
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      out += chunk;
      const lines = out.split('\n');
      out = lines.pop() ?? '';
      for (const line of lines) {
        for (const e of parseStreamLine(line)) {
          if (e.kind === 'result' && e.ok && e.text.trim()) answer = e.text.trim();
        }
      }
    });

    child.on('error', () => finish(null));
    child.on('close', () => {
      for (const e of parseStreamLine(out)) {
        if (e.kind === 'result' && e.ok && e.text.trim()) answer = e.text.trim();
      }

      const first = answer?.split('\n')[0]?.trim().replace(/^[«"'`]+|[»"'`.,]+$/g, '') ?? '';
      finish(first || null);
    });
  });
}
