/* Агентын төлөвлөгөөг хүн шийднэ. Зөвшөөрөх хүртэл нэг ч файл өөрчлөгдөхгүй. */
import type { PlannedChange, TaskDetail } from '../api/types.js';
import { useCity } from '../state/useCity.js';
import { useRun } from '../state/useRun.js';
import { VERDICT } from './events.js';

const ACTION: Record<PlannedChange['action'], string> = { edit: 'Засах', create: 'Шинээр', delete: 'Устгах' };

export function TaskApproval({ detail, busy }: { detail: TaskDetail; busy: boolean }) {
  const { city, agentOf } = useCity();
  const { apply, audit, reject } = useRun();
  const { task: { id, agent_id }, plan, forbidden } = detail;
  const auditor = agentOf(city.auditor);
  if (!plan) return null;
  const verdict = [...detail.events].reverse().find((e) => e.kind === 'audit.plan')?.payload as { verdict: string; reason: string } | undefined;
  return (
    <section className="approval" aria-labelledby="approval-h">
      <h3 id="approval-h">Таны зөвшөөрөл хэрэгтэй</h3>
      <p>{plan.summary}</p>
      <ul className="changes">
        {plan.changes.map((c) => (
          <li className={c.action} key={c.path}><b>{ACTION[c.action]}</b><code>{c.path}</code>{c.why && <span>{c.why}</span>}</li>
        ))}
      </ul>
      {verdict && auditor && (
        <p className={verdict.verdict === 'APPROVE' ? 'gold' : 'err'}>
          {auditor.mnName ?? auditor.name}: {VERDICT[verdict.verdict] ?? verdict.verdict}{verdict.reason && `. ${verdict.reason}`}
        </p>
      )}
      {forbidden.length > 0 && <p className="err">Энэ агентад эрхгүй зам: {forbidden.join(', ')}. Тиймээс төлөвлөгөөг хэрэгжүүлэх боломжгүй.</p>}
      <div className="actions">
        <button className="btn" onClick={() => apply(id)} disabled={busy || forbidden.length > 0}>Зөвшөөрөх</button>
        <button className="btn btn-ghost" onClick={() => reject(id)} disabled={busy}>Татгалзах</button>
        {auditor && auditor.id !== agent_id && (
          <button className="btn btn-ghost" onClick={() => audit(id)} disabled={busy || forbidden.length > 0}>
            {auditor.mnName ?? auditor.name}: дахин шалгах
          </button>
        )}
      </div>
    </section>
  );
}
