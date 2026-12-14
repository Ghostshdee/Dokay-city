/* Даалгаврын төлөв: тэмдэг ба үг. Зай багатай жагсаалтад үг нь нуугдаж, дэлгэц уншигчид үлдэнэ. */
import { statusMn } from '../pages/pages.js';

const ICON: Record<string, string> = {
  IN_PROGRESS: '▸', APPROVAL: '⚠', DONE: '✓', FAILED: '✕', REJECTED: '✕', CANCELLED: '■',
};

export function State({ of: status }: { of: string }) {
  const word = statusMn(status);
  return <span className={`state state-${status}`} title={word}><i aria-hidden="true">{ICON[status] ?? '·'}</i> <span>{word}</span></span>;
}
