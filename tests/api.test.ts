import './setup.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { afterEach, expect, it, vi } from 'vitest';
import { buildApp } from '../apps/server/src/app.js';
import { configDir, dataDir } from '../apps/server/src/core/paths.js';
import { loadConfig } from '../apps/server/src/core/config.js';

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
const host = '127.0.0.1:4419';
const headers = { host, 'x-dokay-city': '1' };
let app: ReturnType<typeof buildApp>;
function start(local = {}) {
  process.env.DOKAY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(),'api-'));
  fs.writeFileSync(path.join(configDir(),'city.local.json'),JSON.stringify(local));
  app = buildApp();
  return path.join(dataDir(),'workspace');
}
afterEach(async () => { await app?.close(); vi.restoreAllMocks(); });
function tables() {
  const db = new DatabaseSync(path.join(dataDir(),'city.db'),{ readOnly:true });
  try {
    return Object.fromEntries(['tasks','task_events','settings'].map(name =>
      [name,Number(db.prepare('SELECT COUNT(*) AS n FROM ' + name).get()!.n)]));
  } finally { db.close(); }
}
const get = (url: string) => app.inject({ url: '/api/' + url, headers: { host } });
const post = (url: string, payload?: object) => app.inject({ url: '/api/' + url, method: 'POST', headers, payload });
const create = async (title = 'Шинэ ажил', agentId = 'full-stack-engineer'): Promise<number> =>
  (await post('tasks',{ title,agentId })).json().task.id;
const task = async (id: number) => (await get('tasks/' + id)).json();

it('хост, порт, эх үүсвэр, толгой, агуулгын төрөл, унших хүсэлтийг шалгана',async () => {
  start();
  const url = '/api/tasks';
  for (const invalid of ['example.invalid:4419','localhost','localhost:1234','127.0.0.1.example.invalid:4419']) {
    expect((await app.inject({ url,headers:{host:invalid} })).statusCode).toBe(403);
  }
  for (const valid of ['[::1]:4419','localhost:3100',host]) {
    expect((await app.inject({ url,headers:{host:valid} })).statusCode).toBe(200);
  }
  for (const h of [{host},{ ...headers, origin:'https://example.invalid' },{ ...headers, 'content-type':'text/plain' }]) {
    expect((await app.inject({ url, method:'POST', headers:h, payload:'{}' })).statusCode).toBe(403);
  }
  const res = await app.inject({ method:'POST', url, headers:{...headers,origin:'http://localhost:3100'},payload:{ title:'Судалгаа' } });
  expect(res.statusCode).toBe(200);
  expect(res.headers['access-control-allow-origin']).toBeUndefined();
  const id = res.json().task.id;
  for (const stage of ['run','apply','audit','aravt-run','retry','archive','cancel','reject','report','relay']) {
    expect((await get('tasks/' + id + '/' + stage)).statusCode).toBe(404);
  }
  expect((await task(id)).task.status).toBe('READY');
  expect((await post('tasks',{title:'а'.repeat(8001)})).statusCode).toBe(400);
});

it('цоо шинэ хот даалгавар, түүхгүй эхэлж, өөрчилсөн файлыг дарж бичихгүй',async () => {
  const dir = start({owner:{portrait:os.tmpdir(),other:os.tmpdir()},policy:{extra:os.tmpdir()}});
  expect(fs.existsSync(path.join(dataDir(),'city.db'))).toBe(true);
  expect((await get('tasks')).json()).toEqual([]);
  expect(tables()).toEqual({ tasks:0,task_events:0,settings:0 });
  const health = (await get('health?view=1')).json();
  expect(health).toMatchObject({ demo:{engine:true,workspace:true}, policy:{autoApply:false},engine:{mode:'demo'},
    spend:{today:0,total:0,tasks:0},
    codexLimits:{enabled:false},younger:{enabled:false},usageProbe:{enabled:false} });
  for (const route of ['commander/chat','commander/activity','power']) expect((await get(route)).json()).toEqual({enabled:false});
  const city = (await get('config')).json().city;
  expect(city.laws.length).toBeGreaterThan(0);
  expect(city.tovchoo).toBe(true);
  expect(city.owner.portrait).toBeNull();
  expect(city.owner).not.toHaveProperty('other');
  expect(city.policy).not.toHaveProperty('extra');
  for (const key of ['commands','workspace','engines','forbidden','skills']) expect(city).not.toHaveProperty(key);
  const finance = (await get('finance')).json();
  expect(finance.ledger).toMatchObject({found:true,rows:0,bad:0});
  expect(finance.month).toMatchObject({income:0,expense:0,net:0});
  const id = await create();
  fs.writeFileSync(path.join(dir,'README.md'),'хэвээр');
  await app.close();
  app = buildApp();
  expect(fs.readFileSync(path.join(dir,'README.md'),'utf8')).toBe('хэвээр');
  expect((await get('tasks')).json().map((t: {id:number}) => t.id)).toEqual([id]);
});

it('унших хүсэлт бүр 200 буцааж, хамгаалалтын толгойтой, бааз өөрчлөхгүй',async () => {
  start();
  const id = await create();
  const before = tables();
  for (const route of ['health','config','settings','live','skills','finance','units','notes','notes/list','git','departments/engineering',
    'commander/chat','commander/activity','power','tasks','tasks?state=1','tasks?archived=1','tasks/' + id,
    'tovchoo','tovchoo/search?q=өртөө','tovchoo/read?path=toli.md']) {
    const res = await get(encodeURI(route));
    expect(res.statusCode,route).toBe(200);
    expect(res.headers,route).toMatchObject({ 'x-frame-options':'DENY','x-content-type-options':'nosniff',
      'referrer-policy':'same-origin','content-security-policy':"frame-ancestors 'none'" });
  }
  expect(tables()).toEqual(before);
});

it('тохиргооны хуудас: юу хаана байгааг хэлнэ, тушаалын мөрийг гадагш өгөхгүй',async () => {
  const dir = start();
  const settings = (await get('settings')).json();
  expect(settings).toEqual({
    workspace:{path:fs.realpathSync.native(dir),starter:true},
    folders:['projects','notes','finance','outputs'].map(path => ({label:expect.any(String),path,exists:true})),
    forbidden:['private'],
    commands:[{id:'test',note:expect.any(String),enabled:false}],
  });
});

it('хөдөлгүүрийг дэлгэцнээс сольж, дахин асахад хадгалж, олдоогүйг нь татгалзана',async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'switch-'));
  const claude = path.resolve('tests/fixtures/fake-claude.mjs');
  start({ workspace:root,engines:{claude:{command:claude},codex:{command:path.join(root,'missing')}} });
  const mode = async () => (await get('health')).json().engine;
  expect(await mode()).toEqual({mode:'demo',configured:'demo',claude:{found:true},codex:{found:false}});
  for (const payload of [{},{mode:'өөр'},{mode:1}]) expect((await post('engine',payload)).statusCode).toBe(400);
  const missing = await post('engine',{mode:'codex'});
  expect(missing.statusCode).toBe(409);
  expect(missing.json().error).toContain('Codex олдсонгүй');
  expect((await mode()).mode).toBe('demo');
  expect((await post('engine',{mode:'claude'})).json().mode).toBe('claude');
  const id = await create('Нэг зүйл шалга','information-curator');
  await post('tasks/' + id + '/run');
  expect((await task(id)).task).toMatchObject({status:'DONE',engine:'claude',output:'бэлэн'});
  await app.close();
  app = buildApp();
  expect(await mode()).toMatchObject({mode:'claude',configured:'demo'});
  expect((await post('engine',{mode:'demo'})).json().mode).toBe('demo');
});

it('жишээ төлөвлөгөө → нягтлал → хүний зөвшөөрөл → нэг файл',async () => {
  const dir = start();
  const id = await create();
  const url = 'tasks/' + id;
  const run = await post(url + '/run');
  expect(run.headers['content-type']).toContain('text/event-stream');
  expect(run.body).toContain('APPROVE');
  expect(run.body).not.toContain('private/');
  const detail = await task(id);
  expect(detail.task).toMatchObject({status:'APPROVAL',engine:'demo',cost_usd:0});
  expect(detail.task.output.startsWith('ЖИШЭЭ ГОРИМ')).toBe(true);
  const file = detail.plan.changes[0].path;
  expect(file).toMatch(/^outputs\/full-stack-engineer\/jishee-.+\.md$/);
  expect((await post(url + '/audit')).body).toContain('APPROVE');
  expect(fs.existsSync(path.join(dir,file))).toBe(false);
  await post(url + '/archive');
  expect((await post(url + '/apply')).statusCode).toBe(409);
  await post(url + '/archive',{archived:false});
  await post(url + '/apply');
  const done = await task(id);
  expect(done.task.status).toBe('DONE');
  expect(done.applied).toMatchObject({ changed:[file],unexpected:[] });
  expect(fs.readFileSync(path.join(dir,file),'utf8')).toContain('Жишээ горимд үүсгэсэн файл');
  expect(fs.statSync(path.join(dir,file)).size).toBeLessThan(4096);
  expect((await post(url + '/apply')).statusCode).toBe(409);
  expect((await post(url + '/report')).statusCode).toBe(200);
  const next = (await post(url + '/relay',{title:'Тайланг хяна',agentId:'content-strategist'})).json().task;
  expect(next).toMatchObject({relay_from:id,agent_id:'content-strategist'});
  expect(next.routing_reason).toContain('өртөө #' + id + ' Дархан → Туульч');
});

it('автомат зөвшөөрөл, алдаа, дахин оролдлого', async () => {
  start({policy:{autoApply:true}});
  for (const [title,status,verdict] of [['Нэмэх','DONE','APPROVE'],['алдаа гарга','FAILED','алдаа']]) {
    const id = await create(title);
    const run = await post('tasks/' + id + '/run');
    expect(run.body).toContain(verdict!);
    expect((await task(id)).task.status).toBe(status);
    if (status === 'FAILED') expect((await post('tasks/' + id + '/retry')).json().task.attempt).toBe(2);
  }
});

it('манаач татгалзвал автомат горимд ч өөрөө бичихгүй, хүний үгийг хүлээнэ',async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'verdict-'));
  const workspace = path.join(root,'work');
  fs.mkdirSync(path.join(workspace,'projects','sample-site'),{recursive:true});
  const plan = {summary:'Туршилт',changes:[{action:'create',path:'projects/sample-site/check.md',why:'шалгах'}]};
  const command = path.join(root,'driver.mjs');
  fs.writeFileSync(command,[
    "import fs from 'node:fs';",
    "let input = ''; for await (const part of process.stdin) input += part;",
    "const audit = process.argv.join(' ').includes('«Манаач»');",
    "if (input.startsWith('Дараах төлөвлөгөөг') && !audit) fs.writeFileSync('sample-site/check.md','бичсэн');",
    "const result = audit ? 'ШИЙДВЭР: REJECT — эрсдэлтэй' : " + JSON.stringify('```json\n' + JSON.stringify(plan) + '\n```') + ";",
    "console.log(JSON.stringify({type:'result',subtype:'success',result}));",
  ].join('\n'));
  start({workspace,engine:'claude',engines:{claude:{command}},policy:{autoApply:true}});
  const id = await create();
  expect((await post('tasks/' + id + '/run')).body).toContain('"verdict":"REJECT"');
  expect((await task(id)).task.status).toBe('APPROVAL');
  expect(fs.existsSync(path.join(workspace,'projects','sample-site','check.md'))).toBe(false);
});

it('Шихихутаг асуултад сангаас зүйлийн дугаартай хариулж, зөвшөөрөл шаардахгүй',async () => {
  start();
  const ask = async (title: string) => {
    const id = await create(title,'history-scribe');
    await post('tasks/' + id + '/run');
    return (await task(id));
  };
  const found = await ask('Өртөөг хэн, яагаад байгуулсан бэ?');
  expect(found.task.status).toBe('DONE');
  expect(found.plan).toBeNull();
  expect(found.task.output).toMatch(/^ЖИШЭЭ ГОРИМ/);
  expect(found.task.output).toContain('§279');
  const none = await ask('криптовалют ханш');
  expect(none.task.status).toBe('DONE');
  expect(none.task.output).toContain('Санд энэ тухай алга');
});

it('бичих эрхгүй үед төлөвлөгөө хэрэгжихгүй, тайлан ч үүсэхгүй',async () => {
  start({policy:{write:false,autoApply:true},auditor:null});
  const id = await create();
  await post('tasks/' + id + '/run');
  expect(await task(id)).toMatchObject({canWrite:false,plan:null,task:{status:'DONE'}});
  expect((await post('tasks/' + id + '/report')).statusCode).toBe(403);
});

it('нэг дараалалд баг, ганц ажил зэрэг хүлээж, давхар эхлүүлэхгүй, цуцлагдана',async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'slow-'));
  start({ workspace:root,engine:'claude',policy:{maxParallel:1},
    engines:{claude:{command:path.resolve('tests/fixtures/slow-claude.mjs')}} });
  const parent = (await post('aravts/engineering-1/task',{title:'Аравтын ажил'})).json();
  const url = 'tasks/' + parent.task.id;
  const group = post(url + '/aravt-run').then(r => r);
  await vi.waitFor(async () => expect((await get('live')).json().live.length).toBe(2));
  const id = await create();
  const single = post('tasks/' + id + '/run').then(r => r);
  await vi.waitFor(async () => expect((await get('tasks?state=1')).json().running.length).toBe(parent.members.length + 2));
  const running = (await get('tasks?state=1')).json().running as number[];
  const live = (await get('live')).json().live as {title:string}[];
  expect(live.map(l => l.title)).toEqual(['Аравтын ажил','Аравтын ажил']);
  const detail = await task(parent.task.id);
  expect(detail.members.map((m: {id:number}) => m.id).sort()).toEqual(running.filter(n => n !== id && n !== parent.task.id).sort());
  expect((await post(url + '/aravt-run')).statusCode).toBe(409);
  expect((await post('tasks/' + id + '/cancel')).statusCode).toBe(200);
  await single;
  expect((await task(id)).task.status).toBe('CANCELLED');
  expect((await post(url + '/cancel')).statusCode).toBe(200);
  await group;
  for (const n of running) {
    const {task:{status},events} = await task(n);
    expect(status).toBe('CANCELLED');
    const after = events.map((e: {kind:string}) => e.kind);
    if (after.includes('cancelled')) expect(after.at(-1)).toBe('cancelled');
  }
  expect((await get('tasks?state=1')).json().running).toEqual([]);
});

it('автомат сонголт, олдоогүй программ, хэлтсийн бодит шошго',async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'mode-'));
  const engines = { codex:{command:path.join(root,'missing'),model:'test-model'} };
  start({ workspace:root,engine:'auto',engines });
  const board = async () => (await get('departments/engineering')).json().agents[0];
  expect(await board()).toMatchObject({engine:'demo',model:'Жишээ'});
  await app.close();
  start({ workspace:root,engine:'codex',engines });
  expect(await board()).toMatchObject({engine:'codex',model:'test-model'});
  const id = await create();
  await post('tasks/' + id + '/run');
  expect((await task(id)).task).toMatchObject({status:'FAILED',error:expect.stringContaining('олдсонгүй')});
  expect(loadConfig().city.engine).toBe('codex');
});

it.each([false,true])('Claude: төлөвлөхдөө байран дээр нь уншиж, бичихдээ түр хуулбарт ажиллана; илүү файл %s',async extra => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'driver-'));
  const workspace = path.join(root,'work');
  const project = path.join(workspace,'projects','sample-site');
  fs.mkdirSync(project,{ recursive:true });
  fs.writeFileSync(path.join(project,'closed.md'),'хаалттай');
  fs.writeFileSync(path.join(project,'open.md'),'нээлттэй');
  const command = path.join(root,'driver.mjs');
  const plan = {summary:'Туршилт',changes:[{action:'create',path:'projects/sample-site/check.md'}]};
  fs.writeFileSync(command,[
    "import fs from 'node:fs';",
    "let input = ''; for await (const part of process.stdin) input += part;",
    "const apply = input.startsWith('Дараах төлөвлөгөөг');",
    "if (apply ? fs.existsSync('sample-site/closed.md') || !fs.existsSync('sample-site/open.md') : process.cwd() !== " + JSON.stringify(fs.realpathSync.native(workspace)) + ") process.exit(2);",
    "if (apply) fs.writeFileSync('sample-site/check.md','батлагдсан');",
    extra ? "if (apply) fs.writeFileSync('sample-site/extra.md','илүү');" : '',
    "const result = apply ? 'бэлэн' : " + JSON.stringify('```json\n' + JSON.stringify(plan) + '\n```') + ";",
    "console.log(JSON.stringify({type:'result',subtype:'success',result}));",
  ].join('\n'));
  start({workspace,engine:'claude',engines:{claude:{command}},auditor:null,forbidden:['projects/sample-site/closed.md']});
  const id = await create();
  await post('tasks/' + id + '/run');
  expect((await task(id)).task.status).toBe('APPROVAL');
  await post('tasks/' + id + '/apply');
  const detail = await task(id);
  expect(detail.task.status,detail.task.error).toBe(extra ? 'FAILED' : 'DONE');
  expect(fs.existsSync(path.join(project,'extra.md'))).toBe(false);
  if (extra) {
    expect(detail.task.error).toContain('projects/sample-site/extra.md');
    expect(fs.existsSync(path.join(project,'check.md'))).toBe(false);
  } else expect(fs.readFileSync(path.join(project,'check.md'),'utf8')).toBe('батлагдсан');
});

it('жишээ горимд ангилагч, хязгаар шалгагч, гаднын агент асахгүй',async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'sentinel-'));
  const marker = path.join(dir,'invoked');
  const command = path.join(dir,'sentinel.mjs');
  fs.writeFileSync(command,"import fs from 'node:fs';fs.writeFileSync(" + JSON.stringify(marker) + ",'1');");
  start({engines:{claude:{command},codex:{command}},integrations:{usageProbe:true}});
  expect((await get('health')).json()).toMatchObject({engine:{mode:'demo',claude:{found:true},codex:{found:true}},
    usageProbe:{enabled:false}});
  const id = (await post('tasks',{title:'zzz'})).json().task.id;
  await post('tasks/' + id + '/run');
  expect((await task(id)).task.engine).toBe('demo');
  expect(fs.existsSync(marker)).toBe(false);
});
