/* Агентын 8 төлөв ба тэдгээрийн монгол нэр.
   JSX-ээс тусдаа — сервер талын төлөвтэй зөрөхгүйг тест барина. */

export type AgentState =
  | 'IDLE' | 'THINKING' | 'WORKING' | 'ANALYZING'
  | 'SUCCESS' | 'ERROR' | 'WAITING' | 'APPROVAL';

export const STATE_MN: Record<AgentState, string> = {
  IDLE: 'чөлөөтэй',
  THINKING: 'бодож байна',
  WORKING: 'ажиллаж байна',
  ANALYZING: 'шинжилж байна',
  SUCCESS: 'амжилттай',
  ERROR: 'алдаатай',
  WAITING: 'хүлээж байна',
  APPROVAL: 'зөвшөөрөл хүлээж байна',
};
