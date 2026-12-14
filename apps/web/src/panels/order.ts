/* Тушаалын самбарын бичвэр: эхний удаагийн санал, ажлын явцыг яриа болгосон мөрүүд */
import type { Department, Task } from '../api/types.js';
import { firstLine } from '../ui/format.js';

/** Санал болгох жишээ зарлигууд: Их гэр түрүүнд, дараа нь гэр бүрээс нэг */
export function suggestions(departments: Department[], max = 4): { dept: Department; text: string }[] {
  return [...departments]
    .sort((a, b) => Number(!!b.isHeart) - Number(!!a.isHeart))
    .flatMap((dept) => (dept.examples?.[0] ? [{ dept, text: dept.examples[0] }] : []))
    .slice(0, max);
}

const REPLY: Record<string, string> = {
  READY: 'хүлээж авлаа', IN_PROGRESS: 'ажиллаж байна…', APPROVAL: 'төлөвлөгөө бэлэн, таны зөвшөөрлийг хүлээж байна',
  DONE: 'хариу бэлэн', FAILED: 'алдаа гарлаа', CANCELLED: 'зогслоо', REJECTED: 'ойлголоо, юу ч өөрчлөөгүй',
};

export type TalkLine = { id: number; key: string; mine: boolean; text: string; agentId: string };

/** Таны зарлиг биш, нягтлагч агентын өөрөө эхлүүлсэн шалгалт */
export const isAudit = (t: Pick<Task, 'routing_reason'>) => t.routing_reason === 'нягтлал';

/** Сүүлийн даалгаврууд ярианы хэлбэрээр, хуучнаас шинэ рүү */
export function talk(tasks: Pick<Task, 'id' | 'title' | 'status' | 'agent_id' | 'routing_reason'>[], max = 3): TalkLine[] {
  return tasks.filter((t) => !isAudit(t)).slice(0, max).reverse().flatMap((t) => [
    { id: t.id, key: `${t.id}?`, mine: true, text: firstLine(t.title), agentId: t.agent_id },
    { id: t.id, key: `${t.id}!`, mine: false, text: REPLY[t.status] ?? t.status, agentId: t.agent_id },
  ]);
}
