import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = name => fileURLToPath(new URL('../' + name,import.meta.url));
const load = key => JSON.parse(fs.readFileSync(file('config/' + key + '.json'),'utf8').replace(/^\uFEFF/,''))[key];
const departments = load('departments'), agents = load('agents');
const building = id => departments.find(d => d.id === id)?.building;
const crew = d => agents.filter(a => a.department === d.id);
const name = a => a.mnName ?? a.name;
const source = origin => origin ? origin.text +
  (origin.sections.length ? ' (' + origin.sections.map(s => '§' + s).join(', ') + ')' : '') : '';
const table = (headers,rows) => [headers,headers.map(() => '---'),...rows].map(row =>
  '| ' + row.map(c => String(c ?? '').replaceAll('|','\\|').replace(/\r?\n/g,' ')).join(' | ') + ' |').join('\n');
const list = (title,items) => items?.length ? '**' + title + '**\n\n' + items.map(t => '- ' + t).join('\n') : '';

const gers = table(['Гэр','Үүрэг','Агент'],[
  ...departments.map(d => ['**' + d.building + '**',d.duty,crew(d).length + ' (' + crew(d).map(name).join(', ') + ')']),
  ['**Нийт**',departments.length + ' гэр',agents.length + ' агент'],
]);
const houses = departments.map(d => [
  '### ' + d.building + ' — ' + d.nameMn,d.duty,list('Хийдэг',d.does),
  list('Хийдэггүй',d.doesNot?.map(v => v.text + (v.to ? ' → ' + building(v.to) : ''))),
  table(['Нэр','Ажил','Юу хийдэг','Та юу авах вэ'],crew(d).map(a => [name(a),a.role,a.duty,a.result])),
  d.origin && '**Номын эх:** ' + source(d.origin),
].filter(Boolean).join('\n\n')).join('\n\n');
const people = table(['Нэр','Гэр','Ажил','Загвар','Бичиж болох хавтас','Номд хэн бэ'],agents.map(a => [
  name(a),building(a.department),a.role,a.model,
  a.permissions.write && a.permissions.writePaths?.length ? a.permissions.writePaths.join(', ') : '—',source(a.origin),
]));

for (const [path,key,body] of [['README.md','gers',gers],['docs/houses.md','houses',houses],['docs/agents.md','agents',people]]) {
  const target = file(path);
  const md = fs.existsSync(target) ? fs.readFileSync(target,'utf8') : '';
  const begin = '<!-- roster:' + key + ' -->', end = '<!-- /roster -->';
  const i = md.indexOf(begin), j = md.indexOf(end,i+begin.length);
  if (i < 0 || j < 0) { console.warn('Алгасав — ' + path); continue; }
  const nl = md.includes('\r\n') ? '\r\n' : '\n';
  const next = md.slice(0,i+begin.length) + nl + nl + body.replaceAll('\n',nl) + nl + nl + md.slice(j);
  if (next === md) console.log('Тохирч байна — ' + path);
  else if (process.argv.includes('--check')) {
    console.error('Зөрүүтэй — ' + path + '. npm run roster ажиллуулна уу.');
    process.exitCode = 1;
  } else {
    fs.writeFileSync(target,next,'utf8');
    console.log('Шинэчлэв — ' + path);
  }
}
