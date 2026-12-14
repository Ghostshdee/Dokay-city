import type { FastifyInstance } from 'fastify';
import { type Context } from '../core/context.js';
import { districts, heartOf } from '../core/config.js';
import { spend, getLimits, listTasks, liveSteps } from '../core/db.js';
import { formState } from '../city/units.js';
import { departmentBoard } from '../city/department.js';
import { readFinance } from '../city/finance.js';
import { gitBoard, projectDirs, repoStateCached } from '../integrations/git.js';
import { skillBoard } from '../integrations/skills.js';
import { getCodexLimits } from '../integrations/codex-limits.js';
import { getCodexActivity } from '../integrations/codex-activity.js';
import { readPower } from '../integrations/battery.js';
import { projectDirFor, readChatCached } from '../integrations/claude-chat.js';
import { readActivity } from '../integrations/claude-activity.js';
import fs from 'node:fs';
import { relative } from '../core/config-check.js';

export function info(app: FastifyInstance, ctx: Context) {
  const { city, cfg, access, drivers, skills, busyAgents } = ctx;
  const { name, tagline, owner, commander, younger, auditor } = city;
  const { write, web, autoApply, maxParallel } = city.policy;
  const policy = { write, web, autoApply, maxParallel };
  const { claudeChat, codexActivity, usageProbe, battery } = city.integrations;
  const integrations = { claudeChat, codexActivity, usageProbe, battery };
  const { departments, agents, routing } = cfg;
  const disabled = { enabled: false };
  app.get('/api/config', async () => ({
    city: {
      name, tagline, engine: drivers.status.mode, policy, auditor, integrations, laws: city.laws, tovchoo: !!city.tovchoo,
      owner: { title: owner.title, portrait: owner.portrait && relative(owner.portrait) ? owner.portrait : null },
      commander: { name: commander.name, title: commander.title },
      younger: { name: younger.name, title: younger.title },
    },
    departments, agents, routing,
  }));
  app.post('/api/engine',async (req,reply) => {
    const mode = (req.body as { mode?: unknown })?.mode;
    if (mode !== 'demo' && mode !== 'auto' && mode !== 'claude' && mode !== 'codex') {
      return reply.code(400).send({ error: 'Хөдөлгүүрийн горимоо шалгана уу.' });
    }
    if (mode === 'auto' ? !drivers.claude && !drivers.codex : mode !== 'demo' && !drivers[mode]) {
      const name = mode === 'auto' ? 'Claude Code, Codex хоёрын аль нь ч' : mode === 'claude' ? 'Claude Code' : 'Codex';
      return reply.code(409).send({ error: name + ' олдсонгүй. Суулгаад хотыг дахин асаана уу.' });
    }
    drivers.change(mode);
    return drivers.status;
  });
  app.get('/api/health', async () => ({
    ok: true, version: '0.1.0', engine: drivers.status,
    demo: { workspace: city.workspace === 'starter', engine: drivers.status.mode === 'demo' }, policy,
    departments: departments.length, agents: agents.length,
    activeAgents: agents.filter(a => a.status === 'active').length,
    busyAgents: busyAgents().length, spend: spend(), limits: getLimits(),
    notesExists: access.allowed(city.notes.folder) && fs.existsSync(access.resolve(city.notes.folder)),
    codexLimits: integrations.codexActivity ? getCodexLimits() : disabled,
    younger: integrations.codexActivity ? getCodexActivity() : disabled,
    usageProbe: { enabled: integrations.usageProbe && !!drivers.claude && ['claude','auto'].includes(drivers.status.mode) },
    writeAgents: agents.filter(a => a.status === 'active' && access.roots(a).length).length,
  }));
  const deptOf = (id: string) => agents.find(a => a.id === id)?.department ?? null;
  app.get('/api/commander/chat', async () => integrations.claudeChat ? readChatCached(projectDirFor(access.root)) : disabled);
  app.get('/api/commander/activity', async () => integrations.claudeChat ? readActivity(projectDirFor(access.root),deptOf) : disabled);
  app.get('/api/power', async () => integrations.battery ? readPower() : disabled);
  app.get('/api/finance', async () => ({
    file: city.folders.finance + '/' + cfg.finance.files.ledger,
    ...readFinance({ folder: access.resolve(city.folders.finance), config: cfg.finance, access }),
  }));
  app.get('/api/settings', async () => {
    const folder = (label: string, path: string) =>
      ({ label, path, exists: access.allowed(path) && fs.existsSync(access.resolve(path)) });
    return {
      workspace: { path: access.root, starter: city.workspace === 'starter' },
      folders: [
        folder('Төсөл', city.folders.projects), folder('Тэмдэглэл', city.notes.folder),
        folder('Санхүү', city.folders.finance), folder('Агентын гаралт', city.folders.outputs),
      ],
      forbidden: city.forbidden,
      commands: Object.entries(city.commands).map(([id, c]) => ({ id, note: c.note, enabled: c.enabled !== false })),
    };
  });
  app.get('/api/git', async () => gitBoard(city,access));
  app.get('/api/skills', async () => skillBoard(agents,skills.map(s => ({ ...s, file: '' }))));

  app.get('/api/live', async () => ({
    live: liveSteps().map((r) => {
      let tool: string | null = null;
      let detail: string | null = null;
      try {
        const p = r.payload ? (JSON.parse(r.payload) as { tool?: string; detail?: string }) : null;
        tool = p?.tool ?? null;
        detail = p?.detail ?? null;
      } catch {  }
      return { id: r.id, title: r.title, agentId: r.agent_id, tool, detail, at: r.at, steps: r.steps, startedAt: r.started_at };
    }),
  }));

  app.get('/api/units', async () => {
    const state = formState(
      cfg.agents.filter((a) => a.department !== heartOf(cfg.departments)?.id),
      districts(cfg.departments)
    );
    const heart = heartOf(cfg.departments);
    return {
      ...state,
      heart: heart
        ? { department: heart, scribes: cfg.agents.filter((a) => a.department === heart.id) }
        : null,

      maxParallel: city.policy.maxParallel,
    };
  });

  app.get('/api/departments/:id', async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const dept = cfg.departments.find((d) => d.id === id);
    if (!dept) return reply.code(404).send({ error: 'Хэлтэс олдсонгүй' });
    const repos = await Promise.all(
      projectDirs(dept.projects ?? [],access).map(dir => repoStateCached(dir,15000,Date.now(),access)));
    return departmentBoard(dept, cfg.agents, listTasks(200, true), skills, busyAgents(), repos, city, access, drivers);
  });
}
