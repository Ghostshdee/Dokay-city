import type { DatabaseSync } from 'node:sqlite';
import { library } from '../notes/library.js';
import path from 'node:path';
import { accessFor } from './access.js';
import { APP_ROOT } from './paths.js';
import { type Config } from './config.js';
import { getTask, type Task } from './db.js';
import { engines } from '../engines/cli.js';
import { Slots } from '../flow/slots.js';
import type { Plan } from '../flow/plan.js';
import { configuredSkills } from '../integrations/skills.js';
import { isHidden, isInside, real } from './permissions.js';
import { route, routeSmart } from '../city/routing.js';

export const readPlan = (task: Task): Plan | null => task.plan ? JSON.parse(task.plan) : null;
export type Context = ReturnType<typeof context>;

export function context(cfg: Config, db?: DatabaseSync) {
  const city = cfg.city;
  const access = accessFor(city);
  const slots = new Slots(city.policy.maxParallel);
  const { running } = slots;
  const drivers = engines(city,db);
  const safe = (file: string) => {
    try {
      if (isInside(access.root,file)) return access.allowed(file);
      const resolved = real(file);
      return !access.blocked.some(p => isInside(p,resolved)) && !isHidden(resolved,APP_ROOT) && !path.relative(file,resolved);
    } catch { return false; }
  };
  const home = city.skills.claudeHome;
  const skills = configuredSkills(city.skills.folders.map(f => path.resolve(APP_ROOT,f)), home, safe);
  const agentOf = (id: string) => cfg.agents.find(a => a.id === id);
  const busyAgents = () => [...new Set([...running.keys()].map(id => getTask(id)!.agent_id))];
  const choose = (title: string) => {
    const base = route(title,cfg.agents,cfg.routing);
    const cli = drivers.claude;
    if (!base?.fallback || !cli || drivers.select(base.agent).engine !== 'claude') return base;
    return slots.use(() => routeSmart(title,cfg.agents,cfg.routing,{ command: cli.command, commandArgs: cli.args }));
  };
  const book = library(city.tovchoo,access,safe);
  return { book, city, cfg, access, skills, slots, running, agentOf, busyAgents, drivers, safe, choose };
}
