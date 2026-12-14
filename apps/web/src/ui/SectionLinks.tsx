/* «Нууц товчоо»-ны зүйлийн дугаар. Дарахад номын хуудас тэр зүйл дээрээ нээгдэнэ. */
import { toHash } from '../state/route.js';
import { useCity } from '../state/useCity.js';
import { refOf } from './sections.js';

export function SectionLinks({ sections }: { sections: string[] }) {
  const { city } = useCity();
  return (
    <span className="refs">
      {sections.map((s) => {
        const { label, n } = refOf(s);
        return city.tovchoo
          ? <a key={s} href={toHash('tovchoo', `§${n}`)} aria-label={`Нууц товчоо, ${n}-р зүйл`}>{label}</a>
          : <span key={s}>{label}</span>;
      })}
    </span>
  );
}
