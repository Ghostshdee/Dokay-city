/* Гэрийн дотор тал, дээр нь гэр солих товчнууд */
import { useCity } from '../state/useCity.js';
import { go } from '../state/route.js';
import { recentOutcome } from '../city/live.js';
import { GerFront } from '../ger/GerFront.js';
import type { Department } from '../api/types.js';
import { useActiveInView } from '../ui/useMedia.js';

export function GerView({ dept }: { dept: Department }) {
  const { city, departments, agents, tasks, units, live, jobs } = useCity();
  const mine = agents.filter((a) => a.department === dept.id);
  const busy = new Set(tasks.filter((t) => t.status === 'IN_PROGRESS' || t.status === 'APPROVAL').map((t) => t.department));
  const working = mine.filter((a) => jobs.has(a.id)).length;
  const tabs = useActiveInView<HTMLDivElement>(dept.id);
  return (
    <div className="ger-view">
      <div className="ger-tabs" ref={tabs} role="group" aria-label="Аль гэрт орох">
        {departments.map((d) => (
          <button key={d.id} aria-pressed={d.id === dept.id} onClick={() => go('home', d.id)} style={{ ['--dept' as string]: d.color }}>
            <i className={busy.has(d.id) ? 'on' : undefined} aria-hidden="true" />{d.building}
          </button>
        ))}
      </div>
      <div className="ger-stage">
        <p className="city-status" role="status">
          <span><b>{dept.building}</b></span>
          <span className={working ? 'live' : undefined}>{working ? `${working} ажилтай` : 'Бүгд чөлөөтэй'}</span>
        </p>
        <GerFront
          key={dept.id} dept={dept} agents={mine} jobs={jobs} portrait={city.owner.portrait}
          leader={units?.aravts.find((a) => a.department === dept.id)?.leader ?? null}
          live={new Map(live.map((l) => [l.agentId, l]))} recent={recentOutcome(tasks, Date.now())}
        />
      </div>
    </div>
  );
}
