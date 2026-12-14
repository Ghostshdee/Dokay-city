import fs from 'node:fs';
import path from 'node:path';
import { configDir } from './paths.js';
import { validate } from './config-check.js';

export type Department = {
  id: string; name: string; nameMn: string; building: string;
  duty: string; color: string; look: string; grid: [number, number];
  does?: string[]; doesNot?: { text: string; to: string | null }[];
  examples?: string[]; origin?: { text: string; sections: string[] };

  cityPosition?: { x: number; y: number };

  projects?: string[];

  isHeart?: boolean;

  scene?: { image: string; frame: { x: number; y: number; w: number; h: number }; items?: string[] };
};

export const CHEAP_MODELS = ['haiku'];


export function withModel<T extends { model: string }>(agent: T, model?: string | null): T {
  return model && model !== agent.model && CHEAP_MODELS.includes(model) ? { ...agent, model } : agent;
}

export type Agent = {
  id: string; name: string; department: string; seat: number;

  mnName?: string;

  role?: string; duty?: string; result?: string;
  origin?: { kind: 'person' | 'office' | 'word'; text: string; sections: string[] };
  status: 'active' | 'planned';
  model: string;

  engine?: 'claude' | 'codex';
  codexModel?: string;
  codexEffort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';

  effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  skills: string[];
  tool?: string;
  permissions: {
    read: boolean;
    write: boolean;
    deploy: boolean;

    writePaths?: string[];

    runCommands?: string[];

    web?: boolean;
  };

  routingKeywords: string[];
};

export type RoutingRule = { match: string[]; department: string; agent: string; project?: string };
export type Routing = { defaultDepartment: string; rules: RoutingRule[]; note?: string };

export const districts = (departments: Department[]) => departments.filter((d) => !d.isHeart);

export const heartOf = (departments: Department[]) => departments.find((d) => d.isHeart) ?? null;

export type City = {
  name: string; tagline: string;
  owner: { title: string; portrait: string | null };
  commander: { name: string; title: string };
  younger: { name: string; title: string };
  workspace: string;
  folders: { projects: string; finance: string; outputs: string };
  notes: { folder: string; current: string; todo: string; reports: string };
  forbidden: string[];
  mirrors: { name: string; source: string; mirror: string }[];
  engine: 'demo' | 'auto' | 'claude' | 'codex';
  engines: { claude: { command: string }; codex: { command: string; model: string | null; effort: string } };
  policy: { write: boolean; web: boolean; autoApply: boolean; maxParallel: number };
  auditor: string | null;
  commands: Record<string, { run: string[]; cwd: string; enabled?: boolean; note: string }>;
  skills: { folders: string[]; claudeHome: boolean };
  laws: { text: string; origin: string; sections: string[] }[];
  tovchoo: string | null;
  integrations: { claudeChat: boolean; codexActivity: boolean; usageProbe: boolean; battery: boolean };
};

export type FinanceConfig = {
  subscriptions: { name: string; usdPerMonth: number; since: string; note?: string }[];
  note: string; currency: string; months: number;
  files: { ledger: string; budget: string };
};

export type Config = { city: City; departments: Department[]; agents: Agent[]; routing: Routing; finance: FinanceConfig };

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function merge(base: unknown, local: unknown): unknown {
  if (!object(base) || !object(local)) return local;
  return { ...base, ...Object.fromEntries(Object.entries(local).map(([k, v]) => [k, merge(base[k], v)])) };
}

export function loadConfig(dir = configDir()): Config {
  const sources: Record<string, string> = {};
  function read(file: string) {
    try { return JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8').replace(/^\uFEFF/, '')); }
    catch { throw new Error(file + ' файлыг уншиж чадсангүй. Файлын нэр болон JSON бичлэгээ шалгана уу.'); }
  }
  function select(name: string) {
    const file = name + '.json', local = name + '.local.json';
    const override = fs.existsSync(path.join(dir, local));
    sources[name] = override ? local : file;
    if (name === 'city' && override) {
      sources[name] = file + ' / ' + local;
      return merge(read(file), read(local));
    }
    return read(sources[name]!);
  }
  const cfg: Config = { city: select('city'), agents: select('agents')?.agents,
    departments: select('departments')?.departments, routing: select('routing'), finance: select('finance') };
  validate(cfg, sources);
  return cfg;
}
