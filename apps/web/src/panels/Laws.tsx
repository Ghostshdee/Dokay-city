/* Хотын дүрэм — city.json → laws. Дүрэм бүрийн доор номын аль үйл явдлаас гарсныг бичнэ. */
import { useCity } from '../state/useCity.js';
import { SectionLinks } from '../ui/SectionLinks.js';

export function Laws() {
  const { city } = useCity();
  return (
    <ol className="laws">
      {city.laws.map((law) => (
        <li key={law.text}>
          <b>{law.text}</b>
          <span>{law.origin} <SectionLinks sections={law.sections} /></span>
        </li>
      ))}
    </ol>
  );
}
