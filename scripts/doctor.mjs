import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { available, api, web } from './ports.mjs';

let errors = 0;
function check(ok, label, fix, required = true) {
  console.log((ok ? '✓ ' : required ? '✗ ' : '– ') + label + (ok ? '' : ' — ' + fix));
  if (!ok && required) errors++;
}
const modern = Number(process.versions.node.split('.')[0]) >= 24;
check(modern, 'Node.js ' + process.versions.node, '24 буюу түүнээс шинэ хувилбар суулгана уу');
const require = createRequire(import.meta.url);
const installed = ['tsx','fastify','vite','react','typescript','vitest'].every(pkg => {
  try { require.resolve(pkg); return true; } catch { return false; }
});
check(installed,'Хамааралтай сангууд','npm install ажиллуулна уу');
if (installed && modern) {
  try {
    const { tsImport } = await import('tsx/esm/api');
    const load = file => tsImport('../apps/server/src/' + file + '.ts',import.meta.url);
    const { loadConfig } = await load('core/config');
    const { workspace, APP_ROOT } = await load('core/paths');
    const { engines } = await load('engines/cli');
    const { city } = loadConfig();
    check(true,'Тохиргоо');
    const root = workspace(city);
    const dir = city.workspace === 'starter' && !fs.existsSync(root) ? path.join(APP_ROOT,'starter') : root;
    check(fs.statSync(dir,{ throwIfNoEntry: false })?.isDirectory(),'Ажлын хавтас','city.json дахь workspace замыг шалгана уу');
    const drivers = engines(city);
    for (const key of ['claude','codex']) {
      check(drivers[key], key, city.engine === key ? 'Суулгах эсвэл engines.' + key + '.command замыг засна уу.' : 'суулгаагүй, жишээ горимд хэрэггүй',city.engine === key);
    }
  } catch (err) { check(false,'Тохиргоо',err.message); }
}
for (const p of [api,web]) check(await available(p),'Порт ' + p,'Хот аль хэдийн ажиллаж байж магадгүй. DOKAY_PORT болон DOKAY_WEB_PORT утгыг солино уу');

console.log(errors ? errors + ' зүйл засах шаардлагатай' : 'Бүгд бэлэн. npm start');
if (errors) process.exitCode = 1;
