/* Шуурхай самбар: таны шийдэх, анхаарах зүйл. Мөр дээр дарахад жижиг цонх нээгдэнэ. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Plan, Task } from '../api/types.js';
import { go } from '../state/route.js';
import { useSnooze } from '../state/stored.js';
import { useCity } from '../state/useCity.js';
import { useRun } from '../state/useRun.js';
import { clip, firstLine, plain } from '../ui/format.js';

type Kind = 'approvals' | 'running' | 'git' | 'todo';
const TITLES: Record<Kind, string> = {
  approvals: 'Зөвшөөрөл', running: 'Ажиллаж буй', git: 'Git', todo: 'Хийх зүйлс',
};
const PREFIX: Record<Kind, string> = { approvals: 'task:', running: 'task:', git: 'repo:', todo: 'todo' };

export function QuickCard({ onSearch }: { onSearch: () => void }) {
  const { tasks, git, notes, agentOf } = useCity();
  const run = useRun();
  const snooze = useSnooze();
  const [open, setOpen] = useState<Kind | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const close = () => setOpen(null);

  const tasksOf = (status: string) => tasks.filter((t) => t.status === status && !snooze.has(`task:${t.id}`));
  const approvals = tasksOf('APPROVAL');
  const running = tasksOf('IN_PROGRESS');
  const repos = (git?.repos ?? []).filter((r) => (r.dirty > 0 || (r.ahead ?? 0) > 0) && !snooze.has(`repo:${r.dir}`));
  const todo = snooze.has('todo') ? 0 : notes?.todoOpen ?? 0;
  const counts: Record<Kind, number> = { approvals: approvals.length, running: running.length, git: repos.length, todo };

  /* Нээгдэхэд цонх руу фокус; Esc эсвэл гадна дарахад хаагдана */
  useEffect(() => {
    if (!open) return;
    menu.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    const onDown = (e: MouseEvent) => {
      if (e.target instanceof Element && !menu.current?.contains(e.target) && !e.target.closest('.quick-btn')) close();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onDown);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('mousedown', onDown); };
  }, [open]);

  const later = (key: string) => <button className="btn btn-ghost" onClick={() => snooze.add(key)}>Хойшлуулах</button>;
  const more = (t: Task) => <button className="link" onClick={() => { close(); run.open(t.id); }}>Дэлгэрэнгүй</button>;
  const item = (key: string | number, title: string, note: ReactNode, actions: ReactNode) => (
    <div className="qm-item" key={key}><b>{title}</b>{note && <p>{note}</p>}<div className="actions">{actions}</div></div>
  );
  const planOf = (t: Task) => (t.plan ? JSON.parse(t.plan) as Plan : null);
  const who = (t: Task) => agentOf(t.agent_id)?.mnName ?? t.agent_id;

  const items: Record<Kind, ReactNode[]> = {
    approvals: approvals.map((t) => {
      const plan = planOf(t);
      return item(t.id, firstLine(t.title), <>{who(t)} · {plan?.changes.length ?? 0} файл. {clip(plan?.summary ?? '', 160)}</>, <>
        <button className="btn" onClick={() => { close(); run.apply(t.id); }}>Зөвшөөрөх</button>
        <button className="btn btn-ghost" onClick={() => run.reject(t.id)}>Татгалзах</button>
        {later(`task:${t.id}`)}{more(t)}
      </>);
    }),
    running: running.map((t) => item(t.id, firstLine(t.title), who(t), <>
      <button className="btn btn-ghost" onClick={() => run.cancel(t.id)}>Зогсоох</button>
      {later(`task:${t.id}`)}{more(t)}
    </>)),
    git: repos.map((r) => item(r.dir, r.name, [r.dirty > 0 && `${r.dirty} файл commit хийгээгүй`, !!r.ahead && `${r.ahead} commit push хийгээгүй`].filter(Boolean).join(' · '), <>
      <button className="btn btn-ghost" onClick={() => { close(); go('git'); }}>Git хуудас</button>
      {later(`repo:${r.dir}`)}
    </>)),
    todo: todo ? [item('todo', `${todo} хийх зүйл үлдсэн`, notes?.current && clip(plain(notes.current), 160), <>
      <button className="btn btn-ghost" onClick={() => { close(); go('notes'); }}>Тэмдэглэл нээх</button>
      {later('todo')}
    </>)] : [],
  };
  const hidden = open ? snooze.count(PREFIX[open]) : 0;

  return (
    <section className="card quick" aria-labelledby="quick-h">
      <h2 id="quick-h" className="card-title">Шуурхай</h2>
      {(Object.keys(TITLES) as Kind[]).map((kind) => (
        <button
          key={kind} className="quick-btn" onClick={() => setOpen(open === kind ? null : kind)}
          aria-expanded={open === kind} aria-controls={open === kind ? 'quick-menu' : undefined}
        >
          <span>{TITLES[kind]}</span><b className={counts[kind] ? 'on' : undefined}>{counts[kind]}</b>
        </button>
      ))}
      <button className="quick-btn" onClick={onSearch}><span>Хайх</span><kbd>Ctrl K</kbd></button>
      {open && (
        <div className="quick-menu" role="dialog" aria-label={TITLES[open]} ref={menu} tabIndex={-1} id="quick-menu">
          <div className="panel-head">
            <h3>{TITLES[open]}</h3>
            <button className="x" onClick={close} aria-label="Хаах">✕</button>
          </div>
          {items[open].length > 0 ? items[open] : <p className="note">Анхаарах зүйл алга.</p>}
          {hidden > 0 && <button className="link" onClick={() => snooze.clear(PREFIX[open])}>Хойшлуулснуудыг харуулах ({hidden})</button>}
        </div>
      )}
    </section>
  );
}
