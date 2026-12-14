import fs from 'node:fs';
import path from 'node:path';
import { type Job, execute } from './run.js';
import { getTask, setStatus, addEvent, totalCost } from '../core/db.js';
import { isInside } from '../core/permissions.js';
import { relative as relativePath } from '../core/config-check.js';
import { slash } from '../core/paths.js';
import { dirtyFiles, newlyChanged, unexpected } from './changes.js';
import { applyTurns, planToPrompt, type Plan } from './plan.js';

export function applyDir(job: Pick<Job,'ctx'|'agent'>, plan: Plan) {
  const { agent, ctx: { access } } = job;
  const files = plan.changes.map(c => c.path);
  if (!files.length || !files.every(relativePath) || access.denied(agent,files).length) return null;
  return access.roots(agent).find(r => files.every(f => isInside(r,access.resolve(f)))) ?? access.root;
}

export async function apply(job: Job, plan: Plan, by: string) {
  const { task: { id }, ctx: { access }, signal } = job;
  const task = getTask(id)!;
  const dir = applyDir(job,plan);
  if (!dir || task.archived || task.status !== 'APPROVAL' || signal.aborted) throw new Error('Хэрэгжүүлэх эрх хаалттай байна');
  const planned = plan.changes.map(c => c.path);
  const relative = slash(path.relative(access.root,dir));
  let before: ReturnType<typeof dirtyFiles> | undefined;
  const beforeWrite = () => {
    for (const change of plan.changes) {
      if (change.action === 'delete') throw new Error('Файл устгахыг дэмжихгүй');
      if (change.action === 'create' && fs.existsSync(access.resolve(change.path))) {
        throw new Error('Шинээр үүсгэх файл аль хэдийн байна — ' + change.path);
      }
    }
    before = dirtyFiles(dir,access);
    addEvent(id,'task.approved',{ changes: planned.length, dir: relative, by });
  };
  const prompt = planToPrompt(plan) + '\nОдоогийн хавтас — ' + relative + '\n' + (task.output ?? '');
  const r = await execute(job,{ stage: 'apply', beforeWrite, write: { dir }, prompt, auditPaths: planned, maxTurns: applyTurns(plan) });
  const changed = before ? newlyChanged(before,dirtyFiles(dir,access)) : [];
  const surprise = unexpected(planned,changed);
  const status = r.cancelled ? 'CANCELLED' : r.failed ? 'FAILED' : 'DONE';
  const applied = JSON.stringify({ dir: relative, changed, unexpected: surprise });
  setStatus(id,status,{ applied, output: r.text, error: r.failed, cost_usd: totalCost(task.cost_usd,r.cost) });
  if (surprise.length) addEvent(id,'audit.flag',{ files: surprise, reason: 'Төлөвлөгөөнд ороогүй файл' });
  return { status, changed, dir };
}
