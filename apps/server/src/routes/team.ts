import type { FastifyInstance } from 'fastify';
import { type Context } from '../core/context.js';
import { districts, heartOf } from '../core/config.js';
import { createTask, addEvent } from '../core/db.js';
import { formState, leaderFirst, readyMembers } from '../city/units.js';

export function team(app: FastifyInstance, ctx: Context) {
  const { cfg } = ctx;
  app.post('/api/aravts/:id/task', async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const body = req.body as { title?: string };
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    if (title.length > 8000) return reply.code(400).send({ error: '8000 тэмдэгтээс хэтэрсэн байна' });
    if (!title) return reply.code(400).send({ error: 'Даалгаврын тайлбар хоосон байна' });

    const state = formState(
      cfg.agents.filter((a) => a.department !== heartOf(cfg.departments)?.id),
      districts(cfg.departments)
    );
    const aravt = state.aravts.find((a) => a.id === id);
    if (!aravt) return reply.code(404).send({ error: 'Аравт олдсонгүй' });

    const members = leaderFirst(aravt, readyMembers(aravt, cfg.agents));
    if (!members.length) return reply.code(409).send({ error: 'Энэ аравтад ажиллах гишүүн алга' });

    const parent = createTask({
      title,
      department: aravt.department,
      agentId: aravt.leader ?? members[0]!.id,
      reason: `${aravt.name} — ${members.length} гишүүн`,
    });
    addEvent(parent.id, 'aravt.formed', {
      aravt: aravt.id, leader: aravt.leader, members: members.map((m) => m.id),
    });

    for (const m of members) {
      const child = createTask({
        title, department: m.department, agentId: m.id,
        reason: `${aravt.name}-ын гишүүн`, parentId: parent.id,
      });
      addEvent(child.id, 'task.created', { agent: m.id, reason: 'аравтын даалгавар' });
    }
    return { task: parent, members: members.map((m) => ({ id: m.id, name: m.name })) };
  });
}
