/* Агентын карт: хэн, юу хийдэг, юу гаргаж өгдөг, ямар эрхтэй. Гэрийн самбар, «Агентууд» хуудсанд ижил. */
import type { Agent } from '../api/types.js';
import { useCity } from '../state/useCity.js';
import { useOrder } from '../state/useOrder.js';
import { SectionLinks } from '../ui/SectionLinks.js';
import { TIER_MN, lookOf } from './agent-look.js';
import { originTitle, permissionText } from './agent-text.js';
import { AgentBadge } from './PixelAgent.js';
import { STATE_MN } from './agent-state.js';

const TIER_NAME = { opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku' };

export function AgentCard({ agent }: { agent: Agent }) {
  const { city, deptOf, leaders, jobs } = useCity();
  const { prepare } = useOrder();
  const dept = deptOf(agent.department);
  const look = lookOf(agent, leaders.has(agent.id));
  const job = jobs.get(agent.id);
  const state = job ? (job.wait ? 'APPROVAL' : 'WORKING') : 'IDLE';
  const name = agent.mnName ?? agent.name;
  return (
    <article className={`agent ${agent.status}${job ? ' busy' : ''}`} aria-label={name}>
      <div className="agent-top">
        <AgentBadge look={dept?.look} color={dept?.color ?? '#8CA394'} detail={look} state={state} size={34} title={`${name}: ${STATE_MN[state]}`} />
        <div>
          <b className="agent-name">{name}</b>
          <span className="agent-role">{agent.role ?? agent.name}</span>
        </div>
        <span className={`tier tier-${look.tier}`} title={`Загвар: ${TIER_MN[look.tier]}`}>{TIER_NAME[look.tier]}</span>
      </div>
      {job && <p className={`agent-now${job.wait ? ' wait' : ''}`}>{STATE_MN[state]}: «{job.title}»</p>}
      {agent.duty && <p>{agent.duty}</p>}
      {agent.result && <p className="agent-fact"><span>Гаргаж өгдөг:</span> {agent.result}</p>}
      <p className="agent-fact"><span>Эрх:</span> {permissionText(agent, city.policy)}</p>
      {agent.origin && (
        <details className="agent-origin">
          <summary>{originTitle(agent.origin.kind)}</summary>
          <p>{agent.origin.text} <SectionLinks sections={agent.origin.sections} /></p>
        </details>
      )}
      {agent.status === 'active'
        ? <button className="btn btn-ghost" onClick={() => prepare({ agentId: agent.id })} aria-label={`${name}: зарлиг өгөх`}>Зарлиг өгөх</button>
        : <p className="agent-fact">Төлөвлөсөн. Одоохондоо ажиллахгүй.</p>}
    </article>
  );
}
