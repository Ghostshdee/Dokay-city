import { tsImport } from 'tsx/esm/api';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

async function main() {
  const [name, ...extra] = process.argv.slice(2);
  if (!name || extra.length || !process.env.DOKAY_AGENT) throw new Error('Нэг командын нэр, дуудсан агент шаардлагатай');
  const { loadConfig } = await tsImport('../apps/server/src/core/config.ts', import.meta.url);
  const { accessFor } = await tsImport('../apps/server/src/core/access.ts', import.meta.url);
  const { killTree, detached } = await tsImport('../apps/server/src/engines/kill-tree.ts', import.meta.url);
  const { city, agents } = loadConfig();
  const agent = agents.find(a => a.id === process.env.DOKAY_AGENT && a.status === 'active');
  const cmd = Object.hasOwn(city.commands,name) && city.commands[name];
  if (!city.policy.write || !agent?.permissions.runCommands?.includes(name) || cmd?.enabled !== true) {
    throw new Error('Энэ командыг ажиллуулах эрх хаалттай байна');
  }
  const access = accessFor(city);
  const dir = access.resolve(cmd.cwd);
  if (!access.allowed(dir,'write') || !fs.statSync(dir,{ throwIfNoEntry: false })?.isDirectory()) {
    throw new Error('Командын cwd талбарт ажлын орчны зөвшөөрсөн хавтас заана уу');
  }
  const [program, ...args] = cmd.run;
  const child = spawn(program === 'node' ? process.execPath : program,args,{
    cwd: fs.realpathSync.native(dir), shell: false, windowsHide: true, detached, stdio: 'inherit',
  });
  const timer = setTimeout(() => killTree(child),120000);
  process.once('SIGTERM', () => killTree(child));
  child.on('error', err => console.error(err.message));
  child.on('close', code => { clearTimeout(timer); process.exitCode = code ?? 1; });
}
main().catch(err => { console.error(err.message); process.exitCode = 1; });
