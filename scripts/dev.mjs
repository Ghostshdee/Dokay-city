import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { api, web as webPort, available } from './ports.mjs';
import { supervise } from './supervise.mjs';

if (Number(process.versions.node.split('.')[0]) < 24) {
  console.error('Node.js 24 буюу түүнээс шинэ хувилбар суулгана уу.');
  process.exit(1);
}
for (const port of [api,webPort]) {
  if (!(await available(port))) {
    console.error('Порт ' + port + ' эзлэгдсэн эсвэл буруу байна. Хот аль хэдийн ажиллаж байж магадгүй. DOKAY_PORT болон DOKAY_WEB_PORT утгыг шалгана уу.');
    process.exit(1);
  }
}
try {
  const { tsImport } = await import('tsx/esm/api');
  const { loadConfig } = await tsImport('../apps/server/src/core/config.ts',import.meta.url);
  const { prepareWorkspace } = await tsImport('../apps/server/src/core/paths.ts',import.meta.url);
  prepareWorkspace(loadConfig().city);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
const log = console.log;
const serverDir = fileURLToPath(new URL('../apps/server/',import.meta.url));
const webDir = fileURLToPath(new URL('../apps/web/',import.meta.url));
const viteRoot = path.dirname(createRequire(path.join(webDir,'package.json')).resolve('vite/package.json'));
const server = supervise('Сервер', ['--import','tsx','src/index.ts'], {
  cwd: serverDir,
  health: 'http://127.0.0.1:' + api + '/api/health', log,
});
const web = supervise('Вэб', [path.join(viteRoot,'bin','vite.js')], {
  cwd: webDir,
  health: 'http://127.0.0.1:' + webPort + '/', log,
});
const url = 'http://127.0.0.1:' + webPort;
let stopping = false;
const warning = setTimeout(() => log('Хот бэлэн болоогүй байна. npm run doctor ажиллуулна уу.'),60000);
async function ready() {
  try {
    for (const suffix of ['/','/api/health']) {
      const response = await fetch(url + suffix,{signal:AbortSignal.timeout(2000)});
      await response.body?.cancel();
      if (!response.ok) throw Error();
    }
  } catch {
    if (!stopping) setTimeout(ready,400);
    return;
  }
  clearTimeout(warning);
  if (stopping) return;
  log('Хот бэлэн → ' + url + '  (зогсоох: Ctrl+C)');
  if (process.argv.includes('--open')) {
    const win = process.platform === 'win32';
    try {
      const child = spawn(win ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open',
        win ? ['/c','start','',url] : [url],{ windowsHide:true,stdio:'ignore',detached:true });
      child.on('error',() => {});
      child.unref();
    } catch {}
  }
}
void ready();
const stop = () => {
  stopping = true;
  clearTimeout(warning);
  server.stop();
  web.stop();
  setTimeout(() => process.exit(0), 500);
};
process.once('SIGINT',stop);
process.once('SIGTERM',stop);
if (process.connected) process.once('disconnect',stop);
