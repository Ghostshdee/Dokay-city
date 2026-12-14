import type { FastifyInstance } from 'fastify';
import { type Context, readPlan } from '../core/context.js';
import { withModel } from '../core/config.js';
import { getTask, childTasks, setStatus } from '../core/db.js';
import { runTeam } from '../flow/team.js';
import { runPlan, type Send } from '../flow/run.js';
import { apply, applyDir } from '../flow/apply.js';
import { audit } from '../flow/audit.js';

export function runs(app: FastifyInstance, ctx: Context) {
  for (const stage of ['run','apply','audit','aravt-run']) {
    app.post('/api/tasks/:id/' + stage,async (req,reply) => {
      const id = Number((req.params as { id: string }).id);
      const task = getTask(id);
      if (!task) return reply.code(404).send({ error: 'Даалгавар олдсонгүй' });
      const base = ctx.agentOf(task.agent_id);
      const members = childTasks(id);
      const approval = stage === 'audit' || stage === 'apply';
      if (!base || base.status !== 'active' || task.archived || task.parent_id || ctx.running.has(id) ||
          task.status !== (approval ? 'APPROVAL' : 'READY') || !!members.length !== (stage === 'aravt-run') ||
          members.some(t => t.archived || t.status !== 'READY' || ctx.agentOf(t.agent_id)?.status !== 'active')) {
        return reply.code(409).send({ error: 'Энэ төлөвт ажлыг эхлүүлэх боломжгүй' });
      }
      const agent = withModel(base,task.model);
      const plan = readPlan(task);
      if (approval && !plan) return reply.code(409).send({ error: 'Төлөвлөгөө алга' });
      if (stage === 'apply' && !applyDir({ ctx, agent },plan!)) {
        return reply.code(403).send({ error: 'Зөвшөөрсөн хавтас доторх файлуудыг сонгоно уу' });
      }
      reply.hijack();
      reply.raw.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' });
      const send: Send = ev => {
        if (!reply.raw.destroyed) reply.raw.write('data: ' + JSON.stringify(ev) + '\n\n');
      };
      const beat = setInterval(() => { if (!reply.raw.destroyed) reply.raw.write(': ping\n\n'); },30000);
      try {
        await ctx.slots.track(id,async signal => {
          const job = { mode: ctx.drivers.status.mode, ctx, task, agent, signal, send };
          if (stage === 'aravt-run') return runTeam(job);
          if (stage === 'apply') { await apply(job,plan!,'хүн'); return; }
          const pending = stage === 'run' ? await runPlan(job) : plan;
          if (pending && !signal.aborted && ctx.city.auditor) await audit(job,pending);
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Ажил тасарлаа';
        setStatus(id,'FAILED',{ error: message });
        send({ kind: 'error', message });
      } finally {
        clearInterval(beat);
        send({ kind: 'done' });
        reply.raw.end();
      }
    });
  }
}
