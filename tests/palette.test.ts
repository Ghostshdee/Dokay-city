import { describe, expect, it, vi } from 'vitest';
import type { Agent, Department } from '../apps/web/src/api/types.js';
import {
  PALETTE_TASKS, buildCommands, isPaletteKey, norm, score, search, type Command, type PaletteData,
} from '../apps/web/src/ui/command-palette.js';
import { pagesOf } from '../apps/web/src/pages/pages.js';
import { loadConfig } from '../apps/server/src/core/config.js';

const cfg = loadConfig();
const departments = cfg.departments as unknown as Department[];
const agents = cfg.agents as unknown as Agent[];
const pages = pagesOf({ tovchoo: true });
const cmd = (label: string, extra: Partial<Command> = {}): Command =>
  ({ id: label, group: 'г', label, run: () => {}, ...extra });

const actions = () => ({ compose: vi.fn(), openPage: vi.fn(), openGer: vi.fn(), pickAgent: vi.fn(), openTask: vi.fn() });
const tasks = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, title: `ажил ${i + 1}\nхоёр дахь мөр`, status: 'DONE' }));
const build = (act = actions(), extra: Partial<PaletteData> = {}) =>
  buildCommands({ departments, agents, tasks, pages, page: 'home', ...extra }, act);

describe('хайлт', () => {
  it('том жижиг үсэг, илүү зай, ё/е хамаарахгүй', () => {
    expect(norm('  ХАРУУЛ   Нөхөр ')).toBe('харуул нөхөр');
    expect(norm('Хоёр')).toBe(norm('хоер'));
  });

  it('эхлэлээр таарвал дунд нь таарснаас өмнө', () => {
    expect(search('хам', [cmd('Нууц хамгаалалт'), cmd('Хамгаалалтын гэр')])[0]!.label).toBe('Хамгаалалтын гэр');
  });

  it('олон үг: бүгд таарах ёстой', () => {
    const list = [cmd('Зэлмэ · Хамгаалагч', { hint: 'Харуулын гэр' }), cmd('Зэв · Засагч', { hint: 'Дархны гэр' })];
    expect(search('зэлмэ харуул', list)).toEqual([list[0]]);
    expect(search('зэлмэ дархны', list)).toEqual([]);
  });

  it('харагдахгүй түлхүүр үгээр ч олдоно', () => {
    expect(score('auditor', cmd('Зэлмэ', { keywords: 'security-repository-auditor' }))).toBeGreaterThan(0);
  });

  it('үсэг алгасаж бичсэн ч олно: «злм» → Зэлмэ', () => {
    expect(search('злм', [cmd('Дархан'), cmd('Зуух, лаа, маск'), cmd('Зэлмэ')])[0]!.label).toMatch(/^З/);
    expect(search('злм', [cmd('Дархан'), cmd('Зэлмэ')]).map((c) => c.label)).toEqual(['Зэлмэ']);
  });

  it('хоосон хайлт эх дарааллаараа', () => {
    const list = [cmd('б'), cmd('а')];
    expect(search('', list)).toEqual(list);
  });
});

describe('товчлол', () => {
  it('Ctrl+K, ⌘K, кирилл гар', () => {
    expect(isPaletteKey({ key: 'k', ctrlKey: true, metaKey: false })).toBe(true);
    expect(isPaletteKey({ key: 'K', ctrlKey: false, metaKey: true })).toBe(true);
    expect(isPaletteKey({ key: 'л', code: 'KeyK', ctrlKey: true, metaKey: false })).toBe(true);
    expect(isPaletteKey({ key: 'k', ctrlKey: false, metaKey: false })).toBe(false);
  });
});

describe('командын жагсаалт', () => {
  const group = (name: string, extra: Partial<PaletteData> = {}) => build(actions(), extra).filter((c) => c.group === name);

  it('гэр, идэвхтэй агент бүр тохиргооноос орж ирнэ', () => {
    expect(group('Гэр').map((c) => c.label)).toEqual(cfg.departments.map((d) => d.building));
    expect(group('Агент')).toHaveLength(cfg.agents.filter((a) => a.status === 'active').length);
  });

  it('одоо нээлттэй байгаа хуудас гарахгүй', () => {
    const ids = group('Хуудас', { page: 'git' }).map((c) => c.id);
    expect(ids).toHaveLength(pages.length - 1);
    expect(ids).not.toContain('page-git');
  });

  it('«Нууц товчоо» унтраалттай хотод тэр хуудас алга', () => {
    const ids = (tovchoo: boolean) => pagesOf({ tovchoo }).map((p) => p.id);
    expect(ids(true)).toContain('tovchoo');
    expect(ids(false)).not.toContain('tovchoo');
  });

  it('даалгаврын тоо хязгаартай, зөвхөн эхний мөр нь харагдана', () => {
    const list = group('Даалгавар');
    expect(list).toHaveLength(PALETTE_TASKS);
    expect(list[6]).toMatchObject({ label: '#7 ажил 7', hint: 'дууссан' });
  });

  it('команд бүр өөрийн үйлдлийг дуудна', () => {
    const act = actions();
    const list = build(act);
    const run = (query: string) => search(query, list)[0]!.run();
    run(cfg.agents.find((a) => a.id === 'security-repository-auditor')!.mnName!);
    expect(act.pickAgent).toHaveBeenCalledWith('security-repository-auditor');
    run('Харуулын гэр');
    expect(act.openGer).toHaveBeenCalledWith('security');
    run('тохиргоо');
    expect(act.openPage).toHaveBeenCalledWith('settings');
    run('#7');
    expect(act.openTask).toHaveBeenCalledWith(7);
    run('зарлиг бичих');
    expect(act.compose).toHaveBeenCalledOnce();
  });
});
