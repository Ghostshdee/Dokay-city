import { setStatus, addEvent, childTasks } from '../core/db.js';
import { execute, type Job } from './run.js';

export type MemberResult = {
  agentId: string;
  agentName: string;
  taskId: number;
  ok: boolean;
  text: string;
  error: string | null;
  costUsd: number | null;
};

export function mergeResults(title: string, results: MemberResult[]): string {
  const ok = results.filter((r) => r.ok);
  const bad = results.filter((r) => !r.ok);
  const cost = results.reduce((s, r) => s + (r.costUsd ?? 0), 0);

  const lines = [
    `# ${title}`,
    '',
    [`${results.length} агент ажиллав`, `${ok.length} амжилттай`, bad.length && `${bad.length} амжилтгүй`, cost && `$${cost.toFixed(4)}`]
      .filter(Boolean).join(' · '),
    '',
  ];

  for (const r of ok) {
    lines.push(`## ${r.agentName}`, '', r.text.trim() || '(хариу хоосон)', '');
  }
  if (bad.length) {
    lines.push('## Амжилтгүй болсон', '');
    for (const r of bad) lines.push(`- **${r.agentName}** — ${r.error ?? 'тодорхойгүй алдаа'}`);
    lines.push('');
  }
  return lines.join('\n');
}

export function teamStatus(results: MemberResult[]): 'DONE' | 'FAILED' {
  return results.some((r) => r.ok) ? 'DONE' : 'FAILED';
}

export async function runTeam(job: Job) {
  const { ctx, task, signal, send } = job;
  const children = childTasks(task.id);
  setStatus(task.id,'IN_PROGRESS');
  addEvent(task.id,'aravt.started',{ members: children.length });
  const results = await Promise.all(children.map(child => ctx.slots.track(child.id,async memberSignal => {
    const agent = ctx.agentOf(child.agent_id)!;
    const r = await execute({ mode: job.mode, ctx, task: child, agent, signal: memberSignal,
      send: event => send({ ...event, agent: agent.id }) },{ stage: 'read', prompt: child.title });
    setStatus(child.id,r.cancelled ? 'CANCELLED' : r.failed ? 'FAILED' : 'DONE',
      { output: r.text, error: r.failed, cost_usd: r.cost });
    return { agentId: agent.id, agentName: agent.mnName ?? agent.name, taskId: child.id, ok: !r.cancelled && !r.failed,
      text: r.text, error: r.cancelled ? 'цуцлагдсан' : r.failed, costUsd: r.cost };
  }, signal)));
  setStatus(task.id, signal.aborted ? 'CANCELLED' : teamStatus(results), {
    output: mergeResults(task.title,results), cost_usd: results.reduce((s,r) => s + (r.costUsd ?? 0),0),
  });
  addEvent(task.id,'aravt.merged',{ ok: results.filter(r => r.ok).length, total: results.length });
}
