/* Бүх гэр, агентын танилцуулга ба агент яаж ажилладаг тухай */
import { useState } from 'react';
import { AgentCard } from '../agents/AgentCard.js';
import type { Agent } from '../api/types.js';
import { read, useStored } from '../state/stored.js';
import { useCity } from '../state/useCity.js';
import { SectionLinks } from '../ui/SectionLinks.js';
import { norm } from '../ui/command-palette.js';

export function AgentsPage() {
  const { city, departments, agents, agentOf } = useCity();
  const [query, setQuery] = useState('');
  const [, remember] = useStored('how-open', true);
  const auditor = agentOf(city.auditor)?.mnName ?? 'Нягтлагч';

  const steps = [
    ['Зарлиг', 'Та юу хийлгэхээ энгийн үгээр бичнэ.'],
    ['Чиглүүлэлт', 'Хот үгийг нь хараад тохирох агентыг сонгоно.'],
    ['Судалгаа', 'Агент ажлын файлуудыг зөвхөн уншина.'],
    ['Төлөвлөгөө', 'Файл өөрчлөх бол аль файлд юу хийхээ бичээд зогсоно.'],
    ['Манаа', `${auditor} төлөвлөгөөг шалгана.`],
    ['Таны үг', 'Зөвшөөрвөл үргэлжилнэ. Татгалзвал юу ч өөрчлөгдөхгүй.'],
    ['Хэрэгжүүлэлт', 'Зөвхөн өөрийн хавтсанд, төлөвлөсөн файлаа бичнэ.'],
    ['Бүртгэл', 'Бодит өөрчлөлтийг тулгаж, Хөх дэвтэрт бичнэ.'],
  ];

  const words = norm(query).split(' ').filter(Boolean);
  const matches = (a: Agent, ger: string) => {
    const text = norm([a.mnName, a.name, a.role, a.duty, a.result, ger].join(' '));
    return words.every((w) => text.includes(w));
  };
  const groups = departments
    .map((dept) => ({ dept, list: agents.filter((a) => a.department === dept.id && matches(a, `${dept.building} ${dept.nameMn}`)) }))
    .filter((g) => g.list.length > 0);

  return (
    <>
      <h1>Агентууд</h1>
      <p className="page-sub">{departments.length} гэр · {agents.length} агент</p>

      <details className="board how" open={read('how-open', true)} onToggle={(e) => remember(e.currentTarget.open)}>
        <summary><h2>Агент яаж ажилладаг вэ</h2></summary>
        <ol className="steps wide">{steps.map(([title, text]) => <li key={title}><b>{title}</b><span>{text}</span></li>)}</ol>
      </details>

      <input className="filter" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Нэр, ажил, үгээр хайх…" aria-label="Агент хайх" />
      {groups.length === 0 && <p className="note" role="status">«{query}» гэсэн агент олдсонгүй. Өөр үгээр хайгаарай.</p>}

      {groups.map(({ dept, list }) => (
        <section className="board" key={dept.id} style={{ ['--dept' as string]: dept.color }} aria-labelledby={`g-${dept.id}`}>
          <h2 id={`g-${dept.id}`}><i className="swatch" aria-hidden="true" />{dept.building} <span>{dept.nameMn} · {list.length} агент</span></h2>
          <p>{dept.duty}</p>
          <div className="agents">{list.map((a) => <AgentCard key={a.id} agent={a} />)}</div>
          {dept.origin && <p className="note">{dept.origin.text} <SectionLinks sections={dept.origin.sections} /></p>}
        </section>
      ))}
    </>
  );
}
