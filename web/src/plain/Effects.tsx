import type { ReactNode } from 'react';
import type { Role } from '../../../engine/src/types';
import type { Gamble } from '../../../room/src/views';
import { goodAndBad, lowerFirst, phrase, type Change } from './words';

export type EffectKind = 'baik' | 'buruk' | 'nanti' | 'misi' | 'mungkin';

/** Read out before the text, since the icon is the only other sign of good or bad. */
const SPOKEN: Record<EffectKind, string> = { baik: 'Baik: ', buruk: 'Buruk: ', nanti: 'Nanti: ', misi: 'Misi: ', mungkin: 'Belum pasti: ' };

const SHAPE: Record<EffectKind, ReactNode> = {
  baik: <path d="M3 8.5l3.2 3.2L13 4.8" />,
  buruk: <path d="M4 4l8 8M12 4l-8 8" />,
  nanti: <><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8l2.2 1.6" /></>,
  mungkin: <><path d="M4.6 5.6a3.4 3.4 0 1 1 5 3c-1 .6-1.6 1-1.6 2" /><path d="M8 13.6v.1" /></>,
  misi: <path d="M8 1.6l1.9 4 4.4.6-3.2 3 .8 4.4L8 11.5l-3.9 2.1.8-4.4-3.2-3 4.4-.6z" fill="currentColor" />,
};

/** Tick, cross, clock, star or question mark; each kind has its own shape, not only its colour. */
export function EffectIcon({ kind }: { kind: EffectKind }) {
  return (
    <svg className={`plain-icon ${kind}`} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {SHAPE[kind]}
    </svg>
  );
}

/** One line of a list with class "plain-effects": icon and words. Also for promises and mission steps. */
export function EffectRow({ kind, children }: { kind: EffectKind; children: ReactNode }) {
  return <li className={`plain-effect ${kind}`}><EffectIcon kind={kind} /><span><span className="sr-only">{SPOKEN[kind]}</span>{children}</span></li>;
}

function GambleRows({ gamble, role }: { gamble: Gamble; role?: Role }) {
  return (
    <>
      <EffectRow kind="mungkin">Kalau berhasil: {lowerFirst(phrase(gamble.berhasil, role))}</EffectRow>
      <EffectRow kind="buruk">Kalau ketahuan: {lowerFirst(phrase(gamble.ketahuan, role))}</EffectRow>
    </>
  );
}

/**
 * What a choice does, in words: good on one line, bad on the next, next year's last. `role` is the
 * reader's team, so its own number reads "modalmu". `children` adds rows of the same kind.
 */
export function Effects({ now, later = [], gamble, role, lastYear = false, children }: {
  now: readonly Change[];
  later?: readonly Change[];
  /** A bribe: told as its two outcomes, instead of `now`. */
  gamble?: Gamble | null;
  role?: Role;
  /** In the final year a delayed effect lands after the game is over. */
  lastYear?: boolean;
  children?: ReactNode;
}) {
  const { good, bad } = goodAndBad(gamble ? [] : now, role);
  const next = phrase(later, role);
  return (
    <ul className="plain-effects">
      {good && <EffectRow kind="baik">{good}</EffectRow>}
      {bad && <EffectRow kind="buruk">{bad}</EffectRow>}
      {gamble && <GambleRows gamble={gamble} role={role} />}
      {next && <EffectRow kind="nanti">{lastYear ? 'Hasilnya datang setelah permainan selesai' : `Tahun depan: ${lowerFirst(next)}`}</EffectRow>}
      {!good && !bad && !next && !gamble && <li className="plain-effect">Tidak mengubah negara</li>}
      {children}
    </ul>
  );
}
