import fs from 'node:fs';
import path from 'node:path';
import type { Task } from '../core/db.js';
import type { City } from '../core/config.js';
import type { Access } from '../core/permissions.js';
import { listNotes } from './browse.js';

export function keepRealLinks(text: string, notes: Set<string>): string {
  return text.replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, (_m, name: string, alias?: string) => {
    const target = name.trim();
    if (notes.has(target)) return alias ? `[[${target}${alias}]]` : `[[${target}]]`;
    return alias ? alias.slice(1) : target;
  });
}

export function safeFileName(title: string): string {
  const clean = title
    .replace(/[\\/:*?"<>|#^[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return clean || 'Нэргүй даалгавар';
}
export type ReportInput = {
  task: Task;
  tools: Record<string, number>;
  durationMs: number | null;
  changed: string[];
};

export function buildReport(input: ReportInput, notes: Set<string>): string {
  const { task, tools, durationMs, changed } = input;
  const date = new Date(task.finished_at ?? task.created_at);
  const stamp = date.toISOString().slice(0, 10);
  const toolLine = Object.entries(tools).map(([t, n]) => `${t} ×${n}`).join(' · ') || 'алга';

  const lines = [
    '---',
    'tags: [тэмдэглэл, агентын-тайлан]',
    `updated: ${stamp}`,
    '---',
    '',
    `# ${safeFileName(task.title)}`,
    '',
    `**${task.agent_id}** · ${task.department.toUpperCase()} · ${stamp}`,
    '',
    '| | |',
    '|---|---|',
    `| Төлөв | ${task.status} |`,
    `| Оролдлого | ${task.attempt} |`,
    `| Үргэлжилсэн | ${durationMs == null ? '—' : `${(durationMs / 1000).toFixed(1)} сек`} |`,
    `| Өртөг | ${task.cost_usd == null ? '—' : `$${task.cost_usd.toFixed(4)}`} |`,
    `| Хэрэгсэл | ${toolLine} |`,
    '',
  ];

  if (changed.length) {
    lines.push('## Өөрчилсөн файл', '', ...changed.map((f) => `- \`${f}\``), '');
  }

  lines.push('## Агентын хариу', '', keepRealLinks(task.output ?? '(хариу алга)', notes), '');

  if (task.error) lines.push('## Алдаа', '', '```', task.error, '```', '');

  return lines.join('\n');
}

export function writeReport(input: ReportInput, notes: City['notes'], access: Access): string {
  const root = access.resolve(notes.folder);
  const dir = path.join(root, notes.reports);
  if (!access.allowed(dir, 'write', root)) throw new Error('Тайлан бичих эрх хаалттай байна');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date(input.task.finished_at ?? input.task.created_at).toISOString().slice(0, 10);
  const base = stamp + ' — ' + safeFileName(input.task.title);
  let file = path.join(dir, base + '.md');
  for (let i = 2; access.allowed(file, 'write', dir) && fs.existsSync(file); i++) {
    file = path.join(dir, base + ' (' + i + ').md');
  }
  if (!access.allowed(file, 'write', dir)) throw new Error('Тайлангийн зам хаалттай байна');
  const names = new Set(listNotes(root, access).map(n => n.name));
  fs.writeFileSync(file, buildReport(input, names), { flag: 'wx', encoding: 'utf8' });
  return path.relative(access.root, file);
}
