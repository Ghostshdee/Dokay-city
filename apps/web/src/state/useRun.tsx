/* Даалгаврын үйлдлүүд: үүсгэх, ажиллуулах, зөвшөөрөх, зогсоох, дамжуулах.
   Хэдэн ч даалгавар зэрэг явж болно — тус бүр өөрийн урсгалтай. */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { get, post, postStream } from '../api/client.js';
import type { StreamEvent, Task, TaskDetail } from '../api/types.js';
import { useCity, usePoll } from './useCity.js';

type Stage = 'run' | 'apply' | 'audit' | 'aravt-run';

/** Энэ цонхноос эхлүүлсэн ажлын явц */
export type Stream = { events: StreamEvent[]; state: string; active: boolean };

export type RunState = {
  /** Баруун самбарт нээлттэй даалгавар */
  openId: number | null;
  detail: TaskDetail | null;
  streams: Record<number, Stream>;
  open: (id: number) => void;
  close: () => void;
  /** Сүүлийн үйлдлийн алдаа — дараагийн үйлдэл хүртэл харагдана */
  error: string | null;

  submit: (title: string, agentId?: string) => Promise<boolean>;
  submitTeam: (title: string, aravtId: string) => Promise<boolean>;
  relay: (from: number, title: string, agentId?: string) => Promise<boolean>;
  apply: (id: number) => void;
  audit: (id: number) => void;
  cancel: (id: number) => void;
  retry: (id: number) => void;
  reject: (id: number) => void;
  archive: (id: number, archived: boolean) => void;
  report: (id: number) => Promise<string | null>;
};

const Context = createContext<RunState | null>(null);

export function useRun(): RunState {
  const run = useContext(Context);
  if (!run) throw new Error('RunProvider дотор хэрэглэнэ');
  return run;
}

const START: Record<Stage, string> = { run: 'THINKING', apply: 'WORKING', audit: 'ANALYZING', 'aravt-run': 'WORKING' };

export function RunProvider({ children }: { children: ReactNode }) {
  const { reload, reloadNotes } = useCity();
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [streams, setStreams] = useState<Record<number, Stream>>({});
  const [error, setError] = useState<string | null>(null);

  const loadDetail = async (id: number, signal?: AbortSignal) => {
    const next = await get<TaskDetail>(`tasks/${id}`, signal);
    setDetail((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  };
  usePoll((signal) => (openId === null ? Promise.resolve() : loadDetail(openId, signal)), 3_000, openId !== null);

  const open = (id: number) => {
    setOpenId(id);
    if (detail?.task.id !== id) setDetail(null);
    loadDetail(id).catch((e: Error) => setError(e.message));
  };
  const close = () => { setOpenId(null); setDetail(null); };

  const change = (id: number, fn: (s: Stream) => Stream) => setStreams((all) => (all[id] ? { ...all, [id]: fn(all[id]!) } : all));

  /** Ажлыг эхлүүлж, явцыг нь урсгалаар дагана */
  const start = async (id: number, stage: Stage) => {
    setError(null);
    setStreams((all) => ({ ...all, [id]: { events: [], state: START[stage], active: true } }));
    open(id);
    let begun = false;
    try {
      await postStream<StreamEvent>(`tasks/${id}/${stage}`, (ev) => {
        if (!begun) { begun = true; void reload(); }      /* жагсаалт, гэрийн төлөв шууд солигдоно */
        if (ev.kind === 'done') return;
        change(id, (s) => ({
          ...s,
          events: [...s.events, ev],
          state: ev.kind === 'state' && !ev.agent ? ev.state : ev.kind === 'approval' ? 'APPROVAL' : ev.kind === 'cancelled' ? 'CANCELLED' : s.state,
        }));
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      change(id, (s) => ({ ...s, state: 'ERROR', events: [...s.events, { kind: 'error', message }] }));
    }
    change(id, (s) => ({ ...s, active: false }));
    await reload();
    /* Өөр даалгавар нээсэн байвал түүнийг нь сольж болохгүй */
    setOpenId((now) => { if (now === id) void loadDetail(id).catch(() => {}); return now; });
  };

  /** Алдааг дэлгэцэнд гаргаж, амжилттай эсэхийг буцаана */
  const attempt = async (work: () => Promise<void>): Promise<boolean> => {
    setError(null);
    try { await work(); return true; } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false; }
  };
  /** Төлөв солих үйлдэл — дараа нь жагсаалт, нээлттэй самбарыг шинэчилнэ */
  const act = (id: number, work: () => Promise<unknown>) => void attempt(async () => {
    await work();
    await reload();
    if (openId === id) await loadDetail(id);
  });

  const value: RunState = {
    openId, detail, streams, error, open, close,
    submit: (title, agentId) => attempt(async () => {
      const { task } = await post<{ task: Task }>('tasks', { title, agentId: agentId || undefined });
      await reload();
      void start(task.id, 'run');
    }),
    submitTeam: (title, aravtId) => attempt(async () => {
      const { task } = await post<{ task: Task }>(`aravts/${aravtId}/task`, { title });
      await reload();
      void start(task.id, 'aravt-run');
    }),
    relay: (from, title, agentId) => attempt(async () => {
      const { task } = await post<{ task: Task }>(`tasks/${from}/relay`, { title, agentId: agentId || undefined });
      await reload();
      void start(task.id, 'run');
    }),
    apply: (id) => void start(id, 'apply'),
    audit: (id) => void start(id, 'audit'),
    cancel: (id) => act(id, () => post(`tasks/${id}/cancel`)),
    retry: (id) => void attempt(async () => {
      const { team } = await post<{ team: boolean }>(`tasks/${id}/retry`);
      void start(id, team ? 'aravt-run' : 'run');
    }),
    reject: (id) => act(id, () => post(`tasks/${id}/reject`)),
    archive: (id, archived) => act(id, () => post(`tasks/${id}/archive`, { archived })),
    report: async (id) => {
      let file: string | null = null;
      await attempt(async () => { ({ file } = await post<{ file: string }>(`tasks/${id}/report`)); });
      reloadNotes();
      return file;
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
