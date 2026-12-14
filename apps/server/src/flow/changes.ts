import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createAccess } from '../core/permissions.js';
import { slash } from '../core/paths.js';

export function fingerprint(file: string) {
  const fd = fs.openSync(file, 'r');
  const bytes = Buffer.allocUnsafe(65536);
  const hash = createHash('sha256');
  try {
    let n;
    while ((n = fs.readSync(fd, bytes)) > 0) hash.update(bytes.subarray(0, n));
    return fs.fstatSync(fd).size + ':' + hash.digest('hex');
  } finally { fs.closeSync(fd); }
}

type Snapshot = Map<string, string>;
export function dirtyFiles(dir: string, access = createAccess(dir)): Snapshot {
  const files: Snapshot = new Map();
  const paths: string[] = [];
  let bytes = 0, count = 0;
  function walk(folder: string) {
    if (!access.allowed(folder)) return;
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name);
      if (entry.isSymbolicLink() || !access.allowed(file)) continue;
      if (entry.isDirectory()) walk(file);
      if (!entry.isFile()) continue;
      count++;
      bytes += fs.statSync(file).size;
      if (count <= 5000) paths.push(file);
    }
  }
  if (access.allowed(dir) && fs.existsSync(dir)) walk(dir);
  if (count > 5000 || bytes > 200 * 1024 * 1024) {
    throw new Error(dir + ' хавтаст ' + count + ' файл (' + Math.ceil(bytes / 1048576) +
      ' МБ) байна. Хязгаар 5000 файл, 200 МБ. Ажлын эсвэл бичих хавтсаа нарийсгана уу.');
  }
  for (const file of paths) files.set(slash(path.relative(access.root,file)),fingerprint(file));
  return files;
}

export function newlyChanged(before: Snapshot, after: Snapshot) {
  return [...new Set([...before.keys(), ...after.keys()])].filter(f => before.get(f) !== after.get(f));
}

export function unexpected(planned: string[], changed: string[]) {
  const norm = (p: string) => path.posix.normalize(slash(p));
  const want = new Set(planned.map(norm));
  return changed.filter(c => !want.has(norm(c)));
}

export function parsePorcelainZ(out: string): string[] {
  const parts = out.split('\0');
  const files: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i]!;
    if (entry.length < 4) continue;
    files.push(entry.slice(3).replace(/\\/g, '/'));
    if (entry[0] === 'R' || entry[0] === 'C') i++;
  }
  return files;
}


export function diffOf(dir: string, files: string[], max = 40000, access = createAccess(dir)) {
  let out = '';
  for (const name of files) {
    const file = access.resolve(name);
    if (!access.allowed(file, 'read', dir)) continue;
    const rel = slash(path.relative(dir, file));
    let diff = '';
    try {
      diff = execFileSync('git', ['--literal-pathspecs','diff','--no-ext-diff','--no-textconv','HEAD','--',rel],
        { cwd: dir, encoding: 'utf8', windowsHide: true, stdio: 'pipe', timeout: 3000 });
    } catch { /* Шинэ файлд өмнөх хувилбар байхгүй. */ }
    if (!diff && fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
      const fd = fs.openSync(file, 'r');
      const bytes = Buffer.alloc(max);
      try {
        const body = bytes.toString('utf8', 0, fs.readSync(fd, bytes));
        diff = '\n--- шинэ файл: ' + name + '\n+' + body.replaceAll('\n', '\n+') + '\n';
      } finally { fs.closeSync(fd); }
    }
    out += diff;
    if (out.length >= max) break;
  }
  return out.slice(0, max);
}
