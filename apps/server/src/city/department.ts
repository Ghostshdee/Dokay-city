import path from 'node:path';
import type { Agent, Department } from '../core/config.js';
import type { Task } from '../core/db.js';
import { loadConfig } from '../core/config.js';
import { accessFor } from '../core/access.js';
import { engines } from '../engines/cli.js';
import { projectDirs, repoState, type RepoState } from '../integrations/git.js';
import { realSkills, type Skill } from '../integrations/skills.js';

export type DeptAgent = {
  id: string; name: string; status: 'active' | 'planned'; model: string; engine: 'demo' | 'claude' | 'codex';
  mnName: string | null; role?: string; duty?: string; result?: string; origin?: Agent['origin'];

  ready: string[];

  pending: string[];
  canWrite: boolean;
  writePaths: string[];

  busy: boolean;
};

export type DeptStats = {
  total: number; done: number; failed: number; approval: number; rejected: number;
  costUsd: number;
};

export type DeptBoard = {
  department: Department;
  agents: DeptAgent[];
  stats: DeptStats;
  recent: Task[];
  repos: RepoState[];
};

function stats(tasks: Task[]): DeptStats {
  const by = (s: string) => tasks.filter((t) => t.status === s).length;
  return {
    total: tasks.length,
    done: by('DONE'),
    failed: by('FAILED'),
    approval: by('APPROVAL'),
    rejected: by('REJECTED'),
    costUsd: tasks.reduce((sum, t) => sum + (t.cost_usd ?? 0), 0),
  };
}

export function departmentBoard(
  dept: Department, agents: Agent[], tasks: Task[], skills: Skill[], busyIds: string[] = [],
  repos?: (RepoState | null)[], city = loadConfig().city, access = accessFor(city), drivers = engines(city),
): DeptBoard {
  const busyNow = new Set(busyIds);
  const mine = agents.filter((a) => a.department === dept.id);
  const theirs = tasks.filter((t) => t.department === dept.id);

  const list: DeptAgent[] = mine.map((a) => {
    const ready = realSkills(a, skills);
    return {
      id: a.id,
      name: a.name,
      mnName: a.mnName ?? null,
      role: a.role, duty: a.duty, result: a.result, origin: a.origin,
      status: a.status,
      model: drivers.select(a).model, engine: drivers.select(a).engine,
      ready,
      pending: a.skills.filter((s) => !ready.includes(s)),
      canWrite: access.roots(a).length > 0,
      writePaths: access.roots(a).map((p) => path.relative(access.root, p).replace(/\\/g, '/')),
      busy: busyNow.has(a.id),
    };
  });

  const repoList = (repos ?? projectDirs(dept.projects ?? [],access).map(dir => repoState(dir,access)))
    .filter((r): r is RepoState => r !== null);

  return {
    department: dept,
    agents: list,
    stats: stats(theirs),
    recent: theirs.filter((t) => !t.archived).slice(0, 8),
    repos: repoList,
  };
}
