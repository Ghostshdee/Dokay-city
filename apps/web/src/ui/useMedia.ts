import { useEffect, useRef, useSyncExternalStore } from 'react';

/** Нэг баганатай утасны дэлгэц */
export const PHONE = '(max-width: 640px)';
/** Хажуугийн багана доош буудаг өргөн (styles/layout.css-тэй ижил) */
export const NARROW = '(max-width: 1240px)';

export const useMedia = (query: string) => useSyncExternalStore(
  (notify) => {
    const media = window.matchMedia(query);
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
  },
  () => window.matchMedia(query).matches,
);

/** Хэвтээ гүйдэг мөрөнд (утасны цэс, гэрийн товчнууд) сонгогдсоныг нь харагдуулна */
export function useActiveInView<T extends HTMLElement>(active: string) {
  const row = useRef<T>(null);
  useEffect(() => {
    row.current?.querySelector('[aria-current], [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [active]);
  return row;
}
