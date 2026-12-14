/* Нүүр: хотын зураг, жагсаалт, эсвэл гэрийн дотор тал. Доор нь зарлиг буулгах самбар. */
import { City } from '../city/City.js';
import { StatusBox } from '../city/StatusBox.js';
import type { Department } from '../api/types.js';
import { GerView } from '../panels/GerView.js';
import { OrderCard } from '../panels/OrderCard.js';
import { QuickCard } from '../panels/QuickCard.js';
import { RecentCard } from '../panels/RecentCard.js';
import { go, toHash } from '../state/route.js';
import { useStored } from '../state/stored.js';
import { useCity } from '../state/useCity.js';
import { NARROW, useMedia } from '../ui/useMedia.js';

export type View = 'map' | 'list';

type Props = {
  /** Орсон гэр — `null` бол хотын зураг, жагсаалт */
  inside: Department | null;
  picked: string | null;
  view: View;
  onView: (view: View) => void;
  onPick: (id: string) => void;
  onSearch: () => void;
};

export function HomePage({ inside, picked, view, onView, onPick, onSearch }: Props) {
  const { city, departments, agents, health, tasks } = useCity();
  const [hidden, hide] = useStored('demo-note', false);
  const narrow = useMedia(NARROW);

  const show = (next: View) => { onView(next); if (inside) go('home'); };
  const enter = () => {
    const busy = tasks.find((t) => t.status === 'IN_PROGRESS' || t.status === 'APPROVAL')?.department;
    go('home', picked ?? busy ?? departments.find((d) => d.isHeart)?.id ?? departments[0]?.id);
  };

  return (
    <>
      <div className="home-head">
        <div>
          <div className="home-title"><h1>{city.name}</h1><StatusBox /></div>
          <p className="page-sub">
            {inside ? 'Ширээ бүрийн ард нэг агент сууна. Ажиллаж эхлэхэд гал дүрэлзэнэ.'
              : `Гэр дээр дарж юу хийдгийг нь үзээрэй.${view === 'map' && !narrow ? ' Чирж, дугуйгаар ойртуулна.' : ''}`}
          </p>
        </div>
        <div className="view-switch" role="group" aria-label="Харагдац">
          <button aria-pressed={!inside && view === 'map'} onClick={() => show('map')}>Хотын зураг</button>
          <button aria-pressed={!inside && view === 'list'} onClick={() => show('list')}>Жагсаалт</button>
          <button aria-pressed={!!inside} onClick={enter}>Гэрт орох</button>
        </div>
      </div>

      {health?.demo.engine && !hidden && (
        <p className="demo-note">
          <span><b>Жишээ горим.</b> Хариуг AI биш, скрипт бичиж байна. Зардал гарахгүй. Бодит AI-г <a href={toHash('settings')}>Тохиргоо</a> хуудаснаас холбоно.</span>
          <button className="x" onClick={() => hide(true)} aria-label="Жишээ горимын тайлбарыг хаах">✕</button>
        </p>
      )}

      {inside ? <GerView dept={inside} /> : view === 'map' ? <City picked={picked} onPick={onPick} /> : (
        <div className="ger-list">
          {departments.map((d) => (
            <button key={d.id} style={{ ['--dept' as string]: d.color }} aria-pressed={picked === d.id} onClick={() => onPick(d.id)}>
              <b>{d.building}</b>
              <small>{d.nameMn} · {agents.filter((a) => a.department === d.id).length} агент</small>
              <span>{d.duty}</span>
            </button>
          ))}
        </div>
      )}

      <div className="home-bottom">
        <OrderCard />
        <RecentCard />
        <QuickCard onSearch={onSearch} />
      </div>
    </>
  );
}
