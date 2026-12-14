/* Хотын төлөв. Серверээс нэг л газар татаж, бүх дэлгэцэд ижил мэдээлэл өгнө. */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { get, post } from '../api/client.js';
import type {
  Agent, Activity, ChatLine, CityInfo, Config, Department, Engine, EngineMode, GitBoard, Health, NotesStatus,
  Off, Power, Task, Units,
} from '../api/types.js';
import { activeJobs, type Job, type Live } from '../city/live.js';

/** Тогтмол асуух давтамж, мс. Даалгавар терминалаас ч үүсдэг тул жагсаалтыг өөрөө шинэчилнэ. */
const EVERY = { tasks: 3_000, health: 30_000, git: 60_000, power: 60_000 };

export type CityState = {
  city: CityInfo;
  departments: Department[];
  agents: Agent[];
  /** Аравтын ноёд — нөмрөгтэй зурагдана */
  leaders: Set<string>;
  agentOf: (id: string | null | undefined) => Agent | undefined;
  deptOf: (id: string | null | undefined) => Department | undefined;

  tasks: Task[];
  /** Даалгаврын жагсаалт нэг удаа ч болов ирсэн үү — ирээгүй байхад «хоосон» гэж хэлэхгүй */
  loaded: boolean;
  archived: boolean;
  showArchived: (on: boolean) => void;
  reload: () => Promise<void>;
  live: Live[];
  /** Ажилтай агент → яг одоо хийж байгаа даалгавар */
  jobs: Map<string, Job>;

  health: Health | null;
  online: boolean;
  git: GitBoard | null;
  units: Units | null;
  notes: NotesStatus | null;
  reloadNotes: () => void;
  power: Power | null;
  chat: ChatLine[];
  activity: Activity | null;
  setEngine: (mode: EngineMode) => Promise<void>;
};

const Context = createContext<CityState | null>(null);

export function useCity(): CityState {
  const city = useContext(Context);
  if (!city) throw new Error('CityProvider дотор хэрэглэнэ');
  return city;
}

/** Тогтмол асуулга. Өмнөх хүсэлт дуусаагүй, эсвэл цонх далд байвал алгасна. */
export function usePoll(load: (signal: AbortSignal) => Promise<unknown>, ms: number, on = true) {
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    if (!on) return;
    const ctl = new AbortController();
    let busy = false;
    const tick = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try { await latest.current(ctl.signal); } catch { /* сервер түр завгүй — дараагийн удаа */ }
      busy = false;
    };
    void tick();
    const timer = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    return () => { ctl.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [ms, on]);
}

/** Утга нь өөрчлөгдөөгүй бол хуучныг үлдээнэ — дэлгэц дэмий дахин зурагдахгүй */
const keep = <T,>(next: T) => (old: T) => (JSON.stringify(old) === JSON.stringify(next) ? old : next);
/** Унтраалттай холболтын хариуг (`{ enabled: false }`) хоосон болгоно */
export const enabled = <T extends object>(value: T | Off | null | undefined): T | null =>
  (value && !('enabled' in value) ? value as T : null);

export function CityProvider({ children, waiting }: { children: ReactNode; waiting: (offline: boolean) => ReactNode }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (config) return;
    const ctl = new AbortController();
    let timer = 0;
    const load = () => get<Config>('config', ctl.signal).then(setConfig).catch(() => {
      if (ctl.signal.aborted) return;
      setOffline(true);
      timer = window.setTimeout(load, 2_000);
    });
    void load();
    return () => { ctl.abort(); clearTimeout(timer); };
  }, [config]);

  if (!config) return <>{waiting(offline)}</>;
  return <Loaded config={config}>{children}</Loaded>;
}

function Loaded({ config, children }: { config: Config; children: ReactNode }) {
  const { city, departments, agents } = config;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [archived, showArchived] = useState(false);
  const [live, setLive] = useState<Live[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [online, setOnline] = useState(true);
  const [git, setGit] = useState<GitBoard | null>(null);
  const [units, setUnits] = useState<Units | null>(null);
  const [notes, setNotes] = useState<NotesStatus | null>(null);
  const [power, setPower] = useState<Power | null>(null);
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [activity, setActivity] = useState<Activity | null>(null);

  const reload = useCallback(async (signal?: AbortSignal) => {
    try {
      const { tasks: list } = await get<{ tasks: Task[] }>(`tasks?state=1${archived ? '&archived=1' : ''}`, signal);
      setTasks(keep(list));
      setLoaded(true);
      setOnline(true);
      const steps = list.some((t) => t.status === 'IN_PROGRESS') ? (await get<{ live: Live[] }>('live', signal)).live : [];
      setLive(keep(steps));
    } catch {
      if (!signal?.aborted) setOnline(false);
    }
  }, [archived]);

  usePoll(reload, EVERY.tasks);
  useEffect(() => { void reload(); }, [reload]);
  /* `view=1` — сервер «хүн харж байна» гэж мэднэ (ашиглалтын хязгаарын шалгалт үүнээс хамаарна) */
  usePoll((s) => get<Health>('health?view=1', s).then((h) => setHealth(keep<Health | null>(h))), EVERY.health);
  usePoll((s) => get<GitBoard>('git', s).then((g) => setGit(keep<GitBoard | null>(g))), EVERY.git);
  usePoll((s) => get<Power | Off>('power', s).then((p) => setPower(enabled(p))), EVERY.power, city.integrations.battery);
  usePoll((s) => Promise.all([
    get<{ lines: ChatLine[] } | Off>('commander/chat', s).then((c) => setChat(keep(enabled(c)?.lines ?? []))),
    get<Activity | Off>('commander/activity', s).then((a) => setActivity(keep(enabled(a)))),
  ]), EVERY.tasks, city.integrations.claudeChat);

  const reloadNotes = useCallback(() => { get<NotesStatus>('notes').then(setNotes).catch(() => {}); }, []);
  useEffect(() => {
    reloadNotes();
    get<Units>('units').then(setUnits).catch(() => {});
  }, [reloadNotes]);

  useEffect(() => { document.title = city.name; }, [city.name]);

  const value: CityState = {
    city, departments, agents, tasks, loaded, archived, showArchived, live, jobs: activeJobs(tasks, live), health, online, git, units, notes, power, chat, activity,
    leaders: new Set(units?.aravts.flatMap((a) => a.leader ?? [])),
    agentOf: (id) => agents.find((a) => a.id === id),
    deptOf: (id) => departments.find((d) => d.id === id),
    reload: () => reload(),
    reloadNotes,
    setEngine: async (mode) => {
      const engine = await post<Engine>('engine', { mode });
      setHealth((h) => h && { ...h, engine, demo: { ...h.demo, engine: engine.mode === 'demo' } });
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
