import './setup.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../apps/server/src/app.js';
import { configDir } from '../apps/server/src/core/paths.js';
import { loadConfig } from '../apps/server/src/core/config.js';
import { route } from '../apps/server/src/city/routing.js';
import { search, sections } from '../apps/server/src/notes/tovchoo.js';

const cfg = loadConfig();
const root = path.resolve('skills/nuuts-tovchoo');
const files = fs.readdirSync(root,{ recursive:true, encoding:'utf8' }).filter(f => f.endsWith('.md') && !f.endsWith('SKILL.md'));
const chunks = files.flatMap(f => sections(fs.readFileSync(path.join(root,f),'utf8'),f.replaceAll('\\','/')));

describe('«Нууц товчоо»-ны сан', () => {
  it('12 дэвтэр, хэсэг бүр гарчиг, бичвэртэй, 1–282-ын дотор эшилсэн', () => {
    expect(files.filter(f => f.startsWith('devter'))).toHaveLength(12);
    expect(chunks.length).toBeGreaterThan(100);
    for (const c of chunks) {
      expect(c.title,c.file).toBeTruthy();
      expect(c.text,c.file + ' ' + c.title).toBeTruthy();
      for (const [a,b] of c.refs) {
        expect(a,c.title).toBeGreaterThanOrEqual(1);
        expect(b,c.title).toBeLessThanOrEqual(282);
        expect(a,c.title).toBeLessThanOrEqual(b);
      }
    }
  });

  it('12 дэвтэр 282 зүйлийг алгасалгүй хамарна', () => {
    const covered = new Set<number>();
    for (const f of files.filter(name => name.startsWith('devter'))) {
      const range = /(\d{1,3})–(\d{1,3}) д[уү]г[аэ]+р зүйл/.exec(fs.readFileSync(path.join(root,f),'utf8'))!;
      expect(range,f).toBeTruthy();
      for (let n = Number(range[1]); n <= Number(range[2]); n++) {
        expect(covered.has(n),f + ' §' + n).toBe(false);
        covered.add(n);
      }
    }
    expect(covered.size).toBe(282);
  });

  it.each([
    ['Хэвтүүлийн тухай юу гэж бичсэн бэ?',229], ['Өртөөг хэн, яагаад байгуулсан бэ?',279],
    ['Таван сумны сургаал юу вэ?',19], ['Зэв гэдэг нэр яаж гарсан бэ?',147],
    ['Хөх дэвтэрт юу бичдэг байв?',203], ['1206 онд юу болсон бэ?',202],
    ['147-р зүйлд юу гардаг вэ?',147], ['§147',147], ['147 дугаар зүйл',147],
    ['Балжуны тангараг номд бий юу?',182], ['Боорчитой яаж танилцсан бэ?',90],
    ['Чингис хаан хэзээ нас барсан бэ?',268], ['Шихихутаг яагаад бэлэг аваагүй вэ?',252],
    ['Чингисийн ээж хэн бэ?',55], ['Бөртэг хэн булаасан бэ?',98], ['Бөртийг хэн булаасан бэ?',98],
    ['Номыг хэн бичсэн бэ?',282], ['Жамуха яаж нас барсан бэ?',201],
  ] as const)('«%s» → §%i', (q,section) => {
    const hits = search(chunks,q);
    expect(hits.length).toBeLessThanOrEqual(3);
    expect(hits.some(c => c.refs.some(([a,b]) => a <= section && section <= b)),
      hits.map(c => c.file + ' · ' + c.title).join('\n')).toBe(true);
  });

  it.each(['криптовалют ханш','','   ','§999','гэж юу вэ'])('санд байхгүй «%s» — хоосон', q => {
    expect(search(chunks,q)).toEqual([]);
  });

  it('тохиргоо, хууль, нэрсийн эшлэл бүр 1–282 дотор бөгөөд агент бүр гарал үүсэлтэй', () => {
    const origins = [...cfg.departments,...cfg.agents].map(v => v.origin);
    expect(origins.every(o => o?.text)).toBe(true);
    expect(cfg.city.laws.every(l => l.sections.length && l.origin)).toBe(true);
    for (const a of cfg.agents.filter(v => v.origin!.kind === 'person')) expect(a.origin!.sections.length,a.id).toBeGreaterThan(0);
  });
});

describe('API', () => {
  let app: ReturnType<typeof buildApp>;
  const get = (url: string) => app.inject({ url:'/api/' + encodeURI(url),headers:{host:'127.0.0.1:4419'} });
  function start(local = {}) {
    process.env.DOKAY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(),'book-'));
    fs.writeFileSync(path.join(configDir(),'city.local.json'),JSON.stringify(local));
    app = buildApp();
  }
  afterEach(async () => {
    await app?.close();
    fs.rmSync(path.join(configDir(),'city.local.json'),{force:true});
  });

  it('файлын жагсаалт, бичвэр, хайлт; заавар болон гаднах файл харагдахгүй', async () => {
    start();
    const list = (await get('tovchoo')).json();
    expect(list.enabled).toBe(true);
    expect(list.files.map((f: {path:string}) => f.path).sort()).toEqual(files.map(f => f.replaceAll('\\','/')).sort());
    expect(list.files.every((f: {title:string}) => f.title && !f.title.endsWith('.md'))).toBe(true);
    expect((await get('tovchoo/read?path=toli.md')).json().content).toContain('# ');
    for (const bad of ['SKILL.md','skill.md','../../package.json','..%2F..%2Fpackage.json','C:/Windows/win.ini','байхгүй.md','']) {
      expect((await get('tovchoo/read?path=' + bad)).statusCode,bad).toBe(404);
    }
    expect((await get('tovchoo/search?q=өртөө')).json()[0].refs.length).toBeGreaterThan(0);
    expect((await get('tovchoo/search')).json()).toEqual([]);
  });

  it('унтраасан үед гурвуулаа enabled:false', async () => {
    start({tovchoo:null});
    for (const route of ['tovchoo','tovchoo/read?path=toli.md','tovchoo/search?q=өртөө']) {
      expect((await get(route)).json()).toEqual({enabled:false});
    }
    expect((await get('config')).json().city.tovchoo).toBe(false);
  });
});

describe('Хотын бүтэц', () => {
  it('8 гэр, 29 агент, бүгд идэвхтэй, нэг Их гэртэй', () => {
    expect(cfg.departments).toHaveLength(8);
    expect(cfg.agents).toHaveLength(29);
    expect(cfg.agents.every(a => a.status === 'active')).toBe(true);
    expect(cfg.departments.filter(d => d.isHeart)).toHaveLength(1);
  });

  it('гэр бүр юу хийдэг, хийдэггүйгээ, агент бүр үүрэг, үр дүнгээ хэлсэн', () => {
    for (const d of cfg.departments) {
      expect(d.does?.length,d.id).toBeGreaterThan(0);
      expect(d.doesNot?.length,d.id).toBeGreaterThan(0);
      expect(d.examples?.length,d.id).toBeGreaterThan(0);
    }
    for (const a of cfg.agents) for (const key of ['mnName','role','duty','result'] as const) expect(a[key],a.id + ' ' + key).toBeTruthy();
  });

  it('жишээ зарлиг бүр өөрийнх нь гэр рүү очно', () => {
    for (const d of cfg.departments) for (const q of d.examples!) {
      expect(route(q,cfg.agents,cfg.routing)?.agent.department,d.building + ' · ' + q).toBe(d.id);
    }
  });

  it('агентын ур чадвар бүр файлтай, файл бүр эзэнтэй', () => {
    const have = fs.readdirSync('skills').filter(n => fs.existsSync(path.join('skills',n,'SKILL.md'))).sort();
    expect([...new Set(cfg.agents.flatMap(a => a.skills))].sort()).toEqual(have);
  });

  it('баримт бичгийн жагсаалт тохиргоотойгоо таарна', () => {
    const r = spawnSync(process.execPath,['scripts/roster.mjs','--check'],{ encoding:'utf8',timeout:10000 });
    expect(r.status,r.stdout + r.stderr).toBe(0);
    expect(r.stdout.match(/Тохирч байна/g)).toHaveLength(3);
  });
});
