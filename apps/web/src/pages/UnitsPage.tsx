/* Аравт: нэг гэрийн агентууд нэг асуултад зэрэг хариулна */
import { AgentBadge } from '../agents/PixelAgent.js';
import { lookOf } from '../agents/agent-look.js';
import { useCity } from '../state/useCity.js';
import { useOrder } from '../state/useOrder.js';
import { SectionLinks } from '../ui/SectionLinks.js';

export function UnitsPage() {
  const { units, deptOf, agentOf } = useCity();
  const { prepare } = useOrder();
  const nameOf = (id: string) => agentOf(id)?.mnName ?? id;
  const sizes = new Map<string, number>();
  for (const a of units?.aravts ?? []) sizes.set(a.department, (sizes.get(a.department) ?? 0) + 1);

  return (
    <>
      <h1>Аравт</h1>
      <p className="page-sub">
        Аравт бол нэг гэрийн агентууд нэг асуултад зэрэг хариулах арга. Зардал нь гишүүдийн тоогоор өснө.
        Номд: цэргээ арав, зуу, мянгаар зохион байгуулсан <SectionLinks sections={['191']} />.
      </p>
      <div className="aravts">
        {units?.aravts.map((a) => {
          const dept = deptOf(a.department);
          const name = `${dept?.building ?? a.department}${sizes.get(a.department)! > 1 ? `, ${a.name}` : ''}`;
          return (
            <section className="board" key={a.id} style={{ ['--dept' as string]: dept?.color }} aria-labelledby={`a-${a.id}`}>
              <h2 id={`a-${a.id}`}><i className="swatch" aria-hidden="true" />{name}</h2>
              {a.leader && <p>Ноён: <b>{nameOf(a.leader)}</b>. Гишүүдийн хариуг нэгтгэнэ.</p>}
              <ul className="members">
                {a.members.map((id) => {
                  const agent = agentOf(id);
                  return agent && (
                    <li key={id}>
                      <AgentBadge look={dept?.look} color={dept?.color ?? '#8CA394'} detail={lookOf(agent, id === a.leader)} size={26} title={nameOf(id)} />
                      <span><b>{nameOf(id)}</b> {agent.role}</span>
                    </li>
                  );
                })}
              </ul>
              {a.ready > 1 && <button className="btn btn-ghost" onClick={() => prepare({ aravtId: a.id })} aria-label={`${name}: зарлиг өгөх`}>Зарлиг өгөх ({a.ready} агент)</button>}
            </section>
          );
        })}
      </div>
    </>
  );
}
