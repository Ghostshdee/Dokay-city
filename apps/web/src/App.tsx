/* Бүрхүүл: зүүн цэс, голд нь хуудас, баруун талд самбар (даалгавар, гэр, эсвэл хотын байдал). */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AgentsPage } from './pages/AgentsPage.js';
import { FinancePage } from './pages/FinancePage.js';
import { GitPage } from './pages/GitPage.js';
import { HomePage, type View } from './pages/HomePage.js';
import { NotesPage } from './pages/NotesPage.js';
import { SettingsPage } from './pages/SettingsPage.js';
import { SkillsPage } from './pages/SkillsPage.js';
import { TasksPage } from './pages/TasksPage.js';
import { TovchooPage } from './pages/TovchooPage.js';
import { UnitsPage } from './pages/UnitsPage.js';
import { pagesOf, type PageId } from './pages/pages.js';
import { GerPanel } from './panels/GerPanel.js';
import { SystemPanel } from './panels/SystemPanel.js';
import { TaskPanel } from './panels/TaskPanel.js';
import { ENGINE_MN } from './state/engine.js';
import { go, toHash, useRoute } from './state/route.js';
import { useStored } from './state/stored.js';
import { CityProvider, useCity } from './state/useCity.js';
import { OrderProvider, useOrder } from './state/useOrder.js';
import { RunProvider, useRun } from './state/useRun.js';
import { Palette } from './ui/Palette.js';
import { buildCommands, isPaletteKey } from './ui/command-palette.js';
import { NARROW, useActiveInView, useMedia } from './ui/useMedia.js';

export function App() {
  const waiting = (offline: boolean) => (
    <p className="starting" role="status">
      {offline ? 'Хотын сервер хариу өгөхгүй байна. Асаалттай эсэхийг нь шалгаарай. Асмагц энэ хуудас өөрөө нээгдэнэ.' : 'Хот сэрж байна…'}
    </p>
  );
  return (
    <CityProvider waiting={waiting}>
      <RunProvider><OrderProvider><Shell /></OrderProvider></RunProvider>
    </CityProvider>
  );
}

function Sidebar({ page, onSearch }: { page: PageId; onSearch: () => void }) {
  const { city, health, power } = useCity();
  const nav = useActiveInView<HTMLElement>(page);
  return (
    <aside className="sidebar">
      <a className="brand" href={toHash('home')}>{city.name}</a>
      {health && <a className={`engine${health.demo.engine ? '' : ' real'}`} href={toHash('settings')}>{ENGINE_MN[health.engine.mode]}</a>}
      <nav className="nav" ref={nav} aria-label="Үндсэн цэс">
        {pagesOf(city).map((p) => <a key={p.id} href={toHash(p.id)} aria-current={p.id === page ? 'page' : undefined}>{p.label}</a>)}
      </nav>
      <button className="pal-open" onClick={onSearch} aria-keyshortcuts="Control+K"><span>Хайх</span><kbd>Ctrl K</kbd></button>
      {power?.present && power.percent !== null && (
        <p className={`power${!power.plugged && power.percent <= 20 ? ' low' : ''}`}>
          Батерей {power.percent}%{power.charging ? ', цэнэглэж байна' : power.plugged ? ', залгаатай' : ''}
        </p>
      )}
      <p className="foot">{city.tagline}</p>
    </aside>
  );
}

function Shell() {
  const { city, departments, agents, tasks, deptOf, online } = useCity();
  const { page, arg } = useRoute();
  const run = useRun();
  const { prepare } = useOrder();
  const narrow = useMedia(NARROW);
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useStored<View>('view', 'map');
  const [searching, setSearching] = useState(false);
  const rail = useRef<HTMLElement>(null);

  const inside = page === 'home' ? deptOf(arg) ?? null : null;
  const ger = inside ?? (page === 'home' ? deptOf(picked) ?? null : null);

  /* Гэр сонгоход: дотор нь байвал тэр гэр рүү орно, үгүй бол самбарыг нь нээнэ */
  const pick = (id: string) => {
    run.close();
    setPicked(id);
    if (inside) go('home', id);
  };
  const leave = () => { setPicked(null); if (inside) go('home'); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isPaletteKey(e)) { e.preventDefault(); setSearching((on) => !on); return; }
      const typing = e.target instanceof Element && e.target.closest('input, select, textarea');
      if (e.key === 'Escape' && inside && !searching && !typing) go('home');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inside, searching]);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [page]);

  /* Нарийн дэлгэцэд самбар хуудасны доор байдаг тул нээгдэхэд нь тийш, хаахад дээш буцаж гүйлгэнэ */
  const shown = run.openId ?? (inside ? null : picked);
  const before = useRef(shown);
  useEffect(() => {
    if (narrow && shown !== null) rail.current?.scrollIntoView({ block: 'start' });
    else if (narrow && before.current !== null) window.scrollTo({ top: 0 });
    before.current = shown;
  }, [narrow, shown]);

  const content: Record<PageId, () => ReactNode> = {
    home: () => <HomePage inside={inside} picked={ger?.id ?? null} view={view} onView={setView} onPick={pick} onSearch={() => setSearching(true)} />,
    agents: () => <AgentsPage />,
    finance: () => <FinancePage />,
    tasks: () => <TasksPage />,
    aravt: () => <UnitsPage />,
    skill: () => <SkillsPage />,
    git: () => <GitPage />,
    tovchoo: () => <TovchooPage arg={arg} />,
    notes: () => <NotesPage path={arg} />,
    settings: () => <SettingsPage />,
  };
  const panel = run.openId !== null ? <TaskPanel />
    : page !== 'home' ? null
      : ger ? <GerPanel dept={ger} inside={!!inside} onPick={pick} onClose={leave} /> : <SystemPanel />;

  return (
    <div className={`app${panel ? '' : ' wide'}`}>
      <Sidebar page={page} onSearch={() => setSearching(true)} />
      <main className={`main page-${page}`}>
        {!online && <p className="offline" role="alert">Серверт холбогдож чадсангүй. Дахин холбогдохыг оролдож байна…</p>}
        {content[page]()}
      </main>
      {panel && <aside className="rail" ref={rail}>{panel}</aside>}
      <Palette
        open={searching} onClose={() => setSearching(false)}
        commands={buildCommands({ departments, agents, tasks, pages: pagesOf(city), page }, {
          compose: () => prepare({}),
          openPage: go,
          openGer: (id) => { run.close(); setPicked(id); go('home'); },
          pickAgent: (id) => prepare({ agentId: id }),
          openTask: run.open,
        })}
      />
    </div>
  );
}
