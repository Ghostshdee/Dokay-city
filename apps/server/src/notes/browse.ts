import { createAccess } from '../core/permissions.js';
import fs from 'node:fs';
import path from 'node:path';

export type NoteMeta = { path: string; name: string; dir: string; mtime: string; size: number };

const SKIP = new Set(['node_modules']);
export const MAX_NOTES = 5000;
export const MAX_BYTES = 2 * 1024 * 1024;

export function listNotes(root: string, access = createAccess(root)): NoteMeta[] {
  const out: NoteMeta[] = [];
  const walk = (dir: string) => {
    if (!access.allowed(dir) || out.length >= MAX_NOTES) return;
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
      const full = path.join(dir, e.name);
      if (!access.allowed(full) || e.isSymbolicLink()) continue;
      if (e.isDirectory()) walk(full);
      else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) {
        let st: fs.Stats;
        try { st = fs.statSync(full); } catch { continue; }
        const rel = path.relative(root, full).split(path.sep).join('/');
        out.push({
          path: rel,
          name: e.name.replace(/\.md$/i, ''),
          dir: rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '',
          mtime: st.mtime.toISOString(),
          size: st.size,
        });
        if (out.length >= MAX_NOTES) return;
      }
    }
  };
  walk(root);
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

export function safeNotePath(root: string, rel: string, access = createAccess(root)): string | null {
  if (!rel || rel.length > 500 || rel.includes('\0')) return null;
  if (path.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel)) return null;
  const parts = rel.split(/[\\/]+/);
  if (parts.some((p) => p === '..' || p.startsWith('.'))) return null;
  if (!rel.toLowerCase().endsWith('.md')) return null;
  const full = path.resolve(root, ...parts);
  const back = path.relative(path.resolve(root), full);
  if (!back || back.startsWith('..') || path.isAbsolute(back)) return null;
  return access.allowed(full, 'read', root) ? full : null;
}

export function readNote(root: string, rel: string, access = createAccess(root)): { path: string; content: string; mtime: string } | null {
  const full = safeNotePath(root, rel, access);
  if (!full) return null;
  let st: fs.Stats;
  try { st = fs.statSync(full); } catch { return null; }
  if (!st.isFile() || st.size > MAX_BYTES) return null;
  return { path: rel.split(/[\\/]+/).join('/'), content: fs.readFileSync(full, 'utf8'), mtime: st.mtime.toISOString() };
}
