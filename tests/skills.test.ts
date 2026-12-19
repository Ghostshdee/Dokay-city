import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { discoverSkills, parseSkill, realSkills, skillBoard } from '../apps/server/src/integrations/skills.js';
import { loadConfig } from '../apps/server/src/core/config.js';
import type { Agent } from '../apps/server/src/core/config.js';

const cfg = loadConfig();
const base = cfg.agents.find((a) => a.id === 'full-stack-engineer')!;
const withSkills = (skills: string[]): Agent => ({ ...base, id: 'туршилт', skills });

function skillFile(dir: string, name: string, description = 'тайлбар') {
  fs.mkdirSync(path.join(dir, name), { recursive: true });
  fs.writeFileSync(
    path.join(dir, name, 'SKILL.md'),
    `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${name}\n`
  );
}

function fakeHome(home = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-'))): string {
  skillFile(path.join(home, 'skills'), 'veb-suuri-shalgalt', 'Вэб хуудасны суурь шалгалт');
  skillFile(path.join(home, 'skills'), 'systematic-debugging');

  const plug = path.join(home, 'plugins', 'cache', 'knowledge-work-plugins', 'engineering', '1.2.0', 'skills');
  skillFile(plug, 'debug');
  skillFile(plug, 'code-review');

  const trash = path.join(home, 'plugins', '.trash', 'хуучин', 'skills');
  skillFile(trash, 'устгасан-skill');
  return home;
}

describe('SKILL.md задлах', () => {
  it('нэр, тайлбарыг frontmatter-аас авна', () => {
    const md = '---\nname: жишээ\ndescription: Юу хийдэг вэ\n---\n\n# Гарчиг';
    expect(parseSkill(md)).toEqual({ name: 'жишээ', description: 'Юу хийдэг вэ' });
  });

  it('frontmatter-гүй файлыг skill гэж үзэхгүй', () => {
    expect(parseSkill('# Зүгээр нэг тэмдэглэл')).toBeNull();
  });

  it('нэргүй frontmatter-ыг хүлээж авахгүй', () => {
    expect(parseSkill('---\ndescription: нэргүй\n---')).toBeNull();
  });

  it('хашилттай утгыг цэвэрлэнэ', () => {
    expect(parseSkill('---\nname: "хашилттай"\n---')!.name).toBe('хашилттай');
  });
});

describe('skill олох', () => {
  const found = discoverSkills(fakeHome());
  const names = found.map((s) => s.name);

  it('хувийн ур чадварыг л олно', () => {
    expect(names).toContain('veb-suuri-shalgalt');
    expect(names).not.toContain('debug');
  });

  it('.trash доторхыг огт тоохгүй', () => {
    expect(names).not.toContain('устгасан-skill');
  });

  it('эх сурвалжийг нь зөв тэмдэглэнэ', () => {
    expect(found.find((s) => s.name === 'veb-suuri-shalgalt')!.source).toBe('personal');
  });

  it('нэрээр эрэмбэлэгдэнэ', () => {
    expect(names).toEqual([...names].sort());
  });

  it('skill байхгүй байшинд ч унахгүй', () => {
    expect(discoverSkills(path.join(os.tmpdir(), 'байхгүй-байшин'))).toEqual([]);
  });

  it('дээд хавтас нь холбоосоор дамжсан ч олно (macOS-ийн /var, Windows-ийн богино нэр)', () => {
    const real = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-real-'));
    fakeHome(path.join(real, '.claude'));
    const link = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skill-link-')), 'дээд');
    fs.symlinkSync(real, link, 'junction');
    expect(discoverSkills(path.join(link, '.claude')).map((s) => s.name)).toContain('veb-suuri-shalgalt');
  });

  it('skills хавтас өөрөө холбоос бол уншихгүй', () => {
    const elsewhere = fakeHome();
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-'));
    fs.symlinkSync(path.join(elsewhere, 'skills'), path.join(home, 'skills'), 'junction');
    expect(discoverSkills(home)).toEqual([]);
  });
});

describe('агент ↔ skill тулгалт', () => {
  const skills = discoverSkills(fakeHome());

  it('файлтай skill холбогдоно, хэн ашиглахыг заана', () => {
    const board = skillBoard([withSkills(['systematic-debugging'])], skills);
    expect(board.linked).toHaveLength(1);
    expect(board.linked[0]!.agents).toEqual(['туршилт']);
  });

  it('файлгүй skill-ийг дутуу гэж жагсаана', () => {
    const board = skillBoard([withSkills(['хийсвэр-skill'])], skills);
    expect(board.missing.map((m) => m.name)).toEqual(['хийсвэр-skill']);
    expect(board.linked).toHaveLength(0);
  });

  it('нэг skill-ийг хэд хэдэн агент ашиглавал бүгдийг нь харуулна', () => {
    const board = skillBoard(
      [withSkills(['systematic-debugging']), { ...withSkills(['systematic-debugging']), id: 'хоёрдугаар' }],
      skills
    );
    expect(board.linked[0]!.agents).toEqual(['туршилт', 'хоёрдугаар']);
  });

  it('хэн ч ашиглахгүй skill-ийг тусад нь жагсаана', () => {
    const board = skillBoard([withSkills(['systematic-debugging'])], skills);
    expect(board.unused.map((s) => s.name)).toContain('veb-suuri-shalgalt');
    expect(board.unused.map((s) => s.name)).not.toContain('debug');
  });

  it('агент байхгүй skill-ийг claude руу дуудахгүй', () => {
    const agent = withSkills(['systematic-debugging', 'хийсвэр-skill']);
    expect(realSkills(agent, skills)).toEqual(['systematic-debugging']);
  });
});

describe('жинхэнэ тохиргоо', () => {
  it('агент бүрийн skill нэр давхардаагүй', () => {
    for (const a of cfg.agents) {
      expect(new Set(a.skills).size).toBe(a.skills.length);
    }
  });
});
