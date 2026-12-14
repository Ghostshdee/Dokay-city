import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { City } from './config.js';
import { isHidden } from './permissions.js';

export const APP_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
export const configDir = () => path.resolve(APP_ROOT, process.env.DOKAY_CONFIG_DIR || 'config');
export const dataDir = () => path.resolve(APP_ROOT, process.env.DOKAY_DATA_DIR || 'data');
export function workspace(city: City) {
  const root = city.workspace === 'starter' ? path.join(dataDir(), 'workspace') : path.resolve(APP_ROOT, city.workspace);
  if (isHidden(root, APP_ROOT)) throw new Error('Ажлын хавтас .claude, .git зэрэг нууц хавтас дотор байж болохгүй: ' + root);
  return root;
}
export const slash = (file: string) => file.replaceAll('\\', '/');

export function prepareWorkspace(city: City) {
  const root = workspace(city);
  if (city.workspace === 'starter' && !fs.existsSync(root)) {
    const sample = path.join(APP_ROOT, 'starter');
    if (!fs.existsSync(sample)) throw new Error('starter хавтас алга. Жишээ файлуудыг сэргээнэ үү.');
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.cpSync(sample, root, { recursive: true, force: false, errorOnExist: true,
      filter: file => !fs.lstatSync(file).isSymbolicLink() && !/^([.]git|[.]claude|[.]codex|[.]env.*|node_modules)$/i.test(path.basename(file)) });
  }
  if (!fs.statSync(root, { throwIfNoEntry: false })?.isDirectory() ||
    (city.workspace === 'starter' && fs.lstatSync(root).isSymbolicLink())) {
    throw new Error('city.json / city.local.json → workspace талбарт байгаа хавтас эсвэл starter гэж заана уу.');
  }
  return root;
}
