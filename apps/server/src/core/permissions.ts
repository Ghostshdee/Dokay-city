import fs from 'node:fs';
import path from 'node:path';
import type { Agent } from './config.js';

export function isInside(root: string, file: string) {
  const rel = path.relative(root, file);
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

// Шинэ файлын хамгийн ойрын байгаа эцгийг бодит замаар нь шалгана.
// Тасарсан холбоосыг байхгүй хавтас гэж үзэж болохгүй.
export function real(file: string): string {
  let p = path.resolve(file);
  const tail: string[] = [];
  while (!fs.lstatSync(p, { throwIfNoEntry: false })) {
    if (path.dirname(p) === p) throw new Error('Замын үндэс олдсонгүй');
    tail.unshift(path.basename(p));
    p = path.dirname(p);
  }
  return path.join(fs.realpathSync.native(p), ...tail);
}

export const hidden = ['.git', '.env*', '.obsidian', '.claude', '.codex', 'node_modules', '.deploy'];
const unsafe = (name: string) => name.toLowerCase().startsWith('.env') || hidden.includes(name.toLowerCase())
  || (process.platform === 'win32' && /[. ]$|:/.test(name) && name !== '.');

/** Замд нууц хавтас, файл орсон эсэх. `from` доторх замыг тэндээс нь эхлэн шалгана: төсөл өөрөө
    .claude/worktrees зэрэг хавтас дотор хуулагдсан ч ажиллана. */
export const isHidden = (file: string, from: string) =>
  (isInside(from, file) ? path.relative(from, file) : file.slice(path.parse(file).root.length)).split(path.sep).some(unsafe);

export type Access = ReturnType<typeof createAccess>;
export function createAccess(root: string, forbidden: string[] = [], protectedPaths: string[] = [], write = true) {
  root = path.resolve(root);
  const base = real(root);
  const resolve = (s: string) => path.resolve(root, s.replaceAll('\\', '/'));
  const blocked = [...new Set([...forbidden.map(resolve), ...protectedPaths].flatMap(p => {
    try { return [p, real(p)]; } catch { return [p]; }
  }))];
  function allowed(file: string, mode: 'read' | 'write' = 'read', scope = root) {
    if (!file || file.includes('\0') || (mode === 'write' && !write)) return false;
    try {
      const abs = resolve(file);
      if (isHidden(abs, root)) return false;
      if (!isInside(root, abs) || !isInside(scope, abs)) return false;
      if (blocked.some(b => isInside(b, abs))) return false;
      const dest = real(abs);
      if (isHidden(dest, base)) return false;
      if (!isInside(base, dest) || !isInside(real(scope), dest) || blocked.some(b => isInside(b, dest))) return false;
      // Шууд болон далд холбоосоор зөвшөөрсөн салбараас гарахыг хориглоно.
      if (path.relative(path.resolve(base, path.relative(root, abs)), dest) !== '') return false;
      const stat = fs.lstatSync(abs, { throwIfNoEntry: false });
      return !stat || stat.isDirectory() || (stat.isFile() && stat.nlink === 1);
    } catch { return false; }
  }

  const roots = (agent: Agent) => !agent.permissions.write ? [] :
    (agent.permissions.writePaths ?? []).map(resolve).filter(p => allowed(p, 'write'));
  const writable = (agent: Agent, file: string) => roots(agent).some(r => allowed(file, 'write', r));
  const denied = (agent: Agent, files: string[]) => files.filter(f => !writable(agent, f));
  return { root, resolve, allowed, roots, writable, denied, blocked, write };
}
