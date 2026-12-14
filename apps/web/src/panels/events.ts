/* Даалгаврын түүхийн мөрийг (task_events) хүний үгээр */
import type { TaskEvent } from '../api/types.js';
import { VERBS } from '../city/live.js';

type Payload = Record<string, string | number | boolean | string[] | undefined>;

export const VERDICT: Record<string, string> = { APPROVE: 'зөвшөөрсөн', REJECT: 'татгалзсан', HOLD: 'шийдвэр гаргаагүй' };

/** `null` — дэлгэцэнд гаргах шаардлагагүй мөр (төлөвийн солигдол, хариуны хэсэг г.м.) */
export function eventText(event: Pick<TaskEvent, 'kind' | 'payload'>, nameOf: (id: string) => string, auditor: string): string | null {
  const p = (event.payload ?? {}) as Payload;
  const agent = () => nameOf(String(p.agent ?? ''));
  const reason = p.reason ? `: ${p.reason}` : '';
  switch (event.kind) {
    case 'task.created': return `Зарлигийг хүлээн авсан: ${agent()}`;
    case 'task.started': return p.stage === 'apply' ? `${agent()} төлөвлөгөөгөө хэрэгжүүлж эхэлсэн` : `${agent()} ажлаа эхэлсэн`;
    case 'task.approval': return `${p.changes} файлын төлөвлөгөө гарсан`;
    case 'task.approved': return 'Төлөвлөгөөг зөвшөөрсөн';
    case 'task.rejected': return 'Төлөвлөгөөг татгалзсан. Файл өөрчлөгдөөгүй';
    case 'task.retry': return `${p.attempt}-р оролдлого`;
    case 'task.report': return `Тайлан бичсэн: ${p.file}`;
    case 'task.archived': return 'Архивласан';
    case 'task.unarchived': return 'Архиваас гаргасан';
    case 'relay.received': return `Өртөөний мэдээ авсан: #${p.from}, ${agent()}`;
    case 'relay.sent': return `Өртөөгөөр дамжуулсан: #${p.to}, ${agent()}`;
    case 'aravt.formed': return `Аравт бүрдсэн: ${(p.members as string[] | undefined)?.length ?? 0} гишүүн`;
    case 'aravt.merged': return `Хариуг нэгтгэсэн: ${p.ok}/${p.total}`;
    case 'audit.plan': return `${auditor} төлөвлөгөөг ${VERDICT[String(p.verdict)] ?? p.verdict}${reason}`;
    case 'audit.diff': return `${auditor} өөрчлөлтийг ${VERDICT[String(p.verdict)] ?? p.verdict}${reason}`;
    case 'audit.skipped': return `${auditor} шалгаагүй${reason}`;
    case 'audit.flag': return `Анхаарах зүйл${reason}`;
    case 'tool': return `${VERBS[String(p.tool)] ?? p.tool}${p.detail ? ` · ${p.detail}` : ''}`;
    case 'result': return p.ok ? 'Хариу бэлэн' : 'Алдаатай дууссан';
    case 'error': return `Алдаа: ${p.message}`;
    case 'cancelled': return 'Зогсоосон';
    default: return null;
  }
}
