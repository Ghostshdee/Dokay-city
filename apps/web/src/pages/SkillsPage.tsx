/* Ур чадвар: агент ажлаа яаж хийхийг заасан бичмэл заавар */
import { useEffect, useState } from 'react';
import { get } from '../api/client.js';
import type { Skill, SkillBoard } from '../api/types.js';
import { useCity } from '../state/useCity.js';

export function SkillsPage() {
  const { agentOf } = useCity();
  const [board, setBoard] = useState<SkillBoard | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { get<SkillBoard>('skills').then(setBoard).catch((e: Error) => setError(e.message)); }, []);

  const names = (ids: string[]) => ids.map((id) => agentOf(id)?.mnName ?? id).join(', ');
  const from = (s: Skill) => (s.source === 'plugin' ? `нэмэлт: ${s.plugin}` : `skills/${s.name}`);

  return (
    <>
      <h1>Ур чадвар</h1>
      <p className="page-sub">Агент ажлаа яаж хийхийг заасан бичмэл заавар. Файлыг нь засвал агентын ажиллах арга өөрчлөгдөнө.</p>
      {error && <p className="err" role="alert">{error}</p>}
      {board && (
        <>
          <div className="skills">
            {board.linked.map(({ skill, agents }) => (
              <section className="board" key={skill.name}>
                <h2>{skill.name}</h2>
                <p>{skill.description}</p>
                <p className="note">Хэрэглэдэг: <b>{names(agents)}</b><br />Хаана: <code>{from(skill)}</code></p>
              </section>
            ))}
          </div>
          {board.missing.length > 0 && (
            <section className="board">
              <h2>Олдоогүй</h2>
              <p>Агентад бичсэн боловч skills хавтсанд алга.</p>
              <ul className="list">{board.missing.map((m) => <li key={m.name}><code>{m.name}</code>: {names(m.agents)}</li>)}</ul>
            </section>
          )}
          {board.unused.length > 0 && (
            <section className="board">
              <h2>Хэн ч хэрэглээгүй</h2>
              <ul className="list">{board.unused.map((s) => <li key={s.name}><code>{s.name}</code>: {s.description}</li>)}</ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
