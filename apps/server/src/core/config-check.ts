import path from 'node:path';
import type { Config } from './config.js';

const object = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown) => typeof v === 'string' && !!v.trim() && !v.includes('\0');
const id = (v: unknown) => str(v) && /^[a-z0-9][a-z0-9_-]*$/i.test(String(v));
export const relative = (s: string) => str(s) && !path.win32.isAbsolute(s) && !s.includes(':')
  && !s.split(/[\\/]/).includes('..');
const effort = ['low', 'medium', 'high', 'xhigh', 'max'];

export function validate(cfg: Config, files: Record<string, string>) {
  let file = 'city';
  const check = (key: string, ok: unknown, hint = 'утгыг бөглөнө үү') => {
    if (!ok) throw new Error(files[file] + ' → ' + key + ' талбарт ' + hint + '.');
  };
  const bool = (key: string, val: unknown) => check(key, typeof val === 'boolean', 'true эсвэл false бичнэ үү');
  const array = (key: string, val: unknown) => check(key, Array.isArray(val), 'жагсаалт оруулна уу');
  const strings = (key: string, val: string[]) => {
    array(key, val);
    check(key, val.every(str), 'хоосон биш үгс оруулна уу');
  };
  const rel = (key: string, val: string) => check(key, relative(val), 'дотогш заасан харьцангуй зам бичнэ үү');
  const one = (key: string, val: string, choices: string[]) =>
    check(key, choices.includes(val), choices.join(', ') + ' утгын аль нэгийг бичнэ үү');
  const { city: c, departments, agents, routing, finance } = cfg;
  check('city', object(c));
  for (const k of ['name','tagline','workspace'] as const) check(k, str(c[k]));
  const sections = (key: string, values: string[]) => {
    strings(key,values);
    values.forEach((v,i) => {
      const [a,b = a] = v.split('–').map(Number);
      check(key + '[' + i + ']', /^\d{1,3}(–\d{1,3})?$/.test(v) && a! >= 1 && a! <= b! && b! <= 282,
        '1–282 доторх зүйлийн дугаар эсвэл муж бичнэ үү');
    });
  };
  array('laws',c.laws);
  c.laws.forEach((law,i) => {
    const key = 'laws[' + i + '].';
    check(key + 'text',str(law?.text));
    check(key + 'origin',str(law.origin));
    sections(key + 'sections',law.sections);
  });
  check('tovchoo',c.tovchoo === null || str(c.tovchoo),'хавтас эсвэл null бичнэ үү');
  check('owner.title', str(c.owner?.title));
  check('owner.portrait', c.owner.portrait === null || str(c.owner.portrait));
  for (const k of ['commander','younger'] as const) {
    check(k + '.title', str(c[k]?.title));
    check(k + '.name', str(c[k]?.name));
  }
  for (const k of ['projects','outputs','finance'] as const) rel('folders.' + k, c.folders?.[k]);
  for (const k of ['folder','reports','current','todo'] as const) rel('notes.' + k, c.notes?.[k]);
  array('forbidden', c.forbidden);
  c.forbidden.forEach((s,i) => rel('forbidden[' + i + ']', s));
  array('mirrors', c.mirrors);
  c.mirrors.forEach((m,i) => {
    check('mirrors[' + i + '].name', str(m?.name));
    for (const k of ['source','mirror'] as const) rel('mirrors[' + i + '].' + k, m[k]);
  });
  one('engine', c.engine, ['demo','auto','claude','codex']);
  for (const k of ['claude','codex'] as const) check('engines.' + k + '.command', str(c.engines?.[k]?.command));
  const codex = c.engines.codex;
  check('engines.codex.model', codex.model === null || str(codex.model), 'загварын нэр эсвэл null бичнэ үү');
  one('engines.codex.effort', codex.effort, effort);
  if (object(c.policy) && c.policy.autoApply === undefined) c.policy.autoApply = false;
  for (const k of ['write','web','autoApply'] as const) bool('policy.' + k, c.policy?.[k]);
  check('policy.maxParallel', Number.isSafeInteger(c.policy.maxParallel) && c.policy.maxParallel > 0,
    'эерэг бүхэл тоо оруулна уу');
  for (const k of ['claudeChat','codexActivity','usageProbe','battery'] as const) bool('integrations.' + k, c.integrations?.[k]);
  strings('skills.folders', c.skills?.folders);
  if (c.skills.claudeHome === undefined) c.skills.claudeHome = false;
  bool('skills.claudeHome', c.skills.claudeHome);
  check('commands', object(c.commands), 'командын хүснэгт эсвэл {} оруулна уу');
  for (const [name, cmd] of Object.entries(c.commands)) {
    const key = 'commands.' + name;
    check(key, id(name) && object(cmd), 'латин үсэг, тоо, зураастай нэр өгнө үү');
    strings(key + '.run', cmd.run);
    check(key + '.run', cmd.run.length, 'программын нэр оруулна уу');
    rel(key + '.cwd', cmd.cwd);
    check(key + '.note', typeof cmd.note === 'string');
    if (cmd.enabled !== undefined) bool(key + '.enabled', cmd.enabled);
  }

  const ids = new Set<string>();
  file = 'departments';
  array(file, departments);
  for (const [i,d] of departments.entries()) {
    const key = 'departments[' + i + ']' + (d?.id ? ' (' + d.id + ')' : '') + '.';
    check(key + 'id', id(d?.id) && !ids.has(d.id), 'давтагдаагүй латин нэр өгнө үү');
    ids.add(d.id);
    for (const k of ['name','nameMn','building','duty','color','look'] as const) check(key + k, str(d[k]));
    for (const k of ['does','examples'] as const) if (d[k] !== undefined) strings(key + k,d[k]);
    if (d.doesNot !== undefined) {
      array(key + 'doesNot',d.doesNot);
      d.doesNot.forEach((item,j) => {
        const field = key + 'doesNot[' + j + '].';
        check(field + 'text',str(item?.text));
        check(field + 'to',item.to === null || (d.id !== item.to && departments.some(v => v?.id === item.to)),
          'өөр гэрийн нэр эсвэл null бичнэ үү');
      });
    }
    if (d.origin !== undefined) {
      check(key + 'origin.text',str(d.origin?.text));
      sections(key + 'origin.sections',d.origin.sections);
    }
    check(key + 'grid', Array.isArray(d.grid) && d.grid.length === 2 && d.grid.every(Number.isFinite), 'хоёр тоо оруулна уу');
    if (d.cityPosition !== undefined) {
      for (const k of ['x','y'] as const) check(key + 'cityPosition.' + k, Number.isFinite(d.cityPosition?.[k]), 'тоо бичнэ үү');
    }
    if (d.scene !== undefined) {
      check(key + 'scene.image',str(d.scene?.image));
      for (const k of ['x','y','w','h'] as const) check(key + 'scene.frame.' + k, Number.isFinite(d.scene.frame?.[k]), 'тоо бичнэ үү');
      if (d.scene.items !== undefined) strings(key + 'scene.items',d.scene.items);
    }
    if (d.isHeart !== undefined) bool(key + 'isHeart', d.isHeart);
    if (d.projects !== undefined) {
      array(key + 'projects', d.projects);
      d.projects.forEach(p => rel(key + 'projects', p));
    }
  }
  file = 'agents';
  array(file, agents);
  const seats = new Set<string>();
  const seen = new Set<string>();
  for (const [i,a] of agents.entries()) {
    const key = 'agents[' + i + ']' + (a?.id ? ' (' + a.id + ')' : '') + '.';
    check(key + 'id', id(a?.id) && !seen.has(a.id), 'давтагдаагүй латин нэр өгнө үү');
    seen.add(a.id);
    check(key + 'department', ids.has(a.department), 'бүртгэлтэй хэлтэс сонгоно уу');
    check(key + 'name', str(a.name));
    for (const k of ['mnName','role','duty','result','tool'] as const) if (a[k] !== undefined) check(key + k,str(a[k]));
    check(key + 'seat', Number.isInteger(a.seat) && a.seat >= 0, 'сөрөг биш бүхэл тоо бичнэ үү');
    const seat = a.department + '/' + a.seat;
    check(key + 'seat', !seats.has(seat), 'энэ гэрт давхцаагүй суудал сонгоно уу');
    seats.add(seat);
    if (a.origin !== undefined) {
      check(key + 'origin.text', str(a.origin?.text));
      one(key + 'origin.kind',a.origin.kind,['person','office','word']);
      sections(key + 'origin.sections',a.origin.sections);
    }
    one(key + 'status', a.status, ['active','planned']);
    one(key + 'model', a.model, ['opus','sonnet','haiku']);
    if (a.engine !== undefined) one(key + 'engine', a.engine, ['claude','codex']);
    if (a.effort !== undefined) one(key + 'effort', a.effort, effort);
    if (a.codexEffort !== undefined) one(key + 'codexEffort', a.codexEffort, effort);
    if (a.codexModel !== undefined) check(key + 'codexModel', str(a.codexModel));
    for (const k of ['skills','routingKeywords'] as const) strings(key + k, a[k]);
    const p = a.permissions, prefix = key + 'permissions.';
    for (const k of ['read','write','deploy'] as const) bool(prefix + k, p?.[k]);
    if (p.web !== undefined) bool(prefix + 'web', p.web);
    if (p.writePaths !== undefined) {
      array(prefix + 'writePaths', p.writePaths);
      p.writePaths.forEach(s => rel(prefix + 'writePaths', s));
    }
    if (p.runCommands !== undefined) {
      strings(prefix + 'runCommands', p.runCommands);
      check(prefix + 'runCommands', p.runCommands.every(n => Object.hasOwn(c.commands,n)), 'commands хэсэгт заасан нэр бичнэ үү');
    }
  }
  file = 'city';
  check('auditor', c.auditor === null || agents.some(a => a.id === c.auditor && a.status === 'active'),
    'идэвхтэй агентын нэр эсвэл null бичнэ үү');
  file = 'routing';
  check('defaultDepartment', agents.some(a => a.department === routing?.defaultDepartment && a.status === 'active'),
    'идэвхтэй агенттай хэлтэс сонгоно уу');
  array('rules', routing.rules);
  routing.rules.forEach((r,i) => {
    const key = 'rules[' + i + '].';
    strings(key + 'match', r?.match);
    check(key + 'match',r.match.length > 0,'хайх хэллэг оруулна уу');
    check(key + 'department', ids.has(r.department), 'бүртгэлтэй хэлтэс сонгоно уу');
    check(key + 'agent', agents.some(a => a.department === r.department && a.id === r.agent), 'тухайн хэлтсийн агент сонгоно уу');
    if (r.project !== undefined) check(key + 'project', str(r.project));
  });
  file = 'finance';
  for (const k of ['ledger','budget'] as const) rel('files.' + k, finance?.files?.[k]);
  check('note',typeof finance.note === 'string');
  check('currency',str(finance.currency));
  check('months',Number.isInteger(finance.months) && finance.months >= 1 && finance.months <= 36,
    '1–36 доторх бүхэл тоо бичнэ үү');
  array('subscriptions',finance.subscriptions);
  finance.subscriptions.forEach((v,i) => {
    const key = 'subscriptions[' + i + '].';
    check(key + 'name', str(v?.name));
    check(key + 'usdPerMonth', Number.isFinite(v.usdPerMonth) && v.usdPerMonth >= 0, 'сөрөг биш тоо бичнэ үү');
    check(key + 'since', str(v.since) && /^\d{4}-(0[1-9]|1[0-2])$/.test(v.since), 'он-сарыг 2026-01 хэлбэрээр бичнэ үү');
    if (v.note !== undefined) check(key + 'note',typeof v.note === 'string');
  });
}
