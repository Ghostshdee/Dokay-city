export type PlannedChange = {
  path: string;

  action: 'edit' | 'create' | 'delete';
  why: string;
};

export type Plan = {
  summary: string;
  changes: PlannedChange[];
};

const ACTIONS = new Set(['edit', 'create', 'delete']);

export function parsePlan(text: string): Plan | null {
  const blocks = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].map((m) => m[1]!.trim());
  for (const raw of blocks.reverse()) {
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      continue;
    }
    const o = data as { summary?: unknown; changes?: unknown };
    if (!Array.isArray(o?.changes)) continue;

    const changes: PlannedChange[] = [];
    for (const c of o.changes) {
      const ch = c as { path?: unknown; action?: unknown; why?: unknown };
      if (typeof ch?.path !== 'string' || !ch.path.trim()) continue;
      const action = typeof ch.action === 'string' && ACTIONS.has(ch.action) ? ch.action : 'edit';
      changes.push({
        path: ch.path.trim().replace(/\\/g, '/'),
        action: action as PlannedChange['action'],
        why: typeof ch.why === 'string' ? ch.why.trim() : '',
      });
    }
    if (!changes.length) continue;
    return {
      summary: typeof o.summary === 'string' ? o.summary.trim() : '',
      changes,
    };
  }
  return null;
}

export const applyTurns = (plan: Plan) => Math.min(80, Math.max(20, 10 + plan.changes.length * 5));

export function planToPrompt(plan: Plan, plannedFile?: string): string {
  const lines = plan.changes.map(
    (c) => `- ${c.action === 'create' ? 'Шинээр үүсгэх' : c.action === 'delete' ? 'Устгах' : 'Засах'}: ${c.path}${c.why ? ` — ${c.why}` : ''}`
  );
  const planned = plannedFile
    ? ['', `Төлөвлөх шатны чиний бүтэн хариу: ${plannedFile}`,
       'ЭХЛЭЭД үүнийг Read-ээр бүтнээр нь унш — тэнд бичсэн агуулгыг (код, хүснэгт, текст) яг хэрэгжүүл.',
       'Өөр газраас хайх хэрэггүй.']
    : [];
  return [
    'Дараах төлөвлөгөөг зөвшөөрлөө. Яг үүнийг гүйцэтгэ, өөр файлд гар хүрэхгүй.',
    '',
    plan.summary,
    '',
    ...lines,
    ...planned,
  ].join('\n');
}
