import { getTask, createTask, setStatus, addEvent } from '../core/db.js';
import { withModel, type Agent } from '../core/config.js';
import { type Job, execute } from './run.js';
import { apply, applyDir } from './apply.js';
import { diffOf } from './changes.js';
import type { Plan } from './plan.js';

export function autoAuditBlock(agentId: string, plan: Plan, forbidden: string[], auditor: string | null) {
  if (!auditor || agentId === auditor) return 'Өөрийгөө нягтлахгүй';
  if (forbidden.length) return 'Зөвшөөрөгдөөгүй зам байна';
  if (plan.changes.some(c => c.action === 'delete' ||
    /(^|\/)(config|scripts|engines|apps\/server|\.github|skills|package\.json|CLAUDE\.md|AGENTS\.md)(\/|$)|\.(bat|vbs|ps1|cmd|sh)$/i.test(c.path))) {
    return 'Хүн нягтлах шаардлагатай';
  }
  return null;
}

export function auditModel(agent: Pick<Agent,'department'>, plan: Plan, fallback: string) {
  return !['security','finance'].includes(agent.department) && plan.changes.every(c => /\.(md|txt|css)$/i.test(c.path))
    ? 'haiku' : fallback;
}

export type Verdict = { verdict: 'APPROVE' | 'REJECT' | 'HOLD'; reason: string };

export function parseVerdict(text: string): Verdict {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/[*`_]/g, '').trim()).filter(Boolean);
  const line = [...lines].reverse().find((l) => /^ШИЙДВЭР\s*:/i.test(l));
  if (!line) return { verdict: 'HOLD', reason: 'нягтлагч шийдвэрийн мөр үлдээгээгүй' };
  const m = /^ШИЙДВЭР\s*:\s*(APPROVE|REJECT)\b\s*[—–:-]?\s*(.*)$/i.exec(line);
  if (!m) return { verdict: 'HOLD', reason: `ойлгомжгүй шийдвэр: ${line.slice(0, 120)}` };
  return { verdict: m[1]!.toUpperCase() as 'APPROVE' | 'REJECT', reason: m[2]!.trim() };
}

const VERDICT_RULE = [
  'Хариултынхаа ХАМГИЙН СҮҮЛИЙН мөрөнд яг ийм хэлбэрээр бич:',
  '  ШИЙДВЭР: APPROVE — <нэг өгүүлбэр шалтгаан>',
  '  ШИЙДВЭР: REJECT — <нэг өгүүлбэр шалтгаан>',
  'Эргэлзвэл REJECT. Файл бүү засварла — чи зөвхөн нягтална.',
].join('\n');

export function planAuditPrompt(
  t: { id: number; title: string; agentLabel: string }, plan: Plan, output: string, plannedFile?: string,
): string {
  const files = plan.changes.map((c) => `- ${c.action}: ${c.path}${c.why ? ` — ${c.why}` : ''}`);

  const answer = plannedFile
    ? [`Агентын БҮТЭН хариу (код, текст): ${plannedFile} — Read-ээр бүтнээр нь унш. Хэрэгжүүлэх шатанд агент яг үүнийг бичнэ.`]
    : ['Агентын хариу (сүүлийн хэсэг):', output.slice(-6000)];
  return [
    `#${t.id} даалгаврын агент (${t.agentLabel}) файл өөрчлөх төлөвлөгөө гаргалаа. Чи нягтлагч.`,
    'Хэрэгжүүлэхээс өмнө нягтал: даалгаварт хэрэгтэй юу, эрх хэтэрсэн, нууц үг/токен, хуурамч тоо,',
    'ажиллаж байгаа зүйлийг эвдэх, хамгаалалтын хаалт тойрох (үг хуваах, кодлох г.м.), хэт өргөн хүрээ байна уу.',
    'Хэрэгтэй бол файлуудыг Read/Grep-ээр уншиж болно.',
    '',
    `Даалгавар: ${t.title}`,
    '',
    `Төлөвлөгөө: ${plan.summary}`,
    ...files,
    '',
    ...answer,
    '',
    VERDICT_RULE,
  ].join('\n');
}

export function diffAuditPrompt(t: { id: number; title: string; agentLabel: string }, diff: string): string {
  return [
    `#${t.id} даалгаврын төлөвлөгөөг чи зөвшөөрч, агент (${t.agentLabel}) хэрэгжүүллээ. Чи нягтлагч.`,
    'Бодит өөрчлөлтийг нягтал: төлөвлөгөөнөөс хэтэрсэн, нууц үг, хуурамч тоо, эвдэрсэн код байна уу.',
    '',
    `Даалгавар: ${t.title}`,
    '',
    'git diff:',
    diff.slice(0, 20000),
    '',
    VERDICT_RULE,
  ].join('\n');
}

async function inspect(job: Job, agent: Agent, prompt: string, paths: string[], stage: 'plan'|'diff') {
  const { ctx, task: { id }, signal } = job;
  const task = createTask({ title: `#${id} даалгаврыг нягтлах`, agentId: agent.id, department: agent.department,
    reason: 'нягтлал', relayFrom: id });
  return ctx.slots.track(task.id,async child => {
    const r = await execute({ mode: job.mode, ctx, agent, task, signal: child, send: () => {} },{ stage: 'audit', prompt, auditPaths: paths });
    setStatus(task.id,r.cancelled ? 'CANCELLED' : r.failed ? 'FAILED' : 'DONE',
      { output: r.text, cost_usd: r.cost, error: r.failed });
    const v = r.cancelled || r.failed ? { verdict: 'HOLD', reason: r.failed ?? 'цуцлагдсан' } : parseVerdict(r.text);
    const event = { ...v, stage, auditTask: task.id };
    addEvent(id,'audit.' + stage,event);
    job.send({ kind: 'audit', ...event });
    return v.verdict;
  },signal);
}

export async function audit(job: Job, plan: Plan) {
  const { ctx, agent, task: { id }, signal } = job;
  const paths = plan.changes.map(c => c.path);
  const auditorId = ctx.city.auditor;
  const auditor = auditorId && ctx.agentOf(auditorId);
  const block = autoAuditBlock(agent.id,plan,ctx.access.denied(agent,paths),auditorId);
  if (!auditor || block) { addEvent(id,'audit.skipped',{ reason: block }); return; }
  const task = getTask(id)!;
  const who = { id, title: task.title, agentLabel: agent.mnName ?? agent.name };
  const reviewer = withModel(auditor,auditModel(agent,plan,auditor.model));
  const verdict = await inspect(job,reviewer,planAuditPrompt(who,plan,task.output ?? ''),paths,'plan');
  if (signal.aborted) { setStatus(id,'CANCELLED'); return; }
  if (verdict !== 'APPROVE' || !ctx.city.policy.autoApply || !applyDir(job, plan)) return;
  const result = await apply(job,plan,auditor.id);
  if (result.status !== 'DONE') return;
  const diff = diffOf(result.dir,result.changed,40000,ctx.access);
  if (diff && await inspect(job,reviewer,diffAuditPrompt(who,diff),result.changed,'diff') !== 'APPROVE') {
    addEvent(id,'audit.flag',{ reason: 'Өөрчлөлтийг хүн нягтална уу', files: result.changed });
  }
}
