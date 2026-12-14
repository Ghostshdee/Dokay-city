import path from 'node:path';
import { addEvent, getTask, saveLimits, setStatus, type Task } from '../core/db.js';
import type { Agent } from '../core/config.js';
import type { Context } from '../core/context.js';
import { runAgent, type RunOptions } from '../engines/index.js';
import { stageFiles } from '../engines/staging.js';
import { realSkills, skillFiles } from '../integrations/skills.js';
import { relayPrompt } from './relay.js';
import { parsePlan } from './plan.js';

export type Send = (event: Record<string, unknown>) => void;
export type Job = { mode?: Context['city']['engine']; ctx: Context; agent: Agent; task: Task; signal: AbortSignal; send: Send };
type Options = Pick<RunOptions, 'maxTurns'|'auditPaths'|'write'> & { stage: NonNullable<RunOptions['stage']>; prompt: string; beforeWrite?: () => void };

export async function execute(job: Job, options: Options) {
  const { ctx, task, signal, agent, send } = job;
  const { slots, access, drivers, city, skills } = ctx;
  const selected = drivers.select(agent,job.mode);
  const id = task.id;
  const out = { text: '', failed: null as string | null, cost: null as number | null, cancelled: false };
  try {
    await slots.use(async () => {
      const { stage, write, auditPaths = [] } = options;
      if (write && (access.denied(agent,auditPaths).length || !access.allowed(write.dir,'write'))) {
        throw new Error('Бичих замын эрх өөрчлөгдсөн байна');
      }
      if (write) options.beforeWrite?.();
      setStatus(id, 'IN_PROGRESS', { engine: selected.engine });
      addEvent(id, 'task.started', { agent: agent.id, stage, model: selected.model, engine: selected.engine, attempt: task.attempt });
      const dir = access.resolve(path.join(city.folders.outputs,agent.id));
      const staging = (selected.engine === 'codex' || (selected.engine === 'claude' && write)) && selected.bin ? stageFiles(access,agent,write?.dir) : null;
      let result = false;
      try {
        for await (const ev of runAgent({
          ...options, agent, selected, signal, city, access, taskId: id, cwd: staging?.cwd,
          writeDir: access.writable(agent, dir) ? dir : undefined,
          chunks: selected.engine === 'demo' && agent.permissions.read && agent.skills.includes('nuuts-tovchoo')
            ? ctx.book?.chunks() : undefined,
          departments: ctx.cfg.departments,
          skills: realSkills(agent,skills), skillFiles: skillFiles(agent,skills),
        })) {
          addEvent(id, ev.kind, ev);
          if (ev.kind === 'limit') saveLimits(ev.info);
          if (ev.kind === 'result') {
            result = true;
            out.text = ev.text;
            out.cost = ev.costUsd ?? null;
            if (!ev.ok) out.failed = ev.text || 'Хөдөлгүүр алдаа мэдээллээ';
          }
          if (ev.kind === 'error') out.failed = ev.message;
          send(ev);
        }
        if (!signal.aborted && !out.failed) {
          if (!result) throw new Error('Хөдөлгүүр хариу өгөлгүй зогслоо');
          if (write) staging?.publish(auditPaths);
        }
      } finally { staging?.dispose(); }
    }, signal);
  } catch (err) {
    if (!signal.aborted) {
      out.failed = err instanceof Error ? err.message : String(err);
      send({ kind: 'error', message: out.failed });
    }
  }
  out.cancelled = signal.aborted;
  return out;
}

function promptOf(task: Task, ctx: Context) {
  const src = task.relay_from && getTask(task.relay_from);
  if (!src || !src.output) return task.title;
  return relayPrompt({ id: src.id, title: src.title, output: src.output,
    agentLabel: ctx.agentOf(src.agent_id)?.mnName ?? src.agent_id },task.title);
}

export async function runPlan(job: Job) {
  const { agent, task, ctx, send } = job;
  const r = await execute(job, { stage: 'plan', prompt: promptOf(task,ctx) });
  const history = getTask(task.id)?.engine === 'demo' && agent.skills.includes('nuuts-tovchoo');
  const plan = !history && !r.cancelled && !r.failed && ctx.access.roots(agent).length ? parsePlan(r.text) : null;
  setStatus(task.id, r.cancelled ? 'CANCELLED' : r.failed ? 'FAILED' : plan ? 'APPROVAL' : 'DONE',
    { output: r.text, error: r.failed, cost_usd: r.cost, plan: plan ? JSON.stringify(plan) : null });
  if (plan) {
    const forbidden = ctx.access.denied(agent,plan.changes.map(c => c.path));
    addEvent(task.id,'task.approval',{ changes: plan.changes.length, forbidden });
    send({ kind: 'approval', plan, forbidden });
  }
  return plan;
}
