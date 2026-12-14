/* Агент сонгох жагсаалт, гэрээр бүлэглэсэн */
import { useCity } from '../state/useCity.js';

export function AgentSelect({ value, onChange, label, except }: {
  value: string; onChange: (id: string) => void; label: string; except?: string;
}) {
  const { departments, agents } = useCity();
  return (
    <select className="pick" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="">Хот өөрөө сонгоно</option>
      {departments.map((d) => {
        const list = agents.filter((a) => a.department === d.id && a.status === 'active' && a.id !== except);
        return list.length > 0 && (
          <optgroup key={d.id} label={d.building}>
            {list.map((a) => <option key={a.id} value={a.id}>{a.mnName ?? a.name} · {a.role ?? a.name}</option>)}
          </optgroup>
        );
      })}
    </select>
  );
}
