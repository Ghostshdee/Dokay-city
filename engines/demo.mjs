import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { search } from '../apps/server/src/notes/tovchoo.ts';
import { createAccess, isInside } from '../apps/server/src/core/permissions.ts';

const banner = 'ЖИШЭЭ ГОРИМ — энэ хариуг бодит AI бичээгүй.';
const emit = msg => console.log(JSON.stringify(msg));
const step = block => emit({ type: 'assistant', message: { content: [block] } });
const pause = () => sleep(process.env.DOKAY_DEMO_SPEED === '0' ? 0 : 300 + Math.floor(Math.random() * 401));
function finish(body, error = false) {
  const result = banner + '\n\n' + body;
  step({ type: 'text', text: result });
  emit({ type: 'result', subtype: error ? 'error' : 'success', result, total_cost_usd: 0, is_error: error });
  if (error) process.exitCode = 1;
}

function sample(access, sources, outputs) {
  const found = new Set();
  const excluded = access.resolve(outputs);
  function walk(file) {
    if (found.size >= 3 || isInside(excluded,file) || !access.allowed(file)) return;
    const st = fs.lstatSync(file, { throwIfNoEntry:false });
    if (st?.isDirectory()) {
      for (const name of fs.readdirSync(file)) {
        walk(path.join(file,name));
        if (found.size >= 3) break;
      }
    } else if (st?.isFile()) {
      const fd = fs.openSync(file,'r');
      try { fs.readSync(fd,Buffer.alloc(1024)); } finally { fs.closeSync(fd); }
      found.add(path.relative(access.root,file).split(path.sep).join('/'));
    }
  }
  for (const source of sources) walk(access.resolve(source));
  return [...found];
}

function sequence(files = []) {
  for (const file of files) {
    const st = fs.lstatSync(file,{throwIfNoEntry:false});
    if (!st?.isFile() || st.nlink !== 1 || path.basename(file) !== 'SKILL.md' ||
        path.relative(file,fs.realpathSync.native(file))) continue;
    const md = fs.readFileSync(file,'utf8');
    const part = md.split(/^## Дараалал[ \t]*\r?$/m)[1]?.split(/^## /m)[0];
    const steps = part?.split(/\r?\n/).filter(line => /^(?:\d+[.)]|[-*])\s/.test(line)).slice(0,5);
    if (steps?.length) return { name: /^name:\s*(.+)$/m.exec(md)?.[1] ?? path.basename(path.dirname(file)), steps };
  }
}

async function run(input) {
  const { agent, stage, prompt, workspace, writeDir, outputs = 'outputs', auditPaths = [], blocked = [] } = input;
  const access = createAccess(workspace, input.forbidden ?? [], blocked);
  emit({ type: 'system', subtype: 'init' });
  if (/алдаа гарга/i.test(prompt)) return finish('Туршилтын хүсэлтээр алдаа гаргалаа.', true);
  const name = agent.mnName || agent.name;
  if (stage === 'audit') {
    const unsafe = auditPaths.some(f => /forbidden|\.env|secret|password|нууц/i.test(f) || !access.allowed(f));
    await pause();
    return finish('Шалгасан дүрэм\n- Зам ажлын хавтас дотор, зөвшөөрсөн хэсэгт байна.\n' +
      '- Нэрэнд forbidden, .env, secret, password, нууц гэсэн хэсэг байхгүй.\n' +
      (unsafe ? 'ШИЙДВЭР: REJECT — Хаалттай эсвэл эмзэг нэртэй зам байна.' : 'ШИЙДВЭР: APPROVE — Замын шалгалт тэнцлээ.'));
  }
  const dir = path.join(access.resolve(outputs), agent.id);
  const valid = /^[a-z0-9_-]+$/i.test(agent.id) && writeDir &&
    access.resolve(writeDir) === dir && access.allowed(dir, 'write');
  if (stage === 'apply') {
    const file = access.resolve(auditPaths[0] || '.');
    if (!valid || auditPaths.length !== 1 || path.dirname(file) !== dir ||
        path.basename(file) !== 'jishee-' + input.taskId + '.md' || !access.allowed(file,'write',dir)) {
      return finish('Зөвхөн баталсан нэг жишээ файлыг үүсгэнэ.', true);
    }
    await pause();
    if (!access.allowed(dir,'write')) throw new Error();
    fs.mkdirSync(dir, { recursive: true });
    if (!access.allowed(file,'write',dir)) throw new Error();
    const body = '# Жишээ горимд үүсгэсэн файл\n\n' + banner + '\n\n' + name.slice(0,100) + '\n';
    fs.writeFileSync(file, body, { encoding: 'utf8', flag: 'wx' });
    step({ type: 'tool_use', name: 'Write', input: { file_path: auditPaths[0] } });
    return finish('Жишээ горимд үүсгэсэн файл — ' + auditPaths[0]);
  }
  if (agent.skills.includes('nuuts-tovchoo')) {
    const hits = search(input.chunks ?? [],prompt.slice(0,500));
    if (!hits.length) {
      const examples = [...(input.examples ?? []),'147-р зүйлд юу гардаг вэ?'].slice(0,3);
      return finish('Санд энэ тухай алга. Өөр үгээр асуугаарай.\n\n' + examples.map(q => '- ' + q).join('\n'));
    }
    return finish('Хотын сангаас хайж олсон хэсгүүд:\n\n' +
      hits.map(c => '### ' + c.title + '\n\n' + c.text + '\n\nЭх файл — ' + c.file).join('\n\n'));
  }
  const files = input.read === false ? [] : sample(access,input.sources,outputs);
  for (const file of files) {
    await pause();
    step({ type: 'tool_use', name: 'Read', input: { file_path: file } });
  }
  await pause();
  const title = prompt.replace(/\s+/g,' ').slice(0,120);
  const skill = sequence(input.files);
  let text = [
    'Би ' + name + (agent.role ? ', ' + agent.role : '') + '.' + (agent.duty ? ' ' + agent.duty : ''),
    'Бодит хөдөлгүүр холбосон үед «' + title + '» ажлыг ингэж хийнэ' +
      (skill ? ' (ур чадвар: ' + skill.name + '):' : ':'),
    skill?.steps.join('\n') ?? 'Ажлын файлыг шалгаж, хийх өөрчлөлтийг жагсаана.',
    agent.result && 'Гарах үр дүн: ' + agent.result,
    files.length && 'Энэ удаад нээж үзсэн файл: ' + files.join(', '),
    'Бодит хөдөлгүүр холбох: «Тохиргоо» хуудас эсвэл docs/setup.md',
  ].filter(Boolean).join('\n\n');
  if (valid && stage === 'plan') {
    const file = path.join(dir, 'jishee-' + input.taskId + '.md');
    const rel = path.relative(workspace, file).split(path.sep).join('/');
    const plan = { summary: 'Жишээ тайлан үүсгэнэ', changes: [{ path: rel, action: 'create', why: 'Зөвшөөрөл өгөхөд юу болохыг үзүүлнэ' }] };
    text += '\n\n```json\n' + JSON.stringify(plan) + '\n```';
  }
  finish(text);
}

try {
  let json = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) json += chunk;
  await run(JSON.parse(json));
} catch { finish('Жишээ оролт, зам эсвэл файлын давхардлыг шалгана уу.', true); }
