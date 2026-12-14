/* Мэдлэг: ажлын хавтасны тэмдэглэлүүд. Зөвхөн уншина; засахдаа өөрийн бичвэр засагчаар нээнэ. */
import { useEffect, useRef, useState } from 'react';
import { get } from '../api/client.js';
import type { Note, NoteMeta } from '../api/types.js';
import { go } from '../state/route.js';
import { useCity } from '../state/useCity.js';
import { NoteText } from '../ui/NoteText.js';
import { resolveWiki } from '../ui/markdown.js';
import { when } from '../ui/format.js';
import { norm } from '../ui/command-palette.js';

export function NotesPage({ path }: { path: string | null }) {
  const { notes: status, reloadNotes } = useCity();
  const [list, setList] = useState<NoteMeta[] | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const view = useRef<HTMLElement>(null);

  useEffect(() => {
    reloadNotes();
    get<{ notes: NoteMeta[] }>('notes/list').then((r) => setList(r.notes)).catch((e: Error) => setError(e.message));
  }, [reloadNotes]);

  /* Нэр хэлээгүй бол «Эхлэх» тэмдэглэл, тийм нэртэй нь байхгүй бол эхнийх нь нээгдэнэ */
  const shown = path ?? (list?.find((n) => n.name === 'Эхлэх') ?? list?.find((n) => !n.dir) ?? list?.[0])?.path ?? null;
  useEffect(() => {
    if (!shown) return;
    const ctl = new AbortController();
    setError('');
    get<Note>(`notes/read?path=${encodeURIComponent(shown)}`, ctl.signal)
      .then((n) => { setNote(n); if (path) view.current?.scrollIntoView({ block: 'nearest' }); })
      .catch((e: Error) => { if (!ctl.signal.aborted) { setNote(null); setError(e.message); } });
    return () => ctl.abort();
  }, [shown, path]);

  const found = (list ?? []).filter((n) => norm(n.path).includes(norm(query)));
  const folders = [...new Set(found.map((n) => n.dir))].sort((a, b) => a.localeCompare(b));
  const resolve = (target: string) => resolveWiki(target, list ?? []);

  return (
    <>
      <h1>Мэдлэг</h1>
      <p className="page-sub">
        Ажлын хавтасны тэмдэглэлүүд. Агентын тайлан ч энд хадгалагдана.
        {status?.exists && ` ${status.notes} тэмдэглэл, ${status.todoOpen} хийх зүйл үлдсэн.`}
      </p>
      {error && <p className="err" role="alert">{error}</p>}
      {list && !list.length && <p className="board">Тэмдэглэл алга. Тэмдэглэлийн хавтсанд <code>.md</code> файл нэмэхэд энд гарна.</p>}
      {!!list?.length && (
        <div className="reader">
          <nav className="board" aria-label="Тэмдэглэлүүд">
            <input type="search" className="filter" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Нэрээр хайх…" aria-label="Тэмдэглэл хайх" />
            {!found.length && <p className="note">«{query}» гэсэн тэмдэглэл олдсонгүй.</p>}
            {folders.map((dir) => (
              <section key={dir}>
                {dir && <h2>{dir}</h2>}
                {found.filter((n) => n.dir === dir).map((n) => (
                  <button key={n.path} aria-current={n.path === shown || undefined} onClick={() => go('notes', n.path)}>{n.name}</button>
                ))}
              </section>
            ))}
          </nav>
          <article className="board" ref={view}>
            {note && note.path === shown && (
              <>
                <h2>{note.path.split('/').at(-1)!.replace(/\.md$/i, '')}</h2>
                <p className="note">Өөрчилсөн: {when(note.mtime)}</p>
                <NoteText
                  text={note.content}
                  wiki={{ has: (t) => resolve(t) !== null, open: (t) => { const to = resolve(t); if (to) go('notes', to); } }}
                />
              </>
            )}
          </article>
        </div>
      )}
    </>
  );
}
