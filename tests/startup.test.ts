import './setup.js';
import { fork, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';
import { expect, it, vi } from 'vitest';
import { dataDir } from '../apps/server/src/core/paths.js';

async function freePort() {
  const sock = net.createServer();
  sock.listen({host:'127.0.0.1', port:0});
  await once(sock,'listening');
  const addr = sock.address() as net.AddressInfo;
  await new Promise<void>(resolve => sock.close(() => resolve()));
  return String(addr.port);
}

it('эхлүүлэх скриптээр хоёр процесс асаж, вэбээр дамжуулан хүсэлт авч, давхар асахгүй', async () => {
  const api = await freePort(), web = await freePort();
  const env = { ...process.env, DOKAY_PORT: api, DOKAY_WEB_PORT: web };
  const doctor = spawnSync(process.execPath,['scripts/doctor.mjs'],{env,encoding:'utf8',timeout:15000});
  expect(doctor.status, doctor.stdout + doctor.stderr).toBe(0);
  expect(doctor.stdout).toContain('✓ Тохиргоо');
  const child = fork('scripts/dev.mjs',[],{env,silent:true,execArgv:[]});
  const closed = once(child,'exit');
  let log = '';
  child.stdout?.on('data',d => { log += d; });
  child.stderr?.on('data',d => { log += d; });
  try {
    const url = 'http://127.0.0.1:' + web;
    await vi.waitFor(async () => {
      const health = await fetch(url + '/api/health');
      expect(health.status).toBe(200);
      expect(await health.json()).toMatchObject({engine:{mode:'demo'}});
    },{ timeout:15000,interval:250 });
    expect((await fetch(url)).status).toBe(200);
    expect((await fetch(url + '/src/App.tsx')).status).toBe(200);
    const res = await fetch(url + '/api/tasks',{method:'POST',headers:{
      origin:url,'content-type':'application/json','X-Dokay-City':'1',
    },body:JSON.stringify({title:'тэмдэглэл'})});
    expect(res.status).toBe(200);
    const second = spawnSync(process.execPath,['scripts/dev.mjs'],{env,encoding:'utf8',timeout:5000});
    expect(second.status).toBe(1);
    expect(second.stderr).toContain('эзлэгдсэн');
    const cwd = path.join(dataDir(),'workspace','projects','sample-site');
    expect(fs.existsSync(path.join(cwd,'.git'))).toBe(false);
    const sample = spawnSync(process.execPath,['--test'],{cwd,env,encoding:'utf8',timeout:10000});
    expect(sample.status,sample.stdout + sample.stderr).toBe(0);
    expect(log.match(/Хот бэлэн →/g)).toHaveLength(1);
    expect(doctor.stdout).toContain('Бүгд бэлэн. npm start');
  } catch (err) {
    throw new Error(String(err) + '\n' + log);
  } finally {
    if (child.connected) child.disconnect();
    const code = await Promise.race([closed, new Promise(resolve => setTimeout(() => resolve(null),5000).unref())]);
    expect(code, log).toEqual([0,null]);
    for (const port of [api, web]) {
      await vi.waitFor(async () => {
        const sock = net.createServer();
        sock.listen({host:'127.0.0.1',port:Number(port)});
        await once(sock,'listening');
        sock.close();
      },{timeout:3000});
    }
  }
},35000);
