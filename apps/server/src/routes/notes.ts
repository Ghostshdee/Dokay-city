import type { FastifyInstance } from 'fastify';
import { type Context } from '../core/context.js';
import { listNotes, readNote } from '../notes/browse.js';
import { search } from '../notes/tovchoo.js';
import { notesStatus } from '../notes/status.js';
export function notes(app: FastifyInstance, ctx: Context) {
  const { access, city } = ctx;
  const { book } = ctx;
  const disabled = { enabled: false };
  app.get('/api/tovchoo',async () => book ? { enabled:true,files:book.files() } : disabled);
  app.get('/api/tovchoo/read',async (req,reply) => {
    if (!book) return disabled;
    const p = (req.query as { path?: string }).path;
    const note = typeof p === 'string' && book.read(p);
    return note || reply.code(404).send({ error:'Номын хэсэг олдсонгүй' });
  });
  app.get('/api/tovchoo/search',async req => {
    if (!book) return disabled;
    const q = (req.query as { q?: string }).q;
    return search(book.chunks(),typeof q === 'string' ? q.slice(0,500) : '');
  });
  const root = access.resolve(city.notes.folder);
  app.get('/api/notes', async () => notesStatus(city.notes,access));
  app.get('/api/notes/list', async () => ({ notes: listNotes(root,access) }));
  app.get('/api/notes/read', async (req,reply) => {
    const p = (req.query as { path?: string }).path;
    const note = typeof p === 'string' && readNote(root,p,access);
    if (!note) return reply.code(404).send({ error: 'Тэмдэглэл олдсонгүй' });
    return note;
  });
}
