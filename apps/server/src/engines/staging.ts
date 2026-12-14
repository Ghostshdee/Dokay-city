import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createAccess, isInside, real, type Access } from '../core/permissions.js';
import { dirtyFiles, newlyChanged, unexpected } from '../flow/changes.js';
import { slash } from '../core/paths.js';
import type { Agent } from '../core/config.js';

// Гаднын хэрэгслийн ажлын хавтсанд хаалттай файл, холбоосыг оруулахгүй.
export function stageFiles(access: Access, agent: Agent, writeDir?: string) {
  const root = writeDir ?? access.root;
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'city-job-'));
  const local = createAccess(cwd);
  const originalRoot = real(cwd);
  const dispose = () => fs.rmSync(cwd, { recursive: true, force: true });
  const original = (name: string) => slash(path.relative(access.root,path.resolve(root,name)));
  try {
    const files = agent.permissions.read ? dirtyFiles(root, access) : new Map<string,string>();
    for (const name of files.keys()) {
      const file = access.resolve(name);
      const dest = local.resolve(path.relative(root, file));
      if (!isInside(cwd, dest) || !access.allowed(file,'read',root)) throw new Error('Унших зам өөрчлөгдсөн байна');
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(file, dest, fs.constants.COPYFILE_EXCL);
    }
    function publish(planned: string[]) {
      if (!writeDir) return;
      if (real(cwd) !== originalRoot) throw new Error('Түр хавтас өөрчлөгдсөн байна');
      const after = dirtyFiles(cwd,local);
      const before = new Map([...files].map(([file,hash]) => [slash(path.relative(root, access.resolve(file))),hash]));
      const changed = newlyChanged(before,after);
      const extra = unexpected(planned, changed.map(original));
      if (extra.length) throw new Error('Төлөвлөгөөнд ороогүй файл байна — ' + extra.join(', '));
      const current = dirtyFiles(root,access);
      for (const name of changed) {
        const target = original(name);
        if (!after.has(name) || !access.writable(agent,target) || current.get(target) !== files.get(target)) {
          throw new Error('Устгах, хаалттай эсвэл давхар зассан файл байна — ' + target);
        }
      }
      for (const name of changed) {
        const dest = access.resolve(original(name));
        if (!access.writable(agent,dest) || !local.allowed(name)) throw new Error('Зам өөрчлөгдсөн байна');
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(local.resolve(name), dest, files.has(original(name)) ? 0 : fs.constants.COPYFILE_EXCL);
      }
    }
    return { cwd, dispose, publish };
  } catch (err) { dispose(); throw err; }
}
