import { buildApp } from './app.js';
import { ports } from './core/api-guard.js';

try {
  const app = buildApp();
  const [port] = ports();
  const stop = () => { void app.close(); };
  process.once('SIGINT',stop);
  process.once('SIGTERM',stop);
  const address = await app.listen({ host: '127.0.0.1', port });
  console.log('Докай хотын сервер аслаа — ' + address);
} catch (err) {
  console.error((err as NodeJS.ErrnoException).code === 'EADDRINUSE'
    ? 'Серверийн порт эзлэгдсэн байна. DOKAY_PORT утгыг солино уу.'
    : err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
