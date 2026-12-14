import type { Engine } from '../api/types.js';

/** Одоо ажиллаж байгаа хөдөлгүүрийн нэр дэлгэцэнд */
export const ENGINE_MN: Record<Engine['mode'], string> = {
  demo: 'Жишээ горим', auto: 'Бодит', claude: 'Claude', codex: 'Codex',
};
