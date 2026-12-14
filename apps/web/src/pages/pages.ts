/* Зүүн цэсний хуудсууд. Дараалал нь цэсний дараалал. */

export type PageId =
  | 'home' | 'agents' | 'finance' | 'tasks' | 'aravt' | 'skill' | 'git' | 'tovchoo' | 'notes' | 'settings';

export type PageInfo = { id: PageId; label: string; keywords: string };

const ALL: PageInfo[] = [
  { id: 'home', label: 'Хот', keywords: 'нүүр home city газрын зураг' },
  { id: 'agents', label: 'Агентууд', keywords: 'agents ажилтан хүмүүс гэр үүрэг' },
  { id: 'finance', label: 'Санхүү', keywords: 'finance мөнгө орлого зарлага төсөв зардал' },
  { id: 'tasks', label: 'Даалгавар', keywords: 'tasks түүх хөх дэвтэр архив жагсаалт' },
  { id: 'aravt', label: 'Аравт', keywords: 'aravt units мянгат зуут баг' },
  { id: 'skill', label: 'Ур чадвар', keywords: 'skills заавар бүртгэл' },
  { id: 'git', label: 'Git', keywords: 'git repo commit push төсөл' },
  { id: 'tovchoo', label: 'Нууц товчоо', keywords: 'монголын түүх ном чингис зүйл §' },
  { id: 'notes', label: 'Мэдлэг', keywords: 'notes тэмдэглэл хийх зүйлс' },
  { id: 'settings', label: 'Тохиргоо', keywords: 'settings config хөдөлгүүр дүрэм зөвшөөрөл' },
];

/** «Нууц товчоо»-ны сан унтраалттай хотод тэр хуудас цэсэнд гарахгүй */
export const pagesOf = (city: { tovchoo: boolean }) => ALL.filter((p) => p.id !== 'tovchoo' || city.tovchoo);

export const isPage = (id: string): id is PageId => ALL.some((p) => p.id === id);

/** Даалгаврын төлөв (сервер: core/db.ts → TaskStatus) */
const STATUS_MN: Record<string, string> = {
  BACKLOG: 'дараалалд',
  READY: 'эхлээгүй',
  IN_PROGRESS: 'ажиллаж байна',
  WAITING: 'хүлээж байна',
  REVIEW: 'хянагдаж байна',
  APPROVAL: 'зөвшөөрөл хүлээж байна',
  DONE: 'дууссан',
  FAILED: 'алдаатай',
  CANCELLED: 'цуцалсан',
  REJECTED: 'татгалзсан',
};

export const statusMn = (s: string) => STATUS_MN[s] ?? s;
