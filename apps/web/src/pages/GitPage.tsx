/* Ажлын хавтсан доторх git төслүүд. Хот зөвхөн уншина: commit, push-ийг хүн өөрөө хийнэ. */
import { useCity } from '../state/useCity.js';

export function GitPage() {
  const { git } = useCity();
  return (
    <>
      <h1>Git</h1>
      <p className="page-sub">Ажлын хавтсан доторх git төслүүд. Хот зөвхөн уншина: commit, push-ийг та өөрөө хийнэ.</p>
      {git && !git.repos.length && <p className="board">Ажлын хавтсанд git төсөл алга. Төслийн хавтсандаа <code>git init</code> хийвэл энд гарч ирнэ.</p>}
      <div className="skills">
        {git?.repos.map((r) => (
          <section className="board" key={r.dir}>
            <h2>{r.name}</h2>
            <p>Салбар: <code>{r.branch}</code></p>
            <p className={r.dirty || r.ahead ? 'gold' : undefined}>
              {[
                r.dirty ? `${r.dirty} файл commit хийгээгүй` : 'Бүх өөрчлөлт commit хийгдсэн',
                r.localOnly ? 'зөвхөн энэ компьютерт байгаа' : r.ahead ? `${r.ahead} commit push хийгээгүй` : 'push хийгдсэн',
              ].join(', ')}
            </p>
            {r.lastCommit && <p className="note">Сүүлийн commit: {r.lastCommit}{r.lastDate && ` (${r.lastDate})`}</p>}
          </section>
        ))}
        {git?.mirrors.map((m) => (
          <section className="board" key={m.name}>
            <h2>{m.name}</h2>
            <p>Толь: <code>{m.source}</code> → <code>{m.mirror}</code></p>
            <p className={m.ok ? undefined : 'gold'}>
              {m.ok ? 'Хоёр хавтас ижил байна' : [
                m.stale.length > 0 && `Хуулаагүй: ${m.stale.join(', ')}`,
                m.extra.length > 0 && `Илүү: ${m.extra.join(', ')}`,
              ].filter(Boolean).join('. ')}
            </p>
          </section>
        ))}
      </div>
    </>
  );
}
