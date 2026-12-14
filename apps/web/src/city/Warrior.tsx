/* Харуул — гэр бүрийн хаалганы хоёр талд. Төмөр дуулга, ялтсан хуяг, жад, дугуй бамбай.
   Хэмжээ нь бусад дүртэй ижил: 13×18, хөл нь y=18. */

/* Бүх харуул нэг дүрэмт хувцастай — гэрийн өнгөнөөс тод ялгарна */
const ARMOUR = '#7E2230';
const ARMOUR_DARK = '#5A1620';

const IRON = '#9AA6A0';
const IRON_DARK = '#5C6A63';
const IRON_LIT = '#C4CEC8';
const LEATHER = '#4A3826';
const GOLD = '#C9A227';
const BOOT = '#241A12';

type Props = {
  /** Зүүн талын харуул тольдож зогсоно */
  flip?: boolean;
  /** Их гэрийн харуул — алтан эмжээртэй */
  royal?: boolean;
  title?: string;
};

export function Warrior({ flip = false, royal = false, title }: Props) {
  const color = ARMOUR;
  const plate = royal ? IRON_LIT : IRON;
  const trim = royal ? GOLD : IRON_DARK;

  return (
    <g
      className="warrior"
      shapeRendering="crispEdges"
      transform={flip ? 'translate(13 0) scale(-1 1)' : undefined}
    >
      {title && <title>{title}</title>}

      {/* Жад — толгойноос дээш сунана */}
      <rect x="11" y="-4" width="1" height="22" fill={LEATHER} />
      <path d="M 10.5,-9 L 11.5,-4 L 12.5,-9 L 11.5,-11 z" fill={IRON_LIT} />

      {/* Дуулганы залаа */}
      <rect x="6" y="-4" width="2" height="2" fill={color} />
      <rect x="6" y="-2" width="1" height="2" fill={trim} />

      {/* Дуулга */}
      <rect x="4" y="0" width="6" height="4" fill={plate} />
      <rect x="4" y="0" width="6" height="1" fill={IRON_LIT} />
      <rect x="3" y="3" width="8" height="1" fill={trim} />

      {/* Нүүр ба нүд */}
      <rect x="4" y="4" width="6" height="2" fill="#15110C" />
      <rect x="5" y="4" width="1" height="1" fill={GOLD} />
      <rect x="8" y="4" width="1" height="1" fill={GOLD} />

      {/* Хүзүүвч */}
      <rect x="3" y="6" width="8" height="1" fill={plate} />

      {/* Ялтсан хуяг */}
      <rect x="3" y="7" width="8" height="6" fill={color} />
      <rect x="3" y="8" width="8" height="1" fill={plate} opacity=".65" />
      <rect x="3" y="10" width="8" height="1" fill={plate} opacity=".65" />
      <rect x="3" y="12" width="8" height="1" fill={plate} opacity=".65" />

      {/* Бүс */}
      <rect x="3" y="13" width="8" height="1" fill={GOLD} />

      {/* Хормой */}
      <rect x="3" y="14" width="8" height="3" fill={ARMOUR_DARK} />
      <rect x="3" y="15" width="8" height="1" fill={plate} opacity=".5" />

      {/* Гар */}
      <rect x="1" y="8" width="2" height="5" fill={ARMOUR_DARK} />
      <rect x="11" y="8" width="2" height="5" fill={ARMOUR_DARK} />
      <rect x="11" y="13" width="2" height="1" fill={plate} />

      {/* Гутал */}
      <rect x="3" y="17" width="3" height="1" fill={BOOT} />
      <rect x="8" y="17" width="3" height="1" fill={BOOT} />

      {/* Нуруун дээрх сэлэм */}
      <path d="M 12,6 L 14,10 L 13,11 L 11,7 z" fill={IRON_DARK} />
      <rect x="11" y="5" width="2" height="2" fill={LEATHER} />

      {/* Зүүн гарын дугуй бамбай */}
      <circle cx="1.5" cy="10.5" r="4" fill={color} />
      <circle cx="1.5" cy="10.5" r="4" fill="none" stroke={GOLD} strokeWidth="1" />
      <circle cx="1.5" cy="10.5" r="1.4" fill={plate} />
    </g>
  );
}
