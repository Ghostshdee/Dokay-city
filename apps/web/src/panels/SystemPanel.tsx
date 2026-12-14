/* Хотын ерөнхий байдал. Юм сонгоогүй үед нүүр хуудасны баруун талд байна. */
import { AgentBadge } from '../agents/PixelAgent.js';
import { agentCounts } from '../agents/agent-counts.js';
import { toHash } from '../state/route.js';
import { enabled, useCity } from '../state/useCity.js';
import { useOrder } from '../state/useOrder.js';
import { ENGINE_MN } from '../state/engine.js';
import { usd, when } from '../ui/format.js';
import { LimitBar } from './LimitBar.js';

export function SystemPanel() {
  const { city, departments, agents, jobs, health, deptOf } = useCity();
  const { prepare } = useOrder();
  const counts = agentCounts(agents, jobs);
  const limits = city.integrations.usageProbe ? health?.limits : null;
  const codex = enabled(health?.codexLimits);
  const ready = agents.filter((a) => a.status === 'active').sort((a, b) => Number(jobs.has(b.id)) - Number(jobs.has(a.id)));

  const rows: [string, string][] = [
    ['Хөдөлгүүр', health ? ENGINE_MN[health.engine.mode] : '…'],
    ['Гэр', String(departments.length)],
    ['Бэлэн агент', String(counts.ready)],
    ['Ажиллаж байгаа', String(counts.working)],
  ];
  if (health?.spend.total) rows.push(['Өнөөдрийн зардал', usd(health.spend.today)], ['Нийт зардал', usd(health.spend.total)]);

  return (
    <section className="system" aria-labelledby="system-h">
      <h2 id="system-h">Хотын байдал</h2>
      <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p><a className="link" href={toHash('agents')}>Агент яаж ажилладаг вэ?</a></p>

      {limits && (
        <>
          <h3>Claude-ийн хязгаар</h3>
          <LimitBar name="5 цагийн цонх" window={limits.info.unifiedWindows?.five_hour} />
          <LimitBar name="7 хоног" window={limits.info.unifiedWindows?.seven_day} />
          <p className="note">Шинэчилсэн: {when(limits.updatedAt)}</p>
        </>
      )}
      {codex && (
        <>
          <h3>Codex-ийн хязгаар</h3>
          <LimitBar name="5 цагийн цонх" window={codex.info.unifiedWindows?.five_hour} />
          <LimitBar name="7 хоног" window={codex.info.unifiedWindows?.seven_day} />
          <p className="note">Шинэчилсэн: {when(codex.updatedAt)}</p>
        </>
      )}

      <h3>Агентууд <span>{ready.length}</span></h3>
      <div className="rail-agents">
        {ready.map((a) => {
          const dept = deptOf(a.department);
          const job = jobs.get(a.id);
          return (
            <button key={a.id} onClick={() => prepare({ agentId: a.id })} className={job ? 'busy' : undefined} title={`${dept?.building}. Энэ агентад зарлиг өгөх`}>
              <AgentBadge look={dept?.look} color={dept?.color ?? '#8CA394'} state={job ? (job.wait ? 'APPROVAL' : 'WORKING') : 'IDLE'} size={15} />
              <span><b>{a.mnName ?? a.name}</b> {a.role ?? a.name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
