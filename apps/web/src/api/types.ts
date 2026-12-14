/* Серверийн хариунуудын хэлбэр. Талбар нэмэхдээ apps/server/src/routes/ дахь эх рүү нь тулгана. */
import type { Scene } from '../ger/ger-front.js';

/* ── Хотын тохиргоо: GET /api/config ── */

/** «Нууц товчоо»-ны эх: өөрийн үгээр бичсэн утга ба зүйлийн дугаарууд («147» эсвэл «232–234») */
export type Origin = { text: string; sections: string[] };

export type Department = {
  id: string; name: string; nameMn: string; building: string;
  duty: string; color: string; look: string;
  does?: string[];
  doesNot?: { text: string; to: string | null }[];
  examples?: string[];
  origin?: Origin;
  isHeart?: boolean;
  cityPosition?: { x: number; y: number };
  scene?: Scene;
};

export type Agent = {
  id: string; name: string; mnName?: string; role?: string;
  department: string; status: 'active' | 'planned';
  duty?: string; result?: string;
  origin?: Origin & { kind: 'person' | 'office' | 'word' };
  model: string; tool?: string; skills: string[];
  permissions: { write: boolean; web?: boolean; writePaths?: string[]; runCommands?: string[] };
};

export type Law = { text: string; origin: string; sections: string[] };
export type EngineMode = 'demo' | 'auto' | 'claude' | 'codex';
export type Policy = { write: boolean; web: boolean; autoApply: boolean; maxParallel: number };
export type Integration = 'claudeChat' | 'codexActivity' | 'usageProbe' | 'battery';

export type CityInfo = {
  name: string; tagline: string;
  policy: Policy;
  auditor: string | null;
  integrations: Record<Integration, boolean>;
  laws: Law[];
  tovchoo: boolean;
  owner: { title: string; portrait: string | null };
  commander: { name: string; title: string };
  younger: { name: string; title: string };
};
export type Config = { city: CityInfo; departments: Department[]; agents: Agent[] };

/* ── Байдал: GET /api/health ── */

export type Off = { enabled: false };
export type Engine = { mode: EngineMode; claude: { found: boolean }; codex: { found: boolean } };
export type LimitWindow = { utilization: number; resetsAt: number };
export type Limits = {
  info: { unifiedWindows?: { five_hour?: LimitWindow; seven_day?: LimitWindow } };
  updatedAt: string; plan?: string | null;
};
export type Health = {
  engine: Engine;
  demo: { workspace: boolean; engine: boolean };
  spend: { today: number; total: number; tasks: number };
  limits: Limits | null;
  codexLimits: Limits | Off | null;
  younger: { state: 'working' | 'idle' | 'unknown'; updatedAt: string } | Off | null;
  notesExists: boolean;
};
export type Power = { present: boolean; percent: number | null; plugged: boolean; charging: boolean; minutesLeft: number | null; at: string };
export type ChatLine = { role: 'khan' | 'zarligch'; text: string; at: string };
export type Activity = {
  state: 'idle' | 'thinking' | 'working' | 'dispatching';
  label: string;
  dispatches: { to: string; dept: string; label: string; at: string }[];
};

/* ── Даалгавар ── */

export type Task = {
  id: number; title: string; department: string; agent_id: string;
  status: string; created_at: string; started_at: string | null; finished_at: string | null;
  output: string | null; error: string | null; routing_reason: string;
  attempt: number; cost_usd: number | null; archived: number;
  plan: string | null;
  engine: 'demo' | 'claude' | 'codex' | null;
  /** Өмнөх өртөөний гэр */
  relay_dept?: string | null;
  /** Аравтын гишүүний дэд даалгавар бол ерөнхий даалгаврынх нь дугаар */
  parent_id?: number | null;
};
export type PlannedChange = { path: string; action: 'edit' | 'create' | 'delete'; why: string };
export type Plan = { summary: string; changes: PlannedChange[] };
export type TaskEvent = { id: number; at: string; kind: string; payload: unknown };
export type RelayLink = { id: number; status: string; department: string; agentId: string; title: string };
export type TaskDetail = {
  task: Task;
  events: TaskEvent[];
  summary: { tools: Record<string, number>; durationMs: number | null; running: boolean };
  plan: Plan | null;
  /** Бичиж болохгүй замууд — байвал зөвшөөрөх товч идэвхгүй */
  forbidden: string[];
  applied: { changed: string[]; unexpected: string[] } | null;
  relay: { chain: RelayLink[]; next: RelayLink[]; block: string | null };
  /** Аравтын гишүүн бүрийн дэд даалгавар */
  members: RelayLink[];
};
/** Ажиллах үеийн урсгалын мөрүүд */
export type StreamEvent = { /** Аравтын аль гишүүнийх вэ */ agent?: string } & (
  | { kind: 'state'; state: string }
  | { kind: 'text'; text: string }
  | { kind: 'tool'; tool: string; detail?: string }
  | { kind: 'result'; ok: boolean; text: string; costUsd?: number; turns?: number }
  | { kind: 'error'; message: string }
  | { kind: 'cancelled' }
  | { kind: 'approval'; plan: Plan; forbidden: string[] }
  | { kind: 'audit'; stage: 'plan' | 'diff'; verdict: string; reason: string; auditTask: number }
  | { kind: 'done' }
);

/* ── Хуудсуудын өгөгдөл ── */

export type Repo = {
  name: string; dir: string; branch: string; dirty: number;
  ahead: number | null; localOnly: boolean; lastCommit: string | null; lastDate: string | null;
};
export type Mirror = { name: string; source: string; mirror: string; stale: string[]; extra: string[]; ok: boolean };
export type GitBoard = { repos: Repo[]; mirrors: Mirror[] };

export type DeptBoard = { stats: { total: number; done: number; costUsd: number } };

export type Aravt = {
  id: string; name: string; index: number; department: string;
  leader: string | null; members: string[]; ready: number; full: boolean;
};
export type Units = {
  myangat: { name: string; aravts: number; zuuts: number; agents: number; ready: number };
  aravts: Aravt[];
  heart: { department: Department; scribes: Agent[] } | null;
};

export type Skill = { name: string; description: string; source: 'personal' | 'plugin'; plugin: string | null };
export type SkillBoard = {
  total: number;
  linked: { skill: Skill; agents: string[] }[];
  missing: { name: string; agents: string[] }[];
  unused: Skill[];
};

export type NotesStatus = { exists: boolean; current: string | null; todoOpen: number; todoDone: number; notes: number; reports: number };
export type NoteMeta = { path: string; name: string; dir: string; mtime: string; size: number };
export type Note = { path: string; content: string; mtime: string };
export type BookFile = { path: string; title: string };
export type BookHit = { file: string; title: string; text: string; refs: [number, number][] };

export type Settings = {
  workspace: { path: string; starter: boolean };
  folders: { label: string; path: string; exists: boolean }[];
  forbidden: string[];
  commands: { id: string; note: string; enabled: boolean }[];
};
