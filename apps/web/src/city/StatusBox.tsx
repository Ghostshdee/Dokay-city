/* Хэдэн агент бэлэн, ажилтай вэ. Анхааруулга нь зөвхөн гарсан үед харагдаж, хотын зураг дээрх тэмдгийг тайлбарлана. */
import { agentCounts } from '../agents/agent-counts.js';
import { enabled, useCity } from '../state/useCity.js';
import { GOLD, Ger, StateMarker } from './Ger.js';
import { districtState } from './city-state.js';

/** Дүү энэ хугацаанд дохио өгөөгүй бол ажиллахаа больсон гэж үзнэ */
const YOUNGER_MS = 90_000;

export function useYounger() {
  const { health } = useCity();
  const younger = enabled(health?.younger);
  return { on: !!younger, working: younger?.state === 'working' && Date.now() - Date.parse(younger.updatedAt) < YOUNGER_MS };
}

const Icon = ({ kind }: { kind: 'waiting' | 'broken' }) => (
  <svg viewBox="-14 -14 28 28" aria-hidden="true"><StateMarker kind={kind} /></svg>
);

export function StatusBox() {
  const { city, departments, agents, tasks, jobs } = useCity();
  const { ready, working, waiting } = agentCounts(agents, jobs);
  const broken = departments.filter((d) => districtState(tasks, d.id, Date.now()).broken).length;
  const younger = useYounger();
  return (
    <p className="home-status" role="status">
      <span><i aria-hidden="true" />{ready} агент бэлэн</span>
      <span className={working ? 'live' : undefined}>
        <svg viewBox="-50 -80 100 110" aria-hidden="true"><Ger x={0} y={0} color={GOLD} lit={working > 0} /></svg>
        {working} ажиллаж байна
      </span>
      {waiting > 0 && <span className="wait"><Icon kind="waiting" />{waiting} зөвшөөрөл хүлээж байна</span>}
      {broken > 0 && <span className="error"><Icon kind="broken" />{broken} гэрт алдаа гарсан</span>}
      {younger.working && <span>{city.younger.name} ажиллаж байна</span>}
    </p>
  );
}
