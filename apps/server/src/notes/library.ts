import path from 'node:path';
import { APP_ROOT } from '../core/paths.js';
import { createAccess, type Access } from '../core/permissions.js';
import { listNotes, readNote } from './browse.js';
import { sections } from './tovchoo.js';

export function library(folder: string | null, workspace: Access, safe: (file: string) => boolean) {
  if (!folder) return null;
  const root = path.resolve(APP_ROOT,folder);
  const access = createAccess(root,[],workspace.blocked,false);
  function read(file: string) {
    if (!safe(root) || /(^|[\\/])skill\.md$/i.test(file)) return null;
    return readNote(root,file,access);
  }
  function entries() {
    if (!safe(root)) return [];
    return listNotes(root,access).flatMap(({ path }) => {
      const note = read(path);
      return note ? [note] : [];
    });
  }
  return {
    read,
    files: () => entries().map(({path,content}) => ({
      path, title: /^#\s+(.+)$/m.exec(content)?.[1]?.trim() ?? path,
    })),
    chunks: () => entries().flatMap(note => sections(note.content,note.path)),
  };
}
