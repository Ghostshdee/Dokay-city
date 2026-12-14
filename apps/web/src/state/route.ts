/* Хаяг: `#хуудас/юуг`. Жишээ: #home/engineering (гэр дотор), #tovchoo/§147, #notes/Эхлэх.md.
   Хаягт байгаа тул хөтчийн «буцах» товч ажиллаж, холбоосыг нь хадгалж болно. */
import { useEffect, useState } from 'react';
import { isPage, type PageId } from '../pages/pages.js';

export type Route = { page: PageId; arg: string | null };

export function parseHash(hash: string): Route {
  let text = hash.replace(/^#/, '');
  try { text = decodeURIComponent(text); } catch { /* гараар эвдсэн хаяг — байгаагаар нь */ }
  const cut = text.indexOf('/');
  const page = cut < 0 ? text : text.slice(0, cut);
  if (!isPage(page)) return { page: 'home', arg: null };
  return { page, arg: (cut < 0 ? '' : text.slice(cut + 1)) || null };
}

export const toHash = (page: PageId, arg?: string | null) => `#${page}${arg ? `/${encodeURI(arg)}` : ''}`;

export const go = (page: PageId, arg?: string | null) => { window.location.hash = toHash(page, arg); };

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const sync = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return route;
}
