import { repository } from './fixtures/repository.js';
import './setup.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync, type ChildProcess } from 'node:child_process';
import { expect, it, vi } from 'vitest';
import { createAccess } from '../apps/server/src/core/permissions.js';
import { accessFor } from '../apps/server/src/core/access.js';
import { configDir } from '../apps/server/src/core/paths.js';
import { loadConfig } from '../apps/server/src/core/config.js';
import { safeNotePath, readNote, listNotes } from '../apps/server/src/notes/browse.js';
import { notesStatus } from '../apps/server/src/notes/status.js';
import { writeReport } from '../apps/server/src/notes/report.js';
import { dirtyFiles } from '../apps/server/src/flow/changes.js';
import { stageFiles } from '../apps/server/src/engines/staging.js';
import { gitBoard } from '../apps/server/src/integrations/git.js';
import { killTree } from '../apps/server/src/engines/kill-tree.js';
import { engines } from '../apps/server/src/engines/cli.js';
import { buildApp } from '../apps/server/src/app.js';

const base = loadConfig();
const write = (name: string, value: unknown) => fs.writeFileSync(path.join(configDir(),name + '.local.json'),JSON.stringify(value));
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(),'access-'));
const writer = base.agents.find(a => a.id === 'full-stack-engineer')!;

it('объектыг гүн нэгтгэж, жагсаалт болон бусад файлыг бүхэлд нь солино', () => {
  write('city',{ policy:{maxParallel:2}, forbidden:['restricted'],skills:{folders:[]} });
  write('routing',{ defaultDepartment:'engineering',rules:[] });
  const cfg = loadConfig();
  expect(cfg.city.policy).toEqual({...base.city.policy,maxParallel:2});
  expect(cfg.city.forbidden).toEqual(['restricted']);
  expect(cfg.city.skills).toEqual({folders:[],claudeHome:false});
  expect(cfg.routing).toEqual({defaultDepartment:'engineering',rules:[]});
  fs.unlinkSync(path.join(configDir(),'routing.local.json'));
});

it.each([
  ['city',{policy:{maxParallel:0}},'policy.maxParallel'],
  ['city',{engine:'other'},'engine'],
  ['city',{commands:{test:{cwd:'../escape'}}},'commands.test.cwd'],
  ['city',{notes:{current:'/root'}},'notes.current'],
  ['city',{auditor:'missing'},'auditor'],
  ['city',{integrations:{battery:1}},'integrations.battery'],
  ['agents',{agents:[{...writer,model:'other'}]},'agents[0] (full-stack-engineer).model'],
  ['departments',{departments:[{}]},'departments[0].id'],
  ['routing',{defaultDepartment:'none'},'defaultDepartment'],
  ['finance',{...base.finance,files:{...base.finance.files,ledger:'../oops'}},'files.ledger'],
] as const)('%s файлын алдаанд талбар, засах заавар өгнө', (file,value,key) => {
  const local = path.join(configDir(),file + '.local.json');
  write(file,value);
  try {
    expect(() => loadConfig()).toThrow(file + '.local.json');
    expect(() => loadConfig()).toThrow(key);
    expect(() => loadConfig()).toThrow(/үү|уу/);
  } finally { fs.unlinkSync(local); }
});

it('байхгүй ажлын хавтсыг заавартай мэдээлнэ', () => {
  write('city',{workspace:path.join(temp(),'missing')});
  expect(() => buildApp()).toThrow(/city.*workspace/);
});

it('унших бодлого хөтөч, тоолуур, хэш, хөдөлгүүр, тайланд ижил үйлчилнэ', () => {
  const workspace = temp(), dir = path.join(workspace,'notes');
  fs.mkdirSync(path.join(dir,'restricted'), {recursive:true});
  fs.writeFileSync(path.join(dir,'restricted','hidden.md'),'нууц');
  fs.writeFileSync(path.join(dir,'public.md'),'нийтэд');
  fs.symlinkSync(temp(),path.join(dir,'link'),'junction');
  const notes = {folder:'notes',todo:'restricted/hidden.md',current:'restricted/hidden.md',reports:'link'};
  const access = accessFor({...base.city,workspace,forbidden:['notes/restricted']});
  expect(safeNotePath(dir,'link/a.md',access)).toBeNull();
  expect(readNote(dir,'restricted/hidden.md',access)).toBeNull();
  expect(listNotes(dir,access).map(n => n.name)).toEqual(['public']);
  expect(notesStatus(notes,access)).toMatchObject({notes:1,current:null,todoOpen:0,reports:0});
  expect(() => writeReport({} as never,notes,access)).toThrow(/эрх/);
  expect([...dirtyFiles(workspace,access).keys()]).toEqual(['notes/public.md']);
  const job = stageFiles(access,writer);
  try {
    expect(fs.readdirSync(path.join(job.cwd,'notes'))).toEqual(['public.md']);
  } finally { job.dispose(); }
});

it('хаалттай төслийн нэр, өөрчлөлт, толийг самбарт гаргахгүй',async () => {
  const workspace = temp(), project = path.join(workspace,'projects','visible');
  const hidden = path.join(workspace,'projects','hidden');
  for (const cwd of [project,hidden]) {
    fs.mkdirSync(cwd,{recursive:true});
    repository(cwd);
  }
  fs.writeFileSync(path.join(project,'private.md'),'хаалттай');
  fs.writeFileSync(path.join(project,'open.html'),'нээлттэй');
  const city = {...base.city,workspace,forbidden:['projects/hidden','projects/visible/private.md'],
    mirrors:[{name:'demo',source:'projects/visible',mirror:'projects/hidden'}]};
  const board = await gitBoard(city,accessFor(city));
  expect(board.repos.map(r => [r.name,r.dirty])).toEqual([['visible',1]]);
  expect(board.mirror).toBeNull();
});

it('зөвшөөрсөн команд, нэмэлт аргумент, агент, холбоос, унтраалт',() => {
  const workspace = temp();
  fs.mkdirSync(path.join(workspace,'work'));
  fs.symlinkSync(temp(),path.join(workspace,'link'),'junction');
  const run = (agent = writer.id,extra: string[] = []) => spawnSync(process.execPath,['scripts/run-command.mjs','test',...extra],{
    encoding:'utf8',env:{...process.env,DOKAY_AGENT:agent},timeout:10000,
  });
  const command = {run:['node','-e','console.log("бэлэн")'],cwd:'work'};
  write('city',{workspace,commands:{test:command}});
  expect(run().status).toBe(1);
  write('city',{workspace,commands:{test:{...command,enabled:true}}});
  const allowed = run();
  expect(allowed.status,allowed.stderr).toBe(0);
  expect(allowed.stdout.trim()).toBe('бэлэн');
  expect(run('other').status).toBe(1);
  expect(run(writer.id,['more']).status).toBe(1);
  write('city',{workspace,commands:{test:{...command,enabled:true,cwd:'link'}}});
  expect(run().status).toBe(1);
});

it('үйлдлийн системээс хамаарч процессын бүлгийг зогсооно', () => {
  const kill = vi.spyOn(process,'kill').mockImplementation(() => true);
  vi.useFakeTimers();
  try {
    for (const platform of ['linux','darwin'] as const) {
      killTree({pid:12345} as ChildProcess,platform);
      expect(kill).toHaveBeenCalledWith(-12345,'SIGTERM');
      vi.advanceTimersByTime(1600);
      expect(kill).toHaveBeenCalledWith(-12345,'SIGKILL');
    }
  } finally { vi.useRealTimers(); kill.mockRestore(); }
});

it('автомат горимд хөдөлгүүрийг тусад нь сонгоно',() => {
  const city = structuredClone(base.city);
  city.engine = 'auto';
  city.engines.claude.command = path.resolve('tests/fixtures/fake-claude.mjs');
  city.engines.codex.command = path.join(temp(),'absent');
  const drivers = engines(city);
  expect(drivers.select(writer).engine).toBe('claude');
  expect(drivers.select({...writer,engine:'codex'}).engine).toBe('demo');
});

it('таван мянган файлын хязгаарт багтахгүй бол дутуу тайлан өгөхгүй', () => {
  const dir = temp();
  for (let i = 0; i <= 5000; i++) fs.writeFileSync(path.join(dir,String(i)), '');
  try { expect(() => dirtyFiles(dir,createAccess(dir))).toThrow(/5001.*5000.*200.*нарийсгана/); }
  finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
