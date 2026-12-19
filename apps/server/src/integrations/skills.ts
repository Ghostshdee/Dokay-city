import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Agent } from '../core/config.js';

export type Skill = {
  name: string;
  description: string;

  source: 'personal' | 'plugin';

  plugin: string | null;
  file: string;
};


export function parseSkill(md: string): { name: string; description: string } | null {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(md);
  if (!m) return null;
  const body = m[1]!;
  const field = (key: string) => {
    const re = new RegExp(`^${key}:\\s*(.+)$`, 'm');
    const hit = re.exec(body);
    return hit ? hit[1]!.trim().replace(/^["']|["']$/g, '') : '';
  };
  const name = field('name');
  if (!name) return null;
  return { name, description: field('description') };
}

function read(file: string): { name: string; description: string } | null {
  try {
    return parseSkill(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function fromDir(root: string, source: Skill['source'], plugin: string | null, safe = (_file: string) => true): Skill[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return [];
  }
  const out: Skill[] = [];
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const file = path.join(root, e.name, 'SKILL.md');
    if (!safe(file)) continue;
    const meta = read(file);
    if (meta) out.push({ ...meta, source, plugin, file });
  }
  return out;
}

export function discoverSkills(home: string): Skill[] {
  try {
    // Дээд хавтас холбоос эсвэл богино нэрээр бичигдсэн байж болно (macOS-ийн /var, Windows-ийн RUNNER~1):
    // түүнийг жинхэнэ замд нь буулгана. Харин байшин, skills хавтас өөрөө холбоос бол уншихгүй.
    const root = path.join(fs.realpathSync.native(path.dirname(home)),path.basename(home),'skills');
    if (path.relative(root,fs.realpathSync.native(root))) return [];
    return fromDir(root,'personal',null,file => {
      const st = fs.lstatSync(file,{throwIfNoEntry:false});
      return !!st?.isFile() && st.nlink === 1 && !path.relative(file,fs.realpathSync.native(file));
    }).sort((a,b) => a.name.localeCompare(b.name));
  } catch { return []; }
}

export type SkillLink = { skill: Skill; agents: string[] };
export type SkillGap = { name: string; agents: string[] };

export type SkillBoard = {
  total: number;
  linked: SkillLink[];
  missing: SkillGap[];
  unused: Skill[];
};

export function skillBoard(agents: Agent[], skills: Skill[] = []): SkillBoard {
  const byName = new Map(skills.map((s) => [s.name, s]));
  const users = new Map<string, string[]>();
  for (const a of agents) {
    for (const name of a.skills) {
      users.set(name, [...(users.get(name) ?? []), a.id]);
    }
  }

  const linked: SkillLink[] = [];
  const missing: SkillGap[] = [];
  for (const [name, list] of [...users].sort((a, b) => a[0].localeCompare(b[0]))) {
    const skill = byName.get(name);
    if (skill) linked.push({ skill, agents: list });
    else missing.push({ name, agents: list });
  }

  const unused = skills.filter((s) => !users.has(s.name));
  return { total: skills.length, linked, missing, unused };
}

export function realSkills(agent: Agent, skills: Skill[] = []): string[] {
  const have = new Set(skills.map((s) => s.name));
  return agent.skills.filter((s) => have.has(s));
}

export function skillFiles(agent: Agent, skills: Skill[] = []): string[] {
  const byName = new Map(skills.map((s) => [s.name, s.file]));
  return agent.skills.map((n) => byName.get(n)).filter((f): f is string => Boolean(f));
}

export function configuredSkills(folders: string[], home: boolean, safe: (file: string) => boolean) {
  const files = folders.filter(safe).flatMap(f => fromDir(f, 'personal', null, safe));
  if (home) files.push(...discoverSkills(path.join(process.env.HOME || os.homedir(),'.claude')));
  return [...new Map(files.map(s => [s.name,s])).values()];
}
