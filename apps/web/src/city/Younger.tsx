/** Хоёр дахь хөдөлгүүрийн дүр: ногоон малгай, дархны хормогч, алх. Зөвхөн codexActivity холболттой үед гарна. */
export function Younger({ working = false, title }: { working?: boolean; title?: string }) {
  return (
    <g className={`younger yg-${working ? 'working' : 'idle'}`} shapeRendering="crispEdges">
      {title && <title>{title}</title>}
      <g className="yg-body">
        {/* Ногоон малгай, ил нүүр, ган эмжээр */}
        <rect x="5" y="0" width="4" height="2" fill="#2DA783" />
        <rect x="4" y="2" width="6" height="2" fill="#176952" />
        <rect x="3" y="4" width="8" height="1" fill="#D4E9DF" />
        <rect x="4" y="5" width="6" height="2" fill="#D9AF81" />
        <path d="M5 5h1v1H5z M8 5h1v1H8z" fill="#152B27" />
        <rect x="3" y="7" width="8" height="8" fill="#20876B" />
        <rect x="3" y="7" width="8" height="1" fill="#A9D8C5" />
        {/* Дархны арьсан хормогч, багажны бүс */}
        <path d="M5 8h4v3h1v6H4v-6h1z" fill="#795337" />
        <rect x="3" y="12" width="8" height="1" fill="#D4E9DF" />
        <rect x="6" y="12" width="2" height="2" fill="#E7C579" />
        <rect x="1" y="8" width="2" height="5" fill="#176952" />
        <rect x="1" y="13" width="2" height="1" fill="#D9AF81" />
        <rect x="3" y="17" width="3" height="1" fill="#263A34" />
        <rect x="8" y="17" width="3" height="1" fill="#263A34" />
        <g className="yg-hammer">
          <rect x="11" y="8" width="2" height="4" fill="#2DA783" />
          <rect x="12" y="6" width="1" height="7" fill="#B88A52" />
          <rect x="10" y="4" width="5" height="3" fill="#B8D9D0" />
          <rect x="10" y="4" width="5" height="1" fill="#EEFFF6" />
          <rect x="11" y="11" width="2" height="2" fill="#D9AF81" />
        </g>
      </g>
      {/* Жижиг дөш, цохилтоор асах оч */}
      <path d="M14 13h7l-2 2h-2v2h3v1h-7v-1h2v-2h-1z" fill="#718F88" />
      <rect x="14" y="13" width="6" height="1" fill="#CFE9DF" />
      <g className="yg-sparks" fill="#FFE4A0">
        <rect x="16" y="10" width="1" height="1" />
        <rect x="19" y="9" width="1" height="1" />
        <rect x="21" y="11" width="1" height="1" />
      </g>
    </g>
  );
}
