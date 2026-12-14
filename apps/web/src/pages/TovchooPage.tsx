/* «Монголын нууц товчоо»: хотын ганц түүх. Зүйлийн дугаар (#tovchoo/§147) тухайн хэсэг дээр нь нээгдэнэ. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { get } from '../api/client.js';
import type { BookFile, BookHit, Note } from '../api/types.js';
import { Laws } from '../panels/Laws.js';
import { go, toHash } from '../state/route.js';
import { useCity } from '../state/useCity.js';
import { useOrder } from '../state/useOrder.js';
import { NoteText } from '../ui/NoteText.js';
import { clip, plain } from '../ui/format.js';
import { covers, sectionOf } from '../ui/sections.js';

const SKILL = 'nuuts-tovchoo';
/** Хотын тухай хэсэг эхэнд, дараа нь дэвтрүүд, эцэст нь толь, хүмүүс зэрэг туслах хэсгүүд */
const rank = (path: string) => (path === 'hot.md' ? 0 : path.includes('/') ? 1 : 2);

export function TovchooPage({ arg }: { arg: string | null }) {
  const { city, agents } = useCity();
  const { prepare } = useOrder();
  const [files, setFiles] = useState<BookFile[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<BookHit[] | null>(null);
  const [error, setError] = useState('');
  const article = useRef<HTMLElement>(null);

  const section = sectionOf(arg);
  const scribe = agents.find((a) => a.status === 'active' && a.skills.includes(SKILL));

  useEffect(() => { get<{ files: BookFile[] }>('tovchoo').then((b) => setFiles(b.files)).catch((e: Error) => setError(e.message)); }, []);

  const first = files.find((f) => rank(f.path) === 0) ?? files[0];
  const file = section === null ? arg ?? first?.path ?? null : null;
  useEffect(() => {
    if (!file && section === null) return;
    const ctl = new AbortController();
    const load = async () => {
      setError('');
      const found = section === null ? null : (await get<BookHit[]>(`tovchoo/search?q=${encodeURIComponent(`§${section}`)}`, ctl.signal))[0];
      const path = file ?? found?.file;
      if (!path) throw new Error(`§${section} зүйлийг энэ санд товчлоогүй байна.`);
      setNote(await get<Note>(`tovchoo/read?path=${encodeURIComponent(path)}`, ctl.signal));
    };
    load().catch((e: Error) => { if (!ctl.signal.aborted) setError(e.message); });
    return () => ctl.abort();
  }, [file, section]);

  /* Зүйлийн дугаараар ирсэн бол тэр хэсгийн гарчиг руу гүйж, түр тодруулна */
  useEffect(() => {
    if (!note || section === null) return;
    const heading = [...article.current?.querySelectorAll('.md-h') ?? []].find((h) => covers(h.textContent ?? '', section));
    if (!heading) return;
    heading.scrollIntoView({ block: 'start' });
    heading.classList.add('hit');
    return () => heading.classList.remove('hit');
  }, [note, section]);

  const search = async (e: FormEvent) => {
    e.preventDefault();
    const text = query.trim();
    const n = /^§?\s*(\d{1,3})$/.exec(text)?.[1];
    if (n && sectionOf(`§${n}`)) { setHits(null); go('tovchoo', `§${n}`); return; }
    if (!text) { setHits(null); return; }
    try { setHits(await get<BookHit[]>(`tovchoo/search?q=${encodeURIComponent(text)}`)); } catch (err) { setError((err as Error).message); }
  };

  return (
    <>
      <h1>Нууц товчоо</h1>
      <p className="page-sub">
        Хотын ганц түүх. 1240 оны орчим бичигдсэн номын 12 дэвтэр, 282 зүйлийг өөрийн үгээр товчилсон сан.
        Гэр, агентын нэр, хотын дүрэм эндээс гаралтай.
      </p>

      <form className="searchbar" onSubmit={search}>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Утгаар эсвэл дугаараар: өртөө, §147" aria-label="Нууц товчооноос хайх" />
        <button className="btn">Хайх</button>
        {scribe && <button type="button" className="btn btn-ghost" onClick={() => prepare({ agentId: scribe.id, title: query.trim() })}>Асуулт өгөх: {scribe.mnName ?? scribe.name}</button>}
      </form>
      {hits && (
        <section className="board" aria-label="Хайлтын дүн">
          {!hits.length && <p>Олдсонгүй. Өөр үгээр хайгаарай.</p>}
          {hits.map((h) => (
            <p key={h.file + h.title}>
              <a href={toHash('tovchoo', h.refs[0] ? `§${h.refs[0][0]}` : h.file)} onClick={() => setHits(null)}>{h.title}</a><br />
              {clip(plain(h.text).replace(/\s+/g, ' '), 180)}
            </p>
          ))}
        </section>
      )}

      {city.laws.length > 0 && (
        <details className="board how">
          <summary><h2>Хотын дүрэм</h2></summary>
          <Laws />
        </details>
      )}

      {error && <p className="err" role="alert">{error}</p>}
      <div className="reader">
        <nav className="board" aria-label="Номын хэсгүүд">
          {[...files].sort((a, b) => rank(a.path) - rank(b.path)).map((f) => (
            <button key={f.path} aria-current={f.path === note?.path || undefined} onClick={() => go('tovchoo', f.path)}>{f.title}</button>
          ))}
        </nav>
        <article className="board" ref={article}>{note && <NoteText text={note.content} />}</article>
      </div>
    </>
  );
}
