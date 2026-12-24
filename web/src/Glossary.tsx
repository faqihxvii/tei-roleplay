import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { gloss, lookup, type GlossaryEntry } from './content/glossary';

// Tap-to-explain for economic terms (GDD, "Bahasa dan konten"). A term is a button; its
// explanation opens beneath it and closes on a second tap, a tap elsewhere, or Escape.

export function Term({ entry, children }: { entry: GlossaryEntry; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLSpanElement>(null);
  // On a phone the explanation goes to the browser's top layer, above the docked buttons and any card.
  useLayoutEffect(() => {
    if (!open || !pop.current?.showPopover || !matchMedia('(max-width: 40rem)').matches) return;
    pop.current.popover = 'manual';
    pop.current.showPopover();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [open]);

  return (
    <span className="term-wrap" ref={wrap}>
      <button type="button" className="term" aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)}>
        {children}
      </button>
      {open && (
        <span id={id} ref={pop} role="note" className="term-pop">
          <strong>{entry.term}</strong> {entry.text}
        </span>
      )}
    </span>
  );
}

const LEADING_MARKS = /^[^\s\p{L}\p{N}]+/u;

/** Running text with each glossary term made tappable, once per block. */
export function Glossed({ text }: { text: string }) {
  const pieces = gloss(text);
  return (
    <>
      {pieces.map((piece, i) => {
        if (typeof piece !== 'string') {
          // Punctuation right after a term stays on its line.
          const next = pieces[i + 1];
          return <span key={i} className="term-keep"><Term entry={piece.term}>{piece.text}</Term>{typeof next === 'string' ? next.match(LEADING_MARKS)?.[0] : null}</span>;
        }
        return i > 0 ? piece.replace(LEADING_MARKS, '') : piece;
      })}
    </>
  );
}

/** A row of concept tags; those in the glossary can be tapped. */
export function Concepts({ list, label = 'Konsep' }: { list: string[]; label?: string }) {
  return (
    <p className="concepts">
      <span className="kicker">{label}</span>{' '}
      {list.map(c => {
        const entry = lookup(c);
        return <span key={c} className="concept">{entry ? <Term entry={entry}>{c}</Term> : c}</span>;
      })}
    </p>
  );
}
