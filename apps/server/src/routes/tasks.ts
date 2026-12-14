import type { FastifyInstance } from 'fastify';
import { type Context, readPlan } from '../core/context.js';
import { CHEAP_MODELS } from '../core/config.js';
import { listTasks, getTask, listEvents, relayedFrom, retryTask, childTasks, setStatus, archiveTask, createTask, addEvent, type Task } from '../core/db.js';
import { relayBlock, chainOf } from '../flow/relay.js';
import { writeReport } from '../notes/report.js';

export function tasks(app: FastifyInstance, ctx: Context) {
  const { cfg, access, agentOf, busyAgents, running, city, choose } = ctx;
  app.get('/api/tasks', async (req) => {
    const q = req.query as { archived?: string; state?: string };
    const tasks = listTasks(50, q.archived === '1');
    if (q.state !== '1') return tasks;
    return {
      tasks,
      running: [...running.keys()],
      runningAgents: busyAgents(),
    };
  });

  app.get('/api/tasks/:id', async (req,reply) => {
    const id = Number((req.params as { id: string }).id);
    const task = getTask(id);
    if (!task) return reply.code(404).send({ error: 'Даалгавар олдсонгүй' });
    const events = listEvents(id).map((e) => ({ ...e, payload: JSON.parse(e.payload) }));

    const tools: Record<string, number> = {};
    for (const e of events) {
      if (e.kind !== 'tool') continue;
      const name = (e.payload as { tool?: string }).tool ?? 'tool';
      tools[name] = (tools[name] ?? 0) + 1;
    }
    const ms = task.started_at && task.finished_at
      ? new Date(task.finished_at).getTime() - new Date(task.started_at).getTime()
      : null;

    const agent = agentOf(task.agent_id);
    const plan = readPlan(task);
    const forbidden = agent && plan ? access.denied(agent, plan.changes.map((c) => c.path)) : [];

    return {
      task,
      events,
      summary: { tools, durationMs: ms, running: running.has(id) },
      plan,
      forbidden,
      applied: task.applied ? JSON.parse(task.applied) : null,
      canWrite: agent ? access.roots(agent).length > 0 : false,
      members: childTasks(id).map(relayLink),

      relay: {
        chain: chainOf(id, getTask).map(relayLink),
        next: relayedFrom(id).map(relayLink),
        block: relayBlock(task, chainOf(id, getTask).length),
      },
    };
  });

  const nameOf = (id: string) => agentOf(id)?.mnName ?? agentOf(id)?.name ?? id;

  function relayLink(t: Task) {
    const a = agentOf(t.agent_id);
    return {
      id: t.id, status: t.status, department: t.department, agentId: t.agent_id,
      agentLabel: a?.mnName ? `${a.mnName} · ${a.name}` : (a?.name ?? t.agent_id),
      title: t.title,
    };
  }

  app.post('/api/tasks/:id/cancel', async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const ctrl = running.get(id);
    if (!ctrl) return reply.code(409).send({ error: 'Энэ даалгавар ажиллаагүй байна' });
    ctrl.abort();

    return { ok: true };
  });

  app.post('/api/tasks/:id/retry', async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    if (running.has(id)) return reply.code(409).send({ error: 'Одоо ажиллаж байна' });
    const previous = getTask(id);
    if (previous?.archived || previous?.parent_id) return reply.code(409).send({ error: 'Энэ ажлыг дахин эхлүүлэх боломжгүй' });
    const task = retryTask(id);
    const members = childTasks(id);
    for (const member of members) retryTask(member.id);
    if (!task) return reply.code(404).send({ error: 'Даалгавар олдсонгүй' });

    return { task, team: members.length > 0 };
  });

  app.post('/api/tasks/:id/archive', async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const body = (req.body ?? {}) as { archived?: boolean };
    if (running.has(id)) return reply.code(409).send({ error: 'Одоо ажиллаж байна' });
    const task = archiveTask(id, body.archived !== false);
    if (!task) return reply.code(404).send({ error: 'Даалгавар олдсонгүй' });
    return { task };
  });

  app.post('/api/tasks/:id/reject', async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const task = getTask(id);
    if (!task) return reply.code(404).send({ error: 'Даалгавар олдсонгүй' });
    if (task.archived || running.has(id) || task.status !== 'APPROVAL') {
      return reply.code(409).send({ error: 'Зөвшөөрөл хүлээгээгүй даалгавар' });
    }
    setStatus(id, 'REJECTED');
    addEvent(id, 'task.rejected', null);

    return { task: getTask(id) };
  });

  app.post('/api/tasks/:id/report', async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const task = getTask(id);
    if (!task) return reply.code(404).send({ error: 'Даалгавар олдсонгүй' });
    if (task.status === 'IN_PROGRESS' || task.status === 'READY') {
      return reply.code(409).send({ error: 'Дуусаагүй даалгаврын тайлан бичихгүй' });
    }

    if (!city.policy.write) return reply.code(403).send({ error: 'Бичих эрх хаалттай' });
    const events = listEvents(id).map((e) => ({ ...e, payload: JSON.parse(e.payload) }));
    const tools: Record<string, number> = {};
    for (const e of events) {
      if (e.kind !== 'tool') continue;
      const name = (e.payload as { tool?: string }).tool ?? 'tool';
      tools[name] = (tools[name] ?? 0) + 1;
    }
    const durationMs = task.started_at && task.finished_at
      ? new Date(task.finished_at).getTime() - new Date(task.started_at).getTime()
      : null;
    const changed = task.applied ? (JSON.parse(task.applied) as { changed: string[] }).changed : [];

    try {
      const file = writeReport({ task, tools, durationMs, changed },city.notes,access);
      addEvent(id, 'task.report', { file });

      return { file };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return reply.code(500).send({ error: message });
    }
  });

  app.post('/api/tasks', async (req, reply) => {
    const body = req.body as { title?: string; agentId?: string; model?: string };
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    if (title.length > 8000) return reply.code(400).send({ error: 'Даалгавар 8000 тэмдэгтээс хэтрэхгүй.' });
    if (!title) return reply.code(400).send({ error: 'Даалгаврын тайлбар хоосон байна' });

    if (body.model !== undefined && !CHEAP_MODELS.includes(body.model)) {
      return reply.code(400).send({ error: `Зөвшөөрөгдөөгүй загвар: ${body.model} (зөвхөн ${CHEAP_MODELS.join(', ')})` });
    }

    const manual = body.agentId
      ? cfg.agents.find((a) => a.id === body.agentId && a.status === 'active')
      : undefined;
    if (body.agentId && !manual) return reply.code(400).send({ error: 'Ийм идэвхтэй агент алга' });
    const target = manual
      ? { department: manual.department, agent: manual, reason: 'гараар сонгосон' }
      : await choose(title);
    if (!target) return reply.code(500).send({ error: 'Ажиллах агент алга' });

    const task = createTask({
      title,
      department: target.department,
      agentId: target.agent.id,
      project: target.project,
      reason: target.reason,
      model: body.model,
    });
    addEvent(task.id, 'task.created', { agent: target.agent.id, reason: target.reason, ...(body.model ? { model: body.model } : {}) });

    return { task };
  });

  app.post('/api/tasks/:id/relay', async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const body = req.body as { title?: string; agentId?: string };
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    if (title.length > 8000) return reply.code(400).send({ error: 'Даалгавар 8000 тэмдэгтээс хэтрэхгүй.' });
    if (!title) return reply.code(400).send({ error: 'Өртөөний даалгавар хоосон байна' });

    const src = getTask(id);
    const block = relayBlock(src, chainOf(id, getTask).length);
    if (block) return reply.code(409).send({ error: block });

    const manual = body.agentId
      ? cfg.agents.find((a) => a.id === body.agentId && a.status === 'active')
      : undefined;
    if (body.agentId && !manual) return reply.code(400).send({ error: 'Ийм идэвхтэй агент алга' });
    const target = manual
      ? { department: manual.department, agent: manual, reason: 'гараар сонгосон' }
      : await choose(title);
    if (!target) return reply.code(500).send({ error: 'Ажиллах агент алга' });

    const task = createTask({
      title,
      department: target.department,
      agentId: target.agent.id,
      reason: `өртөө #${id} ${nameOf(src!.agent_id)} → ${nameOf(target.agent.id)} (${target.reason})`,
      relayFrom: id,
    });
    addEvent(task.id, 'relay.received', { from: id, agent: src!.agent_id });
    addEvent(id, 'relay.sent', { to: task.id, agent: target.agent.id });

    return { task };
  });
}
