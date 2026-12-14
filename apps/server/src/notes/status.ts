import fs from 'node:fs';
import path from 'node:path';
import type { City } from '../core/config.js';
import type { Access } from '../core/permissions.js';
import { readNote, listNotes } from './browse.js';

export function notesStatus(notes: City['notes'], access: Access) {
  const root = access.resolve(notes.folder);
  const current = readNote(root, notes.current, access)?.content;
  const todos = readNote(root, notes.todo, access)?.content ?? '';
  const list = listNotes(root, access);
  return {
    exists: access.allowed(root) && fs.existsSync(root),
    current: current ? currentFocus(current) : null,
    todoOpen: (todos.match(/^- \[ \]/gm) ?? []).length,
    todoDone: (todos.match(/^- \[x\]/gim) ?? []).length,
    notes: list.length,
    reports: list.filter(n => n.dir === path.normalize(notes.reports).split(path.sep).join('/')).length,
  };
}

export const FOCUS_ITEMS = 4;
export const FOCUS_ITEM_CHARS = 140;

export function plainInline(s: string): string {
  return s
    .replace(/!\[\[[^\]]*\]\]/g, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(^|[^*\w])\*(?!\s)([^*]+?)\*(?!\w)/g, '$1$2')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/==([^=]+)==/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function cut(s: string, max: number): string {
  if (s.length <= max) return s;
  const head = s.slice(0, max);
  const sp = head.lastIndexOf(' ');
  const base = sp > max * 0.6 ? head.slice(0, sp) : head;
  return `${base.replace(/[\s,.;:·—–-]+$/, '')}…`;
}

export function currentFocus(md: string, maxItems = FOCUS_ITEMS, maxChars = FOCUS_ITEM_CHARS): string {
  let lines = md.split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith('## 🎯'));
  if (start !== -1) {
    lines = lines.slice(start + 1);
  } else {

    if (lines[0]?.trim() === '---') {
      const end = lines.indexOf('---', 1);
      lines = end === -1 ? lines : lines.slice(end + 1);
    }
    const title = lines.findIndex((l) => /^#\s/.test(l));
    if (title !== -1) lines = lines.slice(title + 1);
  }

  const items: string[] = [];
  let cur: string | null = null;
  const flush = () => {
    const text = cur == null ? '' : plainInline(cur);
    if (text && text !== '•') items.push(cut(text, maxChars));
    cur = null;
  };

  for (const raw of lines) {
    if (items.length >= maxItems) break;
    if (/^#{1,6}\s/.test(raw) || /^---\s*$/.test(raw)) break;
    const line = raw.replace(/^\s*(?:>\s?)+/, '');
    const callout = line.match(/^\[![\w-]+\][+-]?\s*(.*)$/);
    if (callout) {
      flush();
      cur = callout[1] ?? '';
      flush();
      continue;
    }
    if (!line.trim()) { flush(); continue; }
    const bullet = line.match(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/);
    if (bullet) {
      flush();
      cur = `• ${bullet[1] ?? ''}`;
      continue;
    }
    cur = cur == null ? line : `${cur} ${line.trim()}`;
  }
  flush();
  return items.slice(0, maxItems).join('\n');
}
