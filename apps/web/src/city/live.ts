/* Ажиллаж байгаа агентын яг одоогийн алхмыг үгээр хэлнэ: «Уншиж байна · menu.js» */

export type Live = {
  id: number; title: string; agentId: string; tool: string | null; detail: string | null;
  at: string | null; steps: number; startedAt: string | null;
};

/** Хөдөлгүүрийн хэрэгсэл → үйл үг */
export const VERBS: Record<string, string> = {
  Read: 'Уншиж байна',
  Grep: 'Хайж байна',
  Glob: 'Файл хайж байна',
  Edit: 'Засаж байна',
  MultiEdit: 'Засаж байна',
  NotebookEdit: 'Засаж байна',
  Write: 'Бичиж байна',
  Bash: 'Тушаал ажиллуулж байна',
  PowerShell: 'Тушаал ажиллуулж байна',
  WebFetch: 'Вэб уншиж байна',
  WebSearch: 'Интернэтээс хайж байна',
  Task: 'Туслах дуудаж байна',
  Agent: 'Туслах дуудаж байна',
  TodoWrite: 'Төлөвлөж байна',
  Skill: 'Ур чадвараа уншиж байна',
};

/** Файлын зам бол нэр нь, тушаал бол эхний хэсэг — богиносгоно */
export function shortDetail(detail: string | null | undefined, max = 26): string {
  if (!detail) return '';
  const d = detail.trim().split('\n')[0] ?? '';
  const isPath = /[\\/]/.test(d) && !/\s/.test(d.replace(/^"|"$/g, ''));
  const s = isPath ? d.replace(/^"|"$/g, '').split(/[\\/]/).filter(Boolean).at(-1) ?? d : d;
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** «Уншиж байна · menu.js» — алхамгүй бол «Бодож байна…» */
export function stepText(tool: string | null | undefined, detail?: string | null): string {
  if (!tool) return 'Бодож байна…';
  const verb = VERBS[tool] ?? `${tool} ажиллуулж байна`;
  const d = shortDetail(detail);
  return d ? `${verb} · ${d}` : verb;
}

/** «45 сек», «3 мин», «1 цаг 5 мин» */
export function since(iso: string | null | undefined, now: number): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `${s} сек`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} мин`;
  return `${Math.floor(m / 60)} цаг ${m % 60} мин`;
}

/** Дууссанаас хойш ✓ эсвэл ! тэмдэг харагдах хугацаа */
const RECENT_MS = 10 * 60 * 1000;

/** Саяхан дууссан ажлын дүн, агентаар */
export function recentOutcome(
  tasks: { agent_id: string; status: string; finished_at: string | null }[],
  now: number,
): Map<string, 'SUCCESS' | 'ERROR'> {
  const out = new Map<string, 'SUCCESS' | 'ERROR'>();
  for (const t of tasks) {
    if (!t.finished_at || out.has(t.agent_id)) continue;           /* жагсаалт шинээс хуучин руу — эхнийх нь сүүлийнх */
    const age = now - new Date(t.finished_at).getTime();
    if (!(age >= 0 && age <= RECENT_MS)) continue;
    if (t.status === 'DONE') out.set(t.agent_id, 'SUCCESS');
    else if (t.status === 'FAILED') out.set(t.agent_id, 'ERROR');
  }
  return out;
}

export type Job = { id: number; title: string; wait: boolean };

/** Ажилтай агент → даалгавар. Ажиллаж байгаа нь зөвшөөрөл хүлээж байгаагаасаа түрүүлнэ.
    Аравтын гишүүдийн дэд даалгавар жагсаалтад ордоггүй тул амьд явцаас нь нэмнэ. */
export function activeJobs(
  tasks: { id: number; agent_id: string; status: string; title: string }[],
  live: Pick<Live, 'id' | 'title' | 'agentId'>[] = [],
): Map<string, Job> {
  const out = new Map<string, Job>();
  for (const t of tasks) {
    const wait = t.status === 'APPROVAL';
    if (!wait && t.status !== 'IN_PROGRESS') continue;
    if (!out.has(t.agent_id) || (!wait && out.get(t.agent_id)!.wait)) out.set(t.agent_id, { id: t.id, title: t.title, wait });
  }
  for (const l of live) if (out.get(l.agentId)?.wait !== false) out.set(l.agentId, { id: l.id, title: l.title, wait: false });
  return out;
}
