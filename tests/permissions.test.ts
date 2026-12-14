import { repository } from './fixtures/repository.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createAccess, isInside } from '../apps/server/src/core/permissions.js';
import { accessFor } from '../apps/server/src/core/access.js';
import { APP_ROOT, workspace } from '../apps/server/src/core/paths.js';
import { applyTurns, parsePlan, planToPrompt } from '../apps/server/src/flow/plan.js';
import { dirtyFiles, newlyChanged, parsePorcelainZ, unexpected } from '../apps/server/src/flow/changes.js';
import { buildArgs, buildSystemPrompt } from '../apps/server/src/engines/index.js';
import { loadConfig } from '../apps/server/src/core/config.js';
import type { Agent } from '../apps/server/src/core/config.js';

const cfg = loadConfig();
const writer = cfg.agents.find((a) => a.id === 'full-stack-engineer')!;

const plainWriter = cfg.agents.find((a) => a.id === 'documentation-specialist')!;

const reader = cfg.agents.find((a) => a.id === 'security-repository-auditor')!;

const access = accessFor(cfg.city);
const WORKSPACE_ROOT = access.root;
const DEPLOY = path.join(access.root,'.deploy');
const writeRoots = access.roots, isWritable = access.writable, forbiddenPaths = access.denied;
const canWrite = (a: Agent) => writeRoots(a).length > 0;
const fake = (writePaths: string[]): Agent => ({
  ...reader, id: 'туршилтын-агент',
  permissions: { read: true, write: true, deploy: false, writePaths },
});

describe('замын хамрах хүрээ', () => {
  it('зэргэлдээ нэртэй хавтсыг андуурахгүй', () => {
    const root = path.join(WORKSPACE_ROOT,'sample-site');
    expect(isInside(root, path.join(root,'app.js'))).toBe(true);
    expect(isInside(root, path.join(root + '-other','app.js'))).toBe(false);
    expect(isInside(root, root)).toBe(true);
  });
});

describe('бичих эрх', () => {
  it('унших эрхтэй агент бичиж чадахгүй', () => {
    expect(canWrite(reader)).toBe(false);
    expect(writeRoots(reader)).toEqual([]);
    expect(isWritable(reader, 'projects/sample-site/app.js')).toBe(false);
  });

  it('бичих эрхтэй агент зөвхөн өөрийн хавтастаа', () => {
    expect(canWrite(writer)).toBe(true);
    expect(isWritable(writer, 'projects/sample-site/app.js')).toBe(true);
    expect(isWritable(writer, 'Notes/CURRENT.md')).toBe(false);

    expect(isWritable(writer, 'projects/sample-site/index.html')).toBe(true);
    expect(isWritable(writer, 'projects/sample-site/.claude/agents/test.md')).toBe(false);
    expect(isWritable(writer, 'projects/sample-site/.git/config')).toBe(false);
  });

  it('deploy толь руу эрх өгөх боломжгүй', () => {
    expect(writeRoots(fake(['.deploy/sample-site']))).toEqual([]);
  });

  it('ажлын үндэснээс гарсан зам', () => {
    expect(writeRoots(fake(['../../Windows/System32']))).toEqual([]);
  });

  it('deploy доторх файлыг хэзээ ч бичихгүй', () => {
    expect(isWritable(writer, path.join(DEPLOY, 'sample-site', 'app.js'))).toBe(false);
  });

  it('зөвшөөрөгдөөгүй замуудыг жагсаана', () => {
    const bad = forbiddenPaths(writer, [
      'projects/sample-site/app.js',
      'Notes/CURRENT.md',
      '.deploy/sample-site/app.js',
    ]);
    expect(bad).toEqual(['Notes/CURRENT.md', '.deploy/sample-site/app.js']);
  });

  it('гарч буй зам (..) хамрах хүрээнээс зугтаж чадахгүй', () => {
    expect(isWritable(writer, 'projects/sample-site/../../CURRENT.md')).toBe(false);
  });
});

describe('төлөвлөгөө задлах', () => {
  const good = `Судаллаа.

\`\`\`json
{ "summary": "Ачаалж байх төлөв нэмнэ",
  "changes": [
    { "path": "projects/sample-site/app.js", "action": "edit", "why": "skeleton логик" },
    { "path": "projects/sample-site/skeleton.js", "action": "create", "why": "шинэ файл" }
  ] }
\`\`\``;

  it('json блокоос төлөвлөгөө уншина', () => {
    const plan = parsePlan(good)!;
    expect(plan.summary).toBe('Ачаалж байх төлөв нэмнэ');
    expect(plan.changes).toHaveLength(2);
    expect(plan.changes[1]!.action).toBe('create');
  });

  it('блокгүй хариулт — төлөвлөгөөгүй (зүгээр судалгаа)', () => {
    expect(parsePlan('Notes дотор 214 markdown файл байна.')).toBeNull();
  });

  it('эвдэрсэн json-д унахгүй', () => {
    expect(parsePlan('```json\n{ бүрэн бус\n```')).toBeNull();
  });

  it('файлгүй төлөвлөгөөг хүлээж авахгүй', () => {
    expect(parsePlan('```json\n{ "summary": "юу ч биш", "changes": [] }\n```')).toBeNull();
  });

  it('хэд хэдэн блок байвал сүүлчийнхийг авна', () => {
    const two = '```json\n{"changes":[{"path":"a.js"}]}\n```\nдараа нь\n```json\n{"changes":[{"path":"b.js"}]}\n```';
    expect(parsePlan(two)!.changes[0]!.path).toBe('b.js');
  });

  it('төлөвлөгөөг гүйцэтгэх заавар болгоно', () => {
    const prompt = planToPrompt(parsePlan(good)!);
    expect(prompt).toContain('зөвшөөрлөө');
    expect(prompt).toContain('projects/sample-site/skeleton.js');
    expect(prompt).toContain('Шинээр үүсгэх');
    expect(prompt).not.toContain('бүтэн хариу');
  });

  it('төлөвлөх шатны бүтэн хариуны файлыг уншуулна', () => {
    const prompt = planToPrompt(parsePlan(good)!, 'C:/x/outputs/a/plan-200.md');
    expect(prompt).toContain('C:/x/outputs/a/plan-200.md');
    expect(prompt).toContain('Read');
  });

  it('хэрэгжүүлэх шатны алхам файлын тоогоор', () => {
    const mk = (n: number) => ({ summary: 'x', changes: Array.from({ length: n }, (_, i) => ({ path: `a${i}.js`, action: 'edit' as const, why: '' })) });
    expect(applyTurns(mk(1))).toBe(20);
    expect(applyTurns(mk(13))).toBe(75);
    expect(applyTurns(mk(40))).toBe(80);
  });
});

describe('claude-ийн команд — горим бүрээр', () => {
  it('төлөвлөх шат: dontAsk горим, бичих хэрэгсэл зөвшөөрөгдөөгүй бөгөөд ил хаалттай', () => {
    const args = buildArgs({ agent: plainWriter, prompt: 'туршилт' });
    expect(args[args.indexOf('--permission-mode') + 1]).toBe('dontAsk');
    expect(args).not.toContain('--allowed-tools');
    expect(args[args.indexOf('--tools')+1]).toBe('Read,Grep,Glob');
    const denied = args.slice(args.indexOf('--disallowed-tools') + 1);
    expect(denied).toContain('Write');
    expect(denied).toContain('Edit');
    expect(args.slice(args.indexOf('--disallowed-tools') + 1, args.indexOf('--disallowed-tools') + 4)).toEqual(['Bash', 'WebFetch', 'WebSearch']);
  });

  it('гүйцэтгэх шат: dontAsk, Write/Edit нээгдэнэ, Bash хаалттай', () => {
    const dir = path.join(WORKSPACE_ROOT, 'projects', 'sample-site');
    const args = buildArgs({ agent: plainWriter, prompt: 'гүйцэтгэ', write: { dir } });
    expect(args[args.indexOf('--permission-mode') + 1]).toBe('dontAsk');
    expect(args[args.indexOf('--tools')+1]).toBe('Read,Grep,Glob,Write,Edit');
    expect(args.slice(args.indexOf('--disallowed-tools') + 1, args.indexOf('--disallowed-tools') + 4)).toEqual(['Bash', 'WebFetch', 'WebSearch']);
    const city = structuredClone(cfg.city);
    city.commands.test!.enabled = true;
    const d = buildArgs({ agent: writer, city, prompt: 'гүйцэтгэ', write: { dir } });
    const allowed = d.slice(d.indexOf('--allowed-tools') + 1, d.indexOf('--max-turns'));
    expect(allowed).toEqual(['Edit(./**)']);
    expect(d.join(' ')).not.toContain('run-command.mjs');
    expect(d.slice(d.indexOf('--disallowed-tools') + 1)).toContain('Bash');
  });

  it.each(cfg.agents)('$id — шат бүрд зөвхөн хязгаарласан зөвшөөрөл олгоно',agent => {
    const city = structuredClone(cfg.city);
    city.policy.web = true;
    city.commands.test!.enabled = true;
    for (const stage of ['plan','read','apply','audit'] as const) {
      const write = stage === 'apply' ? {dir:WORKSPACE_ROOT} : undefined;
      const args = buildArgs({agent,access,city,stage,write,prompt:'x'});
      const allowed = args.includes('--allowed-tools') ?
        args.slice(args.indexOf('--allowed-tools')+1,args.indexOf('--max-turns')) : [];
      const list = args[args.indexOf('--tools')+1]!;
      for (const item of allowed) {
        expect(item).toMatch(/^(Edit\(\.\/\*\*\)|WebSearch|WebFetch|Bash\(node .*run-command\.mjs"? test\))$/);
      }
      expect(allowed.includes('Edit(./**)')).toBe(!!write && agent.permissions.write);
      expect(list.includes('Write,Edit')).toBe(!!write && agent.permissions.write);
      expect(list.includes('Bash')).toBe(!write && !!agent.permissions.runCommands?.length);
      expect(args.slice(args.indexOf('--disallowed-tools')+1)).toContain('Agent');
      expect(args).toContain('Read(./private/**)');
      expect(args).toContain('Edit(./private/**)');
      if (write) expect(args.join(' ')).not.toContain('run-command.mjs');
    }
  });

  it('гүйцэтгэх шатанд нэмэлт хавтас нээхгүй — цорын ганц хязгаар нь ажлын хавтас', () => {
    const dir = path.join(WORKSPACE_ROOT, 'projects', 'sample-site');
    const args = buildArgs({ agent: writer, prompt: 'гүйцэтгэ', write: { dir } });
    expect(args).not.toContain('--add-dir');
  });

  const opened = (args: string[]) => args.filter((_, i) => args[i - 1] === '--add-dir');
  it('аль ч горимд deploy толь руу зам нээхгүй', () => {
    expect(opened(buildArgs({ agent: writer, prompt: 'x' })).join(' ')).not.toContain('.deploy');
    expect(opened(buildArgs({ agent: writer, prompt: 'x', write: { dir: WORKSPACE_ROOT } })).join(' '))
      .not.toContain('.deploy');
    expect(buildArgs({ agent: writer, prompt: 'x', write: { dir: WORKSPACE_ROOT } })).toContain('Edit(**/.deploy/**)');
  });

  it('төлөвлөх зааварт json хэлбэрийг тайлбарлана', () => {
    expect(buildSystemPrompt(writer)).toContain('```json');
    expect(buildSystemPrompt(writer)).toContain('Зөвхөн уншиж шинжил');
  });

  it('гүйцэтгэх зааварт зөвшөөрснөөс гадуур гар хүрэхгүй гэж заана', () => {
    const p = buildSystemPrompt(writer, { dir: 'C:/x/sample-site' });
    expect(p).toContain('гадуур гар хүрэхгүй');
    expect(p).toContain('git commit, push хийхгүй');
  });
});

describe('бодит өөрчлөлтийг git-ээс шалгах', () => {
  it('өмнө нь бохир байсан файлыг шинэ өөрчлөлт гэж тоохгүй', () => {
    expect(newlyChanged(new Map([['a.js','1']]), new Map([['a.js','1'],['b.js','2']]))).toEqual(['b.js']);
  });

  it('төлөвлөгөөнд ороогүй файлыг илрүүлнэ', () => {
    const planned = ['projects/sample-site/app.js'];
    expect(unexpected(planned, ['projects/sample-site/app.js'])).toEqual([]);
    expect(unexpected(planned, ['projects/sample-site/app.js', 'style.css'])).toEqual(['style.css']);
  });

  it('кирилл замыг octal биш, жинхэнээр нь уншина', () => {
    const out = ' M Тэмдэглэл/Сургамж.md\0?? Ажлууд/шинэ.md\0R  шинэ нэр.md\0хуучин нэр.md\0';
    expect(parsePorcelainZ(out)).toEqual(['Тэмдэглэл/Сургамж.md', 'Ажлууд/шинэ.md', 'шинэ нэр.md']);
  });

  it('жинхэнэ git-ээс кирилл файлыг гэнэтийн гэж тоохгүй', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'city-utf-'));
    try {
      repository(dir);
      const before = dirtyFiles(dir);
      fs.mkdirSync(path.join(dir, 'Тэмдэглэл'));
      fs.writeFileSync(path.join(dir, 'Тэмдэглэл', 'Сургамж.md'), 'a');
      const changed = newlyChanged(before,dirtyFiles(dir));
      expect(changed).toEqual(['Тэмдэглэл/Сургамж.md']);
      expect(unexpected(['Тэмдэглэл/Сургамж.md'], changed)).toEqual([]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('өргөн эрхээр ч хоригийг давахгүй', () => {
  it.each(['.git','.env','.env.local','.obsidian','.claude','.codex','node_modules','private','.deploy'])('%s хаалттай', dir => {
    expect(writeRoots(fake([dir]))).toEqual([]);
    expect(isWritable(fake(['.']),dir + '/a')).toBe(false);
    expect(access.allowed(dir + '/a')).toBe(false);
  });
  it('үндсэн хавтаснаас дээш эрх авсан ч хот өөрийгөө хамгаална', () => {
    const a = accessFor({ ...cfg.city, workspace: path.dirname(path.resolve(APP_ROOT)) });
    expect(a.writable(fake(['.']),path.join(APP_ROOT,'data/workspace/test.md'))).toBe(true);
    for (const file of ['config','config.local','logs','scripts','engines','apps/server','package.json','data/city.db']) {
      expect(a.writable(fake(['.']),path.join(APP_ROOT,file))).toBe(false);
    }
  });
  it('төсөл өөрөө .claude/worktrees дотор байсан ч ажлын хавтсаа уншина', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'tree-'));
    const root = path.join(dir,'.claude','worktrees','a');
    fs.mkdirSync(root,{ recursive: true });
    const a = createAccess(root);
    expect(a.allowed('notes/test.md')).toBe(true);
    expect(a.allowed('.claude/test.md')).toBe(false);
    expect(() => workspace({ ...cfg.city, workspace: root })).toThrow('нууц хавтас');
    fs.rmSync(dir,{ recursive: true, force: true });
  });
  it('холбоосоор гаднах файлыг унших, шинээр бичих боломжгүй', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(),'path-'));
    const root = path.join(dir,'inside');
    fs.mkdirSync(root);
    fs.symlinkSync(dir,path.join(root,'link'),'junction');
    const a = createAccess(root);
    expect(a.allowed('link')).toBe(false);
    expect(a.writable(fake(['.']),'link/sub/new.txt')).toBe(false);
  });
});
