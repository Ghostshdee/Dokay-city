import type { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { dataDir } from './paths.js';

const { DatabaseSync: Database } = createRequire(import.meta.url)('node:sqlite') as {
  DatabaseSync: new (path: string) => DatabaseSync;
};

export type TaskStatus =
  | 'BACKLOG' | 'READY' | 'IN_PROGRESS' | 'WAITING'
  | 'REVIEW' | 'APPROVAL' | 'DONE' | 'FAILED' | 'CANCELLED' | 'REJECTED';

export type Task = {
  id: number;
  title: string;
  department: string;
  agent_id: string;
  status: TaskStatus;
  project: string | null;
  routing_reason: string;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  output: string | null;
  error: string | null;

  attempt: number;
  cost_usd: number | null;
  archived: number;

  plan: string | null;

  applied: string | null;

  parent_id: number | null;

  relay_from: number | null;

  model?: string | null;

  engine?: 'claude' | 'codex' | 'demo' | null;

  relay_dept?: string | null;
};

export type TaskEvent = {
  id: number; task_id: number; at: string; kind: string; payload: string;
};

import { AsyncLocalStorage } from 'node:async_hooks';

export const databases = new AsyncLocalStorage<DatabaseSync>();
let fallback: DatabaseSync;
const current = () => databases.getStore() ?? fallback;

export function openDb(file?: string) {
  if (!file) fs.mkdirSync(dataDir(), { recursive: true });
  const db = fallback = new Database(file ?? path.join(dataDir(), 'city.db'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      department TEXT NOT NULL,
      agent_id TEXT NOT NULL,
      status TEXT NOT NULL,
      project TEXT,
      routing_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      started_at TEXT,
      finished_at TEXT,
      output TEXT,
      error TEXT,
      attempt INTEGER NOT NULL DEFAULT 1,
      cost_usd REAL,
      archived INTEGER NOT NULL DEFAULT 0,
      plan TEXT,
      applied TEXT,
      parent_id INTEGER,
      relay_from INTEGER,
      model TEXT,
      engine TEXT
    );
    CREATE TABLE IF NOT EXISTS task_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      at TEXT NOT NULL,
      kind TEXT NOT NULL,
      payload TEXT NOT NULL,
      FOREIGN KEY (task_id) REFERENCES tasks(id)
    );
    CREATE INDEX IF NOT EXISTS idx_events_task ON task_events(task_id);
    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const cols = new Set(
    (db.prepare('PRAGMA table_info(tasks)').all() as unknown as { name: string }[]).map((c) => c.name)
  );
  if (!cols.has('attempt')) db.exec('ALTER TABLE tasks ADD COLUMN attempt INTEGER NOT NULL DEFAULT 1');
  if (!cols.has('cost_usd')) db.exec('ALTER TABLE tasks ADD COLUMN cost_usd REAL');
  if (!cols.has('archived')) db.exec('ALTER TABLE tasks ADD COLUMN archived INTEGER NOT NULL DEFAULT 0');
  if (!cols.has('plan')) db.exec('ALTER TABLE tasks ADD COLUMN plan TEXT');
  if (!cols.has('applied')) db.exec('ALTER TABLE tasks ADD COLUMN applied TEXT');
  if (!cols.has('parent_id')) db.exec('ALTER TABLE tasks ADD COLUMN parent_id INTEGER');
  if (!cols.has('relay_from')) db.exec('ALTER TABLE tasks ADD COLUMN relay_from INTEGER');
  if (!cols.has('model')) db.exec('ALTER TABLE tasks ADD COLUMN model TEXT');
  if (!cols.has('engine')) db.exec('ALTER TABLE tasks ADD COLUMN engine TEXT');

  db.prepare(
    `UPDATE tasks SET status = 'FAILED', finished_at = ?,
     error = 'сервер зогссон, дахин асахад ажил тасарсан — «Дахин» дарж ажиллуулна уу'
     WHERE status IN ('IN_PROGRESS', 'READY')`
  ).run(now());

  return db;
}

const now = () => new Date().toISOString();

export function createTask(t: {
  title: string; department: string; agentId: string; project?: string; reason: string;
  parentId?: number; relayFrom?: number;

  model?: string;
}): Task {
  const stmt = current().prepare(
    `INSERT INTO tasks (title, department, agent_id, status, project, routing_reason, created_at, parent_id, relay_from, model)
     VALUES (?, ?, ?, 'READY', ?, ?, ?, ?, ?, ?)`
  );
  const info = stmt.run(
    t.title, t.department, t.agentId, t.project ?? null, t.reason, now(), t.parentId ?? null,
    t.relayFrom ?? null, t.model ?? null
  );
  return getTask(Number(info.lastInsertRowid))!;
}

export function childTasks(parentId: number): Task[] {
  return current().prepare('SELECT * FROM tasks WHERE parent_id = ? ORDER BY id')
    .all(parentId) as unknown as Task[];
}

export function getTask(id: number): Task | null {
  return (current().prepare('SELECT * FROM tasks WHERE id = ?').get(id) as Task | undefined) ?? null;
}

export function listTasks(limit = 50, includeArchived = false): Task[] {
  const where = includeArchived ? 'WHERE t.parent_id IS NULL' : 'WHERE t.archived = 0 AND t.parent_id IS NULL';
  return current().prepare(
    `SELECT t.*, s.department AS relay_dept FROM tasks t LEFT JOIN tasks s ON s.id = t.relay_from
     ${where} ORDER BY t.id DESC LIMIT ?`
  ).all(limit) as unknown as Task[];
}

export function relayedFrom(id: number): Task[] {
  return current().prepare('SELECT * FROM tasks WHERE relay_from = ? ORDER BY id').all(id) as unknown as Task[];
}

export function retryTask(id: number): Task | null {
  const task = getTask(id);
  if (!task) return null;
  if (task.status === 'IN_PROGRESS') return task;
  current().prepare(
    `UPDATE tasks SET status = 'READY', attempt = attempt + 1,
     started_at = NULL, finished_at = NULL, output = NULL, error = NULL,
     plan = NULL, applied = NULL WHERE id = ?`
  ).run(id);
  addEvent(id, 'task.retry', { attempt: task.attempt + 1 });
  return getTask(id);
}

export function archiveTask(id: number, archived = true) {
  if (!getTask(id)) return null;
  current().prepare('UPDATE tasks SET archived = ? WHERE id = ?').run(archived ? 1 : 0, id);
  addEvent(id, archived ? 'task.archived' : 'task.unarchived', null);
  return getTask(id);
}

export function setStatus(id: number, status: TaskStatus, patch: Partial<Task> = {}) {
  const fields: string[] = ['status = ?'];
  const values: unknown[] = [status];
  if (status === 'IN_PROGRESS') { fields.push('started_at = ?'); values.push(now()); }
  if (status === 'DONE' || status === 'FAILED' || status === 'CANCELLED' || status === 'REJECTED') {
    fields.push('finished_at = ?'); values.push(now());
  }
  for (const [k, v] of Object.entries(patch)) { fields.push(`${k} = ?`); values.push(v as never); }
  values.push(id);
  current().prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`).run(...(values as never[]));
}

export type Spend = { today: number; total: number; tasks: number };

export function totalCost(a: number | null | undefined, b: number | null | undefined): number | null {
  return a == null && b == null ? null : (a ?? 0) + (b ?? 0);
}

export function spend(): Spend {
  if (!current()?.isOpen) return { today:0,total:0,tasks:0 };
  const notParent = 'NOT EXISTS (SELECT 1 FROM tasks c WHERE c.parent_id = t.id)';
  const sum = (where: string, ...args: unknown[]) =>
    (current().prepare(`SELECT COALESCE(SUM(t.cost_usd), 0) AS s FROM tasks t WHERE ${notParent} ${where}`)
      .get(...(args as never[])) as { s: number }).s;
  const today = new Date().toISOString().slice(0, 10);
  const done = (current().prepare('SELECT COUNT(*) AS n FROM tasks WHERE cost_usd IS NOT NULL')
    .get() as { n: number }).n;
  return {
    today: sum('AND substr(t.created_at, 1, 10) = ?', today),
    total: sum(''),
    tasks: done,
  };
}

export function costByDepartment(fromIso: string, toIso: string): { id: string; usd: number; tasks: number }[] {
  if (!current()?.isOpen) return [];
  return current().prepare(
    `SELECT t.department AS id, COUNT(*) AS tasks, SUM(t.cost_usd) AS usd FROM tasks t
     WHERE t.cost_usd IS NOT NULL AND t.created_at >= ? AND t.created_at < ?
       AND NOT EXISTS (SELECT 1 FROM tasks c WHERE c.parent_id = t.id)
     GROUP BY t.department ORDER BY usd DESC, t.department`
  ).all(fromIso, toIso) as unknown as { id: string; usd: number; tasks: number }[];
}

export type SavedLimits = { info: unknown; updatedAt: string } | null;

export function saveLimits(info: unknown) {
  current().prepare(
    `INSERT INTO app_state (key, value, updated_at) VALUES ('limits', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(JSON.stringify(info), now());
}

export function getLimits(): SavedLimits {
  const row = current().prepare("SELECT value, updated_at FROM app_state WHERE key = 'limits'")
    .get() as { value: string; updated_at: string } | undefined;
  if (!row) return null;
  try {
    return { info: JSON.parse(row.value), updatedAt: row.updated_at };
  } catch {
    return null;
  }
}

export function addEvent(taskId: number, kind: string, payload: unknown) {
  current().prepare('INSERT INTO task_events (task_id, at, kind, payload) VALUES (?, ?, ?, ?)')
    .run(taskId, now(), kind, JSON.stringify(payload ?? null));
}

type LiveStep = { id: number; title: string; agent_id: string; started_at: string | null; payload: string | null; at: string | null; steps: number };

export function liveSteps(): LiveStep[] {
  return current().prepare(
    `SELECT t.id, t.title, t.agent_id, t.started_at,
       (SELECT e.payload FROM task_events e WHERE e.task_id = t.id AND e.kind = 'tool' ORDER BY e.id DESC LIMIT 1) AS payload,
       (SELECT e.at FROM task_events e WHERE e.task_id = t.id AND e.kind = 'tool' ORDER BY e.id DESC LIMIT 1) AS at,
       (SELECT COUNT(*) FROM task_events e WHERE e.task_id = t.id AND e.kind = 'tool') AS steps
     FROM tasks t WHERE t.status = 'IN_PROGRESS'`
  ).all() as unknown as LiveStep[];
}

export function listEvents(taskId: number): TaskEvent[] {
  return current().prepare('SELECT * FROM task_events WHERE task_id = ? ORDER BY id').all(taskId) as unknown as TaskEvent[];
}
