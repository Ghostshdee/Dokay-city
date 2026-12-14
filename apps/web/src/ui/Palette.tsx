/* Хайлтын цонх (Ctrl+K). Гараар бүрэн удирдагдана: ↑↓ сонгох, Enter нээх, Esc хаах.
   Хаахад өмнөх байрлал руугаа фокус буцна. */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { search, type Command } from './command-palette.js';

type Props = { open: boolean; onClose: () => void; commands: Command[] };

export function Palette({ open, onClose, commands }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLElement | null>(null);

  const found = useMemo(() => search(query, commands), [query, commands]);

  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement as HTMLElement | null;
    setQuery('');
    setActive(0);
    input.current?.focus();
    return () => back.current?.focus?.();
  }, [open]);

  useEffect(() => { setActive(0); }, [query]);

  useEffect(() => {
    document.getElementById(`pal-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  function run(c: Command | undefined) {
    if (!c) return;
    back.current = null;          /* команд өөрөө фокусыг шийднэ (жишээ нь даалгаврын талбар) */
    onClose();
    c.run();
  }

  function onKey(e: KeyboardEvent) {
    const n = found.length;
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown' && n) { e.preventDefault(); setActive((a) => (a + 1) % n); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); setActive((a) => (a - 1 + n) % n); }
    else if (e.key === 'Enter') { e.preventDefault(); run(found[active]); }
    else if (e.key === 'Tab') e.preventDefault();      /* фокус цонхноос гарахгүй */
  }

  return (
    <div className="pal-back" onMouseDown={onClose}>
      <div
        className="pal"
        role="dialog"
        aria-modal="true"
        aria-label="Хайлтын цонх"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKey}
      >
        <input
          ref={input}
          className="pal-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Гэр, агент, хуудас, даалгавар хайх…"
          role="combobox"
          aria-expanded="true"
          aria-controls="pal-list"
          aria-autocomplete="list"
          aria-activedescendant={found.length ? `pal-${active}` : undefined}
          aria-label="Хотоос хайх"
        />
        <ul className="pal-list" id="pal-list" role="listbox" aria-label="Хайлтын дүн">
          {found.map((c, i) => (
            <li key={c.id} role="presentation">
              {(i === 0 || found[i - 1]!.group !== c.group) && (
                <div className="pal-group" aria-hidden="true">{c.group}</div>
              )}
              <div
                id={`pal-${i}`}
                role="option"
                aria-selected={i === active}
                className="pal-item"
                onMouseMove={() => setActive(i)}
                onClick={() => run(c)}
              >
                <span className="pal-label">{c.label}</span>
                {c.hint && <span className="pal-hint">{c.hint}</span>}
              </div>
            </li>
          ))}
          {found.length === 0 && <li className="pal-empty" role="presentation">Олдсонгүй. Өөр үгээр хайгаарай.</li>}
        </ul>
        <p className="pal-foot" aria-hidden="true">↑↓ сонгох · Enter нээх · Esc хаах</p>
      </div>
    </div>
  );
}
