import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { districts, heartOf, loadConfig } from '../apps/server/src/core/config.js';
import { route, routeSmart } from '../apps/server/src/city/routing.js';
import { formAravts } from '../apps/server/src/city/units.js';
import { classifyArgs, classifyPrompt } from '../apps/server/src/engines/classify.js';

const cfg = loadConfig();
const planned = { ...cfg.agents[0]!, id:'future', status:'planned' as const, routingKeywords:['турших үг'] };
const rules = { ...cfg.routing, rules:[{match:['жишээ сайт'],agent:'full-stack-engineer',department:'engineering',project:'sample-site'}] };
const r = (text: string) => route(text, cfg.agents, cfg.routing);

const FAKE = fileURLToPath(new URL('./fixtures/fake-claude.mjs', import.meta.url));
const fake = (answer?: string) => ({
  command: process.execPath,
  commandArgs: answer === undefined ? [FAKE] : [FAKE, answer],
  timeoutMs: 8000,
});
const smart = (text: string, answer?: string) =>
  routeSmart(text, cfg.agents, cfg.routing, fake(answer));

describe('тохиргоо', () => {
  it('нэг Их гэртэй, дүүрэг ба суудал давхардахгүй, дүүрэг бүр ажиллах иргэнтэй', () => {
    expect(cfg.departments.filter((d) => d.isHeart)).toHaveLength(1);
    expect(districts(cfg.departments).length).toBeGreaterThan(0);
    expect(new Set(cfg.departments.map((d) => d.id)).size).toBe(cfg.departments.length);
    expect(new Set(cfg.departments.map((d) => d.grid.join(','))).size).toBe(cfg.departments.length);
    expect(new Set(cfg.agents.map((a) => a.id)).size).toBe(cfg.agents.length);
    for (const d of cfg.departments) {
      const crew = cfg.agents.filter((a) => a.department === d.id);
      expect(crew.some((a) => a.status === 'active'), d.id).toBe(true);
      expect(new Set(crew.map((a) => a.seat)).size, d.id).toBe(crew.length);
      for (const a of crew) {
        expect(['active', 'planned']).toContain(a.status);
        expect(Number.isInteger(a.seat) && a.seat >= 0).toBe(true);
      }
    }
  });

  it('найман гэр, идэвхтэй хорин есөн агент, бүх жишээ өөрийн гэрт очно', () => {
    expect(cfg.departments).toHaveLength(8);
    expect(cfg.agents).toHaveLength(29);
    expect(cfg.agents.every(a => a.status === 'active')).toBe(true);
    for (const d of cfg.departments) for (const q of d.examples ?? []) {
      expect(r(q)?.agent.department,q).toBe(d.id);
      expect(r(q)?.fallback,q).not.toBe(true);
    }
  });

  it('дүүрэг бүр аравтын хэмжээнд багтана', () => {
    for (const d of districts(cfg.departments)) {
      const crew = cfg.agents.filter((a) => a.department === d.id);
      expect(crew.length).toBeGreaterThan(0);
      expect(crew.length).toBeLessThanOrEqual(10);
    }
  });

  it('сургалтын гэр — бүтэн аравт ажиллана', () => {
    const crew = cfg.agents.filter((a) => a.department === 'school');
    expect(crew).toHaveLength(5);
    const active = crew.filter((a) => a.status === 'active').map((a) => a.id).sort();
    expect(active).toEqual(['skill-auditor', 'skill-author', 'skill-curator', 'skill-scout', 'skill-teacher']);

    for (const a of crew) expect(a.permissions.writePaths ?? []).toEqual([`outputs/${a.id}`]);
  });

  it('Хамгаалалт — тусдаа аравт, ноён нь Харуул', () => {
    const units = formAravts(cfg.agents, districts(cfg.departments));
    const guard = units.find((u) => u.department === 'security')!;
    expect(guard.leader).toBe('security-repository-auditor');

    for (const id of guard.members) {
      const a = cfg.agents.find((x) => x.id === id)!;
      expect(a.permissions.write).toBe(false);
      expect(a.permissions.deploy).toBe(false);
    }
  });

  it('Их гэрт бичээч суудаг, аравтад ордоггүй', () => {
    const heart = heartOf(cfg.departments)!;
    const scribes = cfg.agents.filter((a) => a.department === heart.id);
    expect(scribes).toHaveLength(1);
    expect(scribes[0]!.id).toBe('history-scribe');
  });

  it('ажиллах агентын ур чадвар бүр файлтай', () => {
    for (const a of cfg.agents) {
      expect(a.skills.length).toBeGreaterThan(0);
      for (const skill of a.skills) expect(fs.existsSync('skills/'+skill+'/SKILL.md'),skill).toBe(true);
    }
  });
});

describe('чиглүүлэлт', () => {
  it.each([
    ['борлуулалт','sales-growth-analyst'],['загвар','marketing-designer'],['зах зээл','business-strategy-lead'],
    ['нийтлэхэд бэлд','release-manager'],['changelog','release-manager'],
    ['жишээ сайт landing','full-stack-engineer'],['төслийн төлөвлөгөө','project-management-lead'],
    ['контент','content-strategist'],['ур чадвар','skill-teacher'],['төсөв','finance-lead'],
  ])('«%s» → %s', (text,id) => {
    expect(r(text)?.agent.id).toBe(id);
    expect(r(text)?.department).toBe(cfg.agents.find(a => a.id === id)?.department);
    expect(r(text)?.fallback).not.toBe(true);
  });

  it('бизнесийн агент зөвшөөрсөн төсөл эсвэл өөрийн гаралтад бичнэ', () => {
    for (const a of cfg.agents.filter(a => a.department === 'business' && a.status === 'active')) {
      expect(a.permissions.writePaths?.every(p => ['outputs/' + a.id,'projects/sample-site'].includes(p))).toBe(true);
      expect(a.skills.length).toBeGreaterThan(0);
    }
  });
  it('бүх агент нийтлэх эрхгүй', () => {
    for (const a of cfg.agents) expect(a.permissions.deploy).toBe(false);
  });
  it('төсөл дүрмээр сонгогдоно', () => {
    expect(route('жишээ сайт',cfg.agents,rules)).toMatchObject({ department: 'engineering', project: 'sample-site', agent: { id: 'full-stack-engineer' } });
  });
  it('давхардсан тэмдэглэл → Knowledge, Information Curator', () => {
    expect(r('Notes дотор давхардал байна уу')?.agent.id).toBe('information-curator');
  });

  it('нууц үг → Security Auditor', () => {
    expect(r('Repo дотор нууц үг үлдсэн эсэхийг шалга')?.agent.id).toBe('security-repository-auditor');
  });

  it('үг үсгийн алдаа → Knowledge QA (proofreader)', () => {
    const hit = r('Монгол бичвэрийн үг үсэг шалга');
    expect(hit?.agent.id).toBe('knowledge-qa-specialist');
  });

  it('төлөвлөгөө → Project Management Lead (planner)', () => {
    expect(r('Энэ төслийг яаж дуусгах төлөвлөгөө гаргах')?.agent.id).toBe('project-management-lead');
  });

  it('таарахгүй бол анхдагч хэлтэс, гэхдээ агент буцаана', () => {
    const hit = r('зөгийн бал');
    expect(hit).not.toBeNull();
    expect(hit?.department).toBe(cfg.routing.defaultDepartment);
  });

  it('төлөвлөсөн агент рүү чиглүүлэхгүй', () => {
    expect(route('турших үг',[planned,...cfg.agents],cfg.routing)?.agent.status).toBe('active');
  });
});

describe('ангилагч — 3-р алхам', () => {

  it('дүрэм таарвал ангилагч дуудагдахгүй', async () => {
    const hit = await routeSmart('жишээ сайт',cfg.agents,rules,fake('release-manager'));
    expect(hit?.reason.startsWith('дүрэм:')).toBe(true);
    expect(hit?.reason).not.toContain('ангилагч');
  });

  it('түлхүүр үг таарвал ангилагч дуудагдахгүй', async () => {
    const kw = cfg.agents.find((a) => a.status === 'active' && a.routingKeywords.length)!;
    const hit = await smart(kw.routingKeywords[0]!, 'release-manager');
    expect(hit?.reason.startsWith('түлхүүр үг:')).toBe(true);
    expect(hit?.reason).not.toContain('ангилагч');
  });

  it('түлхүүр үг таарахгүй үед л ангилагч ажиллана', async () => {
    const plain = r('зөгийн бал');
    expect(plain?.fallback).toBe(true);

    const hit = await smart('зөгийн бал', 'release-manager');
    expect(hit?.agent.id).toBe('release-manager');
    expect(hit?.department).toBe('projects');
    expect(hit?.reason).toBe('ангилагч: release-manager');
    expect(hit?.fallback).toBeUndefined();
  });

  it('жагсаалтад байхгүй id бол анхдагч хэвээр', async () => {
    for (const bad of ['бэлэн', 'огт-байхгүй-агент', 'ЗӨВЛӨГӨӨ: knowledge']) {
      const hit = await smart('зөгийн бал', bad);
      expect(hit?.reason).toBe('анхдагч хэлтэс');
      expect(hit?.department).toBe(cfg.routing.defaultDepartment);
    }
  });

  it('төлөвлөсөн агентыг зөвшөөрөхгүй', async () => {
    const hit = await routeSmart('зөгийн бал',[...cfg.agents,planned],cfg.routing,fake(planned.id));
    expect(hit?.reason).toBe('анхдагч хэлтэс');
    expect(hit?.agent.status).toBe('active');
  });

  it('ангилагч унахад даалгавар үүссээр байна', async () => {
    const hit = await routeSmart('зөгийн бал', cfg.agents, cfg.routing, {
      command: 'ЭНЭ-ПРОГРАММ-БАЙХГҮЙ', timeoutMs: 8000,
    });
    expect(hit).not.toBeNull();
    expect(hit?.reason).toBe('анхдагч хэлтэс');
  });

  it('асуултад идэвхтэй агентын id бүгд орно', () => {
    const active = cfg.agents.filter((a) => a.status === 'active');
    const prompt = classifyPrompt('зөгийн бал', active);
    for (const a of active) expect(prompt).toContain(a.id);
    expect(prompt).toContain('зөгийн бал');
  });

  it('«тохирохгүй» гэх сонголт: асуултад none бий, none хариу анхдагч руу', async () => {
    const active = cfg.agents.filter((a) => a.status === 'active');
    expect(classifyPrompt('зөгийн бал', active)).toContain('none');
    expect(active.some((a) => a.id === 'none')).toBe(false);

    const hit = await smart('зөгийн бал', 'none');
    expect(hit?.reason).toBe('анхдагч хэлтэс');
    expect(hit?.fallback).toBe(true);
  });

  it('ангилагч haiku, нэг эргэлт, хэрэгсэлгүй', () => {
    const args = classifyArgs('асуулт', 'haiku');
    expect(args[args.indexOf('--model') + 1]).toBe('haiku');
    expect(args[args.indexOf('--max-turns') + 1]).toBe('1');
    expect(args[args.indexOf('--permission-mode') + 1]).toBe('dontAsk');
    for (const tool of ['Bash', 'WebFetch', 'WebSearch', 'Write', 'Edit', 'Read']) {
      expect(args).toContain(tool);
    }
  });

  it('ангилагч хямд: MCP, skill-гүй, бодох гүн бага', () => {
    const args = classifyArgs('асуулт', 'haiku');
    expect(args).toContain('--strict-mcp-config');
    expect(args).toContain('--disable-slash-commands');
    expect(args[args.indexOf('--effort') + 1]).toBe('low');
  });
});
