/* Markdown бичвэрийг (тэмдэглэл, номын хэсэг, агентын хариу) дэлгэцэнд гаргана. markdown.ts задалж,
   энд React элемент болгоно: HTML шууд оруулахгүй тул бичвэр доторх скрипт хэзээ ч ажиллахгүй. */
import { createElement, Fragment, useMemo, type ReactNode } from 'react';
import { toHash } from '../state/route.js';
import { useCity } from '../state/useCity.js';
import { parseMarkdown, type Block, type Inline } from './markdown.js';
import { splitSections } from './sections.js';

type Wiki = {
  /** [[холбоос]] дарахад */
  open: (target: string) => void;
  /** Тийм тэмдэглэл байгаа эсэх */
  has: (target: string) => boolean;
};
type Options = { wiki?: Wiki; refs: boolean };

const CALLOUT_MN: Record<string, string> = {
  info: 'Мэдээлэл', note: 'Тэмдэглэл', tip: 'Зөвлөгөө', important: 'Чухал', warning: 'Анхааруулга',
  caution: 'Болгоомжил', danger: 'Аюул', success: 'Амжилт', question: 'Асуулт', example: 'Жишээ', quote: 'Ишлэл',
};

function inline(list: Inline[], o: Options): ReactNode {
  return list.map((x, i) => {
    switch (x.t) {
      case 'text': return !o.refs ? <Fragment key={i}>{x.v}</Fragment> : splitSections(x.v).map((part, k) => (
        typeof part === 'string' ? part
          : <a key={`${i}-${k}`} href={toHash('tovchoo', `§${part.n}`)} data-ref={part.n}>{part.label}</a>
      ));
      case 'br': return <br key={i} />;
      case 'b': return <strong key={i}>{inline(x.c, o)}</strong>;
      case 'i': return <em key={i}>{inline(x.c, o)}</em>;
      case 's': return <s key={i}>{inline(x.c, o)}</s>;
      case 'code': return <code key={i}>{x.v}</code>;
      case 'link': return <a key={i} href={x.href} target="_blank" rel="noopener noreferrer">{inline(x.c, o)}</a>;
      case 'wiki':
        if (!o.wiki) return <Fragment key={i}>{x.label}</Fragment>;
        return o.wiki.has(x.target)
          ? <button key={i} type="button" className="md-wiki" onClick={() => o.wiki!.open(x.target)}>{x.label}</button>
          : <span key={i} className="md-wiki missing" title="Ийм тэмдэглэл алга">{x.label}</span>;
    }
  });
}

function block(b: Block, i: number, o: Options): ReactNode {
  switch (b.t) {
    case 'h':
      /* Хуудасны нэр h1, самбарынх h2 тул бичвэрийн гарчиг h3-аас эхэлнэ */
      return createElement(`h${Math.min(6, b.level + 2)}`, { key: i, className: 'md-h' }, inline(b.c, o));
    case 'p': return <p key={i}>{inline(b.c, o)}</p>;
    case 'ul':
    case 'ol':
      return createElement(b.t, { key: i, className: 'md-list' }, b.items.map((it, k) => (
        <li key={k} style={it.depth ? { marginLeft: `${it.depth * 1.2}em` } : undefined} className={it.checked !== undefined ? 'md-task' : undefined}>
          {it.checked !== undefined && (
            <input type="checkbox" checked={it.checked} readOnly disabled aria-label={it.checked ? 'дууссан' : 'хийгдээгүй'} />
          )}
          {inline(it.c, o)}
        </li>
      )));
    case 'quote':
      return b.kind ? (
        <aside key={i} className={`md-callout md-${b.kind}`}>
          <p className="md-callout-title">{b.title.length ? inline(b.title, o) : (CALLOUT_MN[b.kind] ?? b.kind)}</p>
          {b.body.map((x, k) => block(x, k, o))}
        </aside>
      ) : <blockquote key={i}>{b.body.map((x, k) => block(x, k, o))}</blockquote>;
    case 'code':
      return <pre key={i} className="md-code" tabIndex={0}><code>{b.v}</code></pre>;
    case 'table':
      return (
        <div key={i} className="md-table" tabIndex={0} role="region" aria-label="Хүснэгт">
          <table>
            <thead><tr>{b.head.map((c, k) => <th key={k} scope="col">{inline(c, o)}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{inline(c, o)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case 'hr': return <hr key={i} />;
    case 'meta':
      return (
        <details key={i} className="md-meta">
          <summary>Файлын мэдээлэл</summary>
          <pre>{b.v}</pre>
        </details>
      );
  }
}

export function NoteText({ text, wiki }: { text: string; wiki?: Wiki }) {
  const { city } = useCity();
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return <div className="md">{blocks.map((b, i) => block(b, i, { wiki, refs: city.tovchoo }))}</div>;
}
