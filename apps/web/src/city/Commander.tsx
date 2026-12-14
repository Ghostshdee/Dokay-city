/* Зарлигч — хотын захирагч, Их гэрийн өмнө зогсоно. Хар хуяг, алтан эмжээр, улаан нөмрөг,
   цагаан залаат алтан дуулга, гартаа сүлд. Хэмжээ нь бусад дүртэй ижил: 13×18, хөл нь y=18. */

const LACQUER = '#241C14';        /* хар лакан хуяг */
const LACQUER_LIT = '#3A2E20';
const GOLD = '#C9A227';
const GOLD_LIT = '#F0D27A';
const CAPE = '#A32433';           /* улаан нөмрөг */
const CAPE_DARK = '#6B1421';
const IRON = '#C4CEC8';
const HAIR = '#EFEADC';           /* сүлдний хялгас */
const BOOT = '#15110C';

/** Хөдөлгөөнийг styles/city.css тодорхойлно: working — сүлдээ даллана, dispatching — заана, thinking — дохино */
export type CommanderState = 'idle' | 'thinking' | 'working' | 'dispatching';

export function Commander({ busy, title, state }: { busy?: boolean; title?: string; state?: CommanderState }) {
  return (
    <g className={`commander ${busy ? 'busy' : ''} ${state ? `cmd-${state}` : ''}`} shapeRendering="crispEdges">
      {title && <title>{title}</title>}
      {/* Биеийн арын даруухан алтан туяа */}
      <ellipse className="cmd-aura" cx="6.5" cy="9" rx="10" ry="12" fill={GOLD} opacity=".07" />

      {/* Сүлд — хар бариул, цагаан хялгас. Алтан гэрэл дээр тод харагдана */}
      <g className="cmd-sulde">
        <rect x="12" y="-9" width="1.2" height="27" fill={LACQUER} />
        <path d="M 11.8,-15 L 12.6,-19 L 13.4,-15 L 12.6,-13.5 z" fill={IRON} />
        <ellipse cx="12.6" cy="-11.5" rx="2.8" ry="1" fill={LACQUER} />
        <g className="cmd-tassels">
        {[-1.8, -0.9, 0, 0.9, 1.8].map((tx) => (
          <line
            key={tx} x1={12.6 + tx} y1="-11" x2={12.6 + tx * 1.6} y2="-6.5"
            stroke={HAIR} strokeWidth="0.5" opacity=".9"
          />
        ))}
        </g>
      </g>

      {/* Нөмрөг — биеийн ард, хоёр тийш дэлгэрсэн */}
      <g className="cmd-cape">
      <path d="M 0,6 L 13,6 L 15,18 L -2,18 z" fill={CAPE_DARK} />
      <path d="M 1.5,6 L 11.5,6 L 12.5,17 L 0.5,17 z" fill={CAPE} />
      <path d="M1 8h1v8H1z M12 8h1v9h-1z" fill={GOLD} opacity=".6" />
      </g>

      <g className="cmd-head">
        {/* Өндөр цагаан залаа */}
        <rect x="6.2" y="-10" width="1.6" height="5" fill={HAIR} />
        <rect x="6" y="-5" width="2" height="2.2" fill={CAPE} />
        <rect x="6.4" y="-2.8" width="1.2" height="2.8" fill={GOLD} />

        {/* Алтан дуулга, хар эмжээртэй */}
        <rect x="4" y="0" width="6" height="4" fill={GOLD} />
        <rect x="4" y="0" width="6" height="1" fill={GOLD_LIT} />
        <rect x="3" y="3" width="8" height="1.5" fill={LACQUER} />

        {/* Нүүр — хар хаяавчны доор */}
        <rect x="4" y="4.5" width="6" height="1.5" fill="#0C0A07" />
        <rect className="cmd-eye" x="5" y="4.8" width="1" height="1" fill={GOLD_LIT} />
        <rect className="cmd-eye" x="8" y="4.8" width="1" height="1" fill={GOLD_LIT} />
      </g>

      {/* Хүзүүвч ба хар хуяг, алтан эгнээ */}
      <rect x="3" y="6" width="8" height="1" fill={GOLD} />
      <rect x="2.5" y="7" width="9" height="6" fill={LACQUER} />
      <rect x="2.5" y="8" width="9" height="0.7" fill={GOLD} opacity=".9" />
      <rect x="2.5" y="10" width="9" height="0.7" fill={GOLD} opacity=".9" />
      <rect x="2.5" y="12" width="9" height="0.7" fill={GOLD} opacity=".9" />
      <rect x="5" y="9" width="4" height="3" fill={LACQUER_LIT} />

      {/* Алтан бүс, хар хормой */}
      <rect x="2.5" y="13" width="9" height="1.2" fill={GOLD_LIT} />
      <rect x="3" y="14.2" width="8" height="3" fill={LACQUER} />

      {/* Гар */}
      <rect x="0.8" y="8" width="2" height="5" fill={LACQUER_LIT} />
      <rect x="11.2" y="8" width="2" height="5" fill={LACQUER_LIT} />
      {/* Мөрний алтан ялтас, гэрэл тусах ирмэг */}
      <g className="cmd-shoulders">
        <path d="M0 7h4v2H0z M10 7h4v2h-4z" fill={GOLD} />
        <path d="M0 7h4v1H0z M10 7h4v1h-4z" fill={GOLD_LIT} />
      </g>

      {/* Гутал */}
      <rect x="3" y="17" width="3" height="1" fill={BOOT} />
      <rect x="8" y="17" width="3" height="1" fill={BOOT} />

      {/* Зүүн талд сэлэм */}
      <path d="M 0.8,7 L -2,12 L -0.8,12.8 L 2,8 z" fill={IRON} />
      <rect x="0" y="6" width="2.4" height="2" fill={GOLD} />
    </g>
  );
}
