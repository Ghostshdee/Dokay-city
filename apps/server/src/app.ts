import Fastify from 'fastify';
import { loadConfig } from './core/config.js';
import { context } from './core/context.js';
import { prepareWorkspace } from './core/paths.js';
import { openDb, databases, getLimits, saveLimits } from './core/db.js';
import { guard } from './core/api-guard.js';
import { createProber } from './integrations/usage-probe.js';
import { info } from './routes/info.js';
import { tasks } from './routes/tasks.js';
import { runs } from './routes/runs.js';
import { notes } from './routes/notes.js';
import { team } from './routes/team.js';

export function buildApp() {
  const cfg = loadConfig();
  prepareWorkspace(cfg.city);
  const db = openDb();
  const ctx = context(cfg,db);
  const app = Fastify({ logger: false });
  app.addHook('onRequest', (_req, _reply, next) => databases.run(db, next));
  guard(app);
  info(app,ctx);
  tasks(app,ctx);
  notes(app,ctx);
  team(app,ctx);
  runs(app,ctx);

  const cli = ctx.drivers.claude;
  let closed = false;
  if (cli && cfg.city.integrations.usageProbe) {
    const probe = createProber({ command: cli.command, args: cli.args, slots: ctx.slots, enabled: true,
      get: getLimits, save: value => { if (!closed) saveLimits(value); }, log: console.log });
    app.addHook('onListen', async () => {
      const tick = () => {
        if (['auto','claude'].includes(ctx.drivers.status.mode)) databases.run(db, () => probe.seen());
      };
      const timer = setInterval(tick, 60000);
      timer.unref();
      app.server.once('close', () => clearInterval(timer));
    });
  }
  app.addHook('preClose', async () => {
    closed = true;
    for (const ctrl of ctx.running.values()) ctrl.abort();
  });
  app.addHook('onClose', async () => { db.close(); });
  return app;
}
