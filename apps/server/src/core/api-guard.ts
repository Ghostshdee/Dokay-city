import type { FastifyInstance } from 'fastify';

export const ports = () => [Number(process.env.DOKAY_PORT ?? 4319), Number(process.env.DOKAY_WEB_PORT ?? 3000)] as const;

export function guard(app: FastifyInstance) {
  const hosts = ports().flatMap(port => ['127.0.0.1','localhost','[::1]'].map(h => h + ':' + port));
  const origins = hosts.filter(h => !h.startsWith('[')).map(h => 'http://' + h);
  app.addHook('onRequest', async (req, reply) => {
    reply.raw.setHeader('X-Frame-Options','DENY');
    reply.raw.setHeader('Content-Security-Policy',"frame-ancestors 'none'");
    reply.raw.setHeader('X-Content-Type-Options','nosniff');
    reply.raw.setHeader('Referrer-Policy','same-origin');
    const h = req.headers;
    const body = !!h['transfer-encoding'] || Number(h['content-length'] ?? 0) > 0;
    if (!hosts.includes(h.host?.toLowerCase() ?? '') ||
      (req.method === 'POST' && (h['x-dokay-city'] !== '1' ||
        (h.origin !== undefined && !origins.includes(h.origin)) ||
        (body && h['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json')))) {
      return reply.code(403).send({ error: 'Хост, эх үүсвэр эсвэл хүсэлтийн толгой зөвшөөрөгдөөгүй байна' });
    }
  });
}
