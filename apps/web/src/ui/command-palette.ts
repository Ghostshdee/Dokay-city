/* Хайлтын цонхны (Ctrl+K) логик: командын жагсаалт, хайлт, эрэмбэ. Дэлгэцийн хэсэг нь Palette.tsx. */

import type { Agent, Department, Task } from '../api/types.js';
import { statusMn, type PageId, type PageInfo } from '../pages/pages.js';
import { firstLine } from './format.js';

export type Command = {
  id: string;
  /** Бүлгийн нэр — жагсаалтад гарчиг болно */
  group: string;
  label: string;
  /** Баруун талын жижиг тайлбар */
  hint?: string;
  /** Харагдахгүй ч хайлтад ордог үгс (англи id, ур чадвар г.м.) */
  keywords?: string;
  run: () => void;
};

/** Жижиг үсэг, илүү зай хасна. Кирилл, латин хоёуланд ажиллана. */
export function norm(s: string): string {
  return s.toLocaleLowerCase('mn').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

/** `needle`-ийн үсгүүд `hay` дотор дарааллаараа байгаа эсэх (жишээ «злм» → «зэлмэ») */
function subsequence(needle: string, hay: string): boolean {
  let i = 0;
  for (const ch of hay) if (ch === needle[i]) i++;
  return i === needle.length;
}

/** Нэг үгийн оноо. 0 — таарахгүй. */
function wordScore(word: string, label: string, hay: string): number {
  const words = label.split(/[\s·—#-]+/);
  if (label.startsWith(word)) return 30;
  if (words.some((w) => w.startsWith(word))) return 20;
  if (hay.includes(word)) return 10;
  if (word.length >= 2 && subsequence(word, label)) {
    /* Алгассан бичлэг — эхний үсэг нь аль нэг үгийн эхлэл бол илүү магадлалтай */
    return words.some((w) => w.startsWith(word[0]!)) ? 8 : 3;
  }
  return 0;
}

/** Командын оноо. Хайлтын үг БҮГД таарах ёстой — нэг нь таарахгүй бол 0. */
export function score(query: string, cmd: Command): number {
  const q = norm(query);
  if (!q) return 1;
  const label = norm(cmd.label);
  const hay = norm(`${cmd.label} ${cmd.hint ?? ''} ${cmd.keywords ?? ''} ${cmd.group}`);
  let total = 0;
  for (const w of q.split(' ')) {
    const s = wordScore(w, label, hay);
    if (!s) return 0;
    total += s;
  }
  return label.startsWith(q) ? total + 20 : total;
}

/** Хайлт. Хоосон бол эх дарааллаар нь. Тэнцүү оноотой бол эх дараалал хадгалагдана. */
export function search(query: string, cmds: Command[], limit = 30): Command[] {
  if (!norm(query)) return cmds.slice(0, limit);
  return cmds
    .map((c, i) => ({ c, i, s: score(query, c) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.c);
}

/** Ctrl+K (Mac дээр ⌘K). Кирилл гартай үед «л» товч. */
export function isPaletteKey(e: { key: string; code?: string; ctrlKey: boolean; metaKey: boolean }): boolean {
  if (!(e.ctrlKey || e.metaKey)) return false;
  return e.code === 'KeyK' || e.key.toLowerCase() === 'k';
}

export type PaletteData = {
  departments: Department[];
  agents: Agent[];
  tasks: Pick<Task, 'id' | 'title' | 'status'>[];
  pages: PageInfo[];
  page: PageId;
};

export type PaletteActions = {
  compose: () => void;
  openPage: (id: PageId) => void;
  openGer: (id: string) => void;
  pickAgent: (id: string) => void;
  openTask: (id: number) => void;
};

/** Хэдэн даалгавар жагсаах вэ — олон зуу болоход цонх удаашрахгүй */
export const PALETTE_TASKS = 30;

export function buildCommands(d: PaletteData, act: PaletteActions): Command[] {
  const gerOf = (id: string) => d.departments.find((x) => x.id === id);
  return [
    { id: 'compose', group: 'Үйлдэл', label: 'Зарлиг бичих', keywords: 'шинэ даалгавар task new', run: act.compose },
    ...d.pages.filter((p) => p.id !== d.page).map((p) => ({
      id: `page-${p.id}`, group: 'Хуудас', label: p.label, keywords: p.keywords, run: () => act.openPage(p.id),
    })),
    ...d.departments.map((x) => ({
      id: `ger-${x.id}`, group: 'Гэр', label: x.building, hint: x.nameMn, keywords: `${x.name} ${x.id}`, run: () => act.openGer(x.id),
    })),
    ...d.agents.filter((a) => a.status === 'active').map((a) => ({
      id: `agent-${a.id}`, group: 'Агент', label: `${a.mnName ?? a.name} · ${a.role ?? a.name}`, hint: gerOf(a.department)?.building,
      keywords: `${a.name} ${a.id} ${a.skills.join(' ')}`, run: () => act.pickAgent(a.id),
    })),
    ...d.tasks.slice(0, PALETTE_TASKS).map((t) => ({
      id: `task-${t.id}`, group: 'Даалгавар', label: `#${t.id} ${firstLine(t.title)}`, hint: statusMn(t.status), run: () => act.openTask(t.id),
    })),
  ];
}
