import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ROLE_CODE, ROLE_COLOR, ROLE_INK, ROLE_LABEL } from '../../engine/src/content/roles';
import { INDICATORS, type Indicator, type Role, type Stat } from '../../engine/src/types';
import type { EffectView, PublicStats } from '../../room/src/views';
import { CrisisArt, Portrait, type Expression } from './art';
import { AnimatedNumber, useReducedMotion } from './motion';
import { formatSeconds, useSecondsLeft } from './socket';
import { BOARD_LEGEND, changeWord, goodWhen, INDICATOR_LABEL, INDICATOR_MEANING, INDICATOR_ORDER, INDICATOR_SHORT, isGood, signed, STATUS_WORD, statusOf, ZONES } from './text';

/**
 * Keeps the page title on where the class is and says each change once through a polite live region,
 * so a screen reader hears "Tahun 2 · Rapat tim" when the step moves on.
 */
export function StepAnnouncer({ label }: { label: string }) {
  useEffect(() => { document.title = `${label} · TEI`; }, [label]);
  return <p className="sr-only" aria-live="polite" aria-atomic="true">{label}</p>;
}

/** Spread on any element that draws a role: fill, text colour on the fill, and the role's pattern. */
export const roleProps = (role: Role) => ({
  'data-role': role,
  style: { ['--role' as string]: ROLE_COLOR[role], ['--role-ink' as string]: ROLE_INK[role] },
});

/** The TEI lockup from economic.co.id: the red TEI square and the name in three lines. */
export function TeiLogo({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={`tei-logo${inverse ? ' inverse' : ''}`} role="img" aria-label="The Economic Influence">
      <span className="tei-mark" aria-hidden="true">TEI</span>
      <span className="tei-word" aria-hidden="true"><span>The</span><span>Economic</span><span>Influence</span></span>
    </span>
  );
}

export function RoleMark({ role, small = false }: { role: Role; small?: boolean }) {
  return (
    <span className={`role-mark${small ? ' small' : ''}`} {...roleProps(role)} aria-hidden="true">
      {ROLE_CODE[role]}
    </span>
  );
}

export function RoleName({ role }: { role: Role }) {
  return <span className="role-name"><RoleMark role={role} small />{ROLE_LABEL[role]}</span>;
}

/**
 * The public board: five indicators on 0–10 plus the policy rate. Each bar is ten cells; the danger
 * cells are outlined in red, a red cap marks the collapse end, an arrow names the good end, and a
 * status word says how safe the indicator is right now, so a bar reads at a glance and without colour.
 */
export function Board({ stats, compact = false, strip = false, changes }: { stats: PublicStats; compact?: boolean; strip?: boolean; changes?: Partial<Record<keyof PublicStats, number>> }) {
  return (
    <section className={`board${compact || strip ? ' compact' : ''}${strip ? ' strip' : ''}`} aria-label="Papan Negara">
      {INDICATOR_ORDER.map(stat => {
        const value = stats[stat];
        const z = ZONES[stat];
        const status = statusOf(stat, value);
        const good = goodWhen(stat);
        const change = changes?.[stat];
        const inDanger = (n: number) => (z.worseWhen === 'tinggi' ? n >= z.danger : n <= z.danger);
        const cap = z.collapse !== null && <span className={`gauge-cap ${z.worseWhen}`} aria-hidden="true" />;
        const pill = <span className={`gauge-status ${status.level}`}>{strip ? STATUS_WORD[status.level] : status.label}</span>;
        const arrow = <span className="gauge-good">{good === 'rendah' ? '← baik' : 'baik →'}</span>;
        const spoken = `${INDICATOR_LABEL[stat]} ${value} dari 10, ${good} lebih baik, ${status.level}${status.level === 'aman' ? `, ${status.stepsToDanger} lagi ke bahaya` : ''}`;
        return (
          <div key={stat} className={`gauge ${status.level}`}>
            <div className="gauge-head">
              <span className="gauge-label">{INDICATOR_LABEL[stat]}</span>
              <span className="gauge-value">
                <AnimatedNumber value={value} /><small>/10</small>
                {change ? <span className={`delta ${(z.worseWhen === 'tinggi') === change < 0 ? 'up' : 'down'}`}>{signed(change)}</span> : null}
              </span>
            </div>
            {!compact && !strip && <p className="gauge-meaning">{INDICATOR_MEANING[stat]}</p>}
            <div className="gauge-track" role="meter" aria-valuemin={0} aria-valuemax={10} aria-valuenow={value} aria-label={spoken}>
              {z.worseWhen === 'rendah' && cap}
              <span className="gauge-cells" aria-hidden="true">
                {Array.from({ length: 10 }, (_, i) => <span key={i} className={`gauge-cell${i < value ? ' on' : ''}${inDanger(i + 1) ? ' zone' : ''}`} />)}
              </span>
              {z.worseWhen === 'tinggi' && cap}
            </div>
            <div className="gauge-foot">{good === 'rendah' ? <>{arrow}{pill}</> : <>{pill}{arrow}</>}</div>
          </div>
        );
      })}
      <div className="gauge bunga">
        <div className="gauge-head">
          <span className="gauge-label">Suku bunga</span>
          <span className="gauge-value">{stats.bunga}<small>/5</small></span>
        </div>
        {!compact && !strip && <p className="gauge-meaning">Bunga pinjaman dari Bank Sentral</p>}
      </div>
    </section>
  );
}

const isIndicator = (stat: Stat): stat is Indicator => (INDICATORS as readonly Stat[]).includes(stat);

/** The effects a Meters row cannot show: private resources such as Modal or Solidaritas. */
export const otherEffects = (effects: EffectView[]) => effects.filter(e => !isIndicator(e.stat));

/**
 * The five indicators as small columns. `effects` previews a card in the server's arrows (direction
 * only, never a number); `changes` shows what really moved ("naik 1"). Green is good and red is bad,
 * always beside an arrow or a word. `wide` is the projector's row of bars with full names.
 */
export function Meters({ stats, effects = [], changes, wide = false }: { stats: PublicStats; effects?: EffectView[]; changes?: Partial<Record<Indicator, number>>; wide?: boolean }) {
  return (
    <div className={`meters${wide ? ' wide' : ''}`} role="group" aria-label="Keadaan negara">
      {INDICATOR_ORDER.map(stat => {
        const value = stats[stat];
        const status = statusOf(stat, value);
        const effect = effects.find(e => e.stat === stat);
        const change = changes?.[stat];
        const move = effect ? { good: effect.good, text: effect.arrows, spoken: `perkiraan ${effect.up ? 'naik' : 'turun'}` }
          : change ? { good: isGood(stat, change), text: changeWord(change), spoken: changeWord(change) } : null;
        const spoken = [`${INDICATOR_LABEL[stat]} ${value} dari 10`, move && `${move.spoken}, ${move.good ? 'baik' : 'buruk'} untuk negara`, STATUS_WORD[status.level].toLowerCase()].filter(Boolean).join(', ');
        return (
          <div key={stat} className={`meter ${status.level}${move ? (move.good ? ' good' : ' bad') : ''}`} role="meter" aria-valuemin={0} aria-valuemax={10} aria-valuenow={value} aria-label={spoken} style={{ '--level': `${value * 10}%` } as CSSProperties}>
            <span className={`meter-change${move ? (move.good ? ' good' : ' bad') : ''}`}>{move ? move.text : wide && changes ? 'tetap' : ''}</span>
            <span className="meter-track"><span className="meter-fill" /></span>
            <span className="meter-name">{wide ? INDICATOR_LABEL[stat] : INDICATOR_SHORT[stat]}</span>
            {status.level !== 'aman' && <span className={`meter-status ${status.level}`}>{STATUS_WORD[status.level]}</span>}
          </div>
        );
      })}
    </div>
  );
}

/** One change as a pill: "Harga naik 1" from an amount, or "Modal ▲▲" from the server's arrows. */
export function EffectChip(props: { effect: EffectView } | { stat: Indicator; amount: number }) {
  if ('effect' in props) {
    const { label, arrows, up, good } = props.effect;
    return <span className={`chip-effect ${good ? 'good' : 'bad'}`}>{label}&nbsp;<span aria-hidden="true">{arrows}</span><span className="sr-only">{up ? 'naik' : 'turun'}</span></span>;
  }
  const { stat, amount } = props;
  return <span className={`chip-effect ${isGood(stat, amount) ? 'good' : 'bad'}`}>{INDICATOR_LABEL[stat]} {changeWord(amount)}</span>;
}

/**
 * A card with a face on it: the picture (a role's caricature, and a crisis illustration when given)
 * above the words. It fills the height its flex parent leaves; `stacked` shows more cards behind it.
 */
export function FaceCard({ role, expression, crisisId, tint = 'merahMuda', stacked = false, className = '', children }: {
  role?: Role;
  expression?: Expression;
  crisisId?: string;
  tint?: 'merahMuda' | 'muda' | 'peran';
  stacked?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const card = (
    <article className={`face-card${stacked ? ' stacked' : ''} ${className}`} {...(role ? roleProps(role) : {})}>
      <div className={`face-card-picture${tint === 'merahMuda' ? '' : ` ${tint}`}`}>
        {crisisId && <CrisisArt id={crisisId} />}
        {role && <Portrait role={role} expression={expression} />}
      </div>
      {children && <div className="face-card-body">{children}</div>}
    </article>
  );
  return stacked ? <div className="face-deck">{card}</div> : card;
}

export interface TicketHalf {
  /** Whose colour and face the half carries. */
  role: Role;
  /** "Kamu dapat", or the team's name. */
  label: string;
  text: string;
  expression?: Expression;
  /** A result on the half, e.g. "Ditepati +1". */
  note?: string;
}

/**
 * A deal between two teams, one half each. On a phone the halves stack ("Kamu dapat" over "Kamu
 * janji"); `wide` puts them side by side on the projector, `compact` drops the faces for lists, and
 * `torn` pulls a broken deal apart.
 */
export function Ticket({ halves, wide = false, compact = false, torn = false }: { halves: [TicketHalf, TicketHalf]; wide?: boolean; compact?: boolean; torn?: boolean }) {
  return (
    <div className={`ticket${wide ? ' wide' : ''}${compact ? ' compact' : ''}${torn ? ' torn' : ''}`}>
      {halves.map((half, i) => (
        <div key={i} className="ticket-half" {...roleProps(half.role)}>
          <div className="ticket-words">
            <p className="ticket-label">{half.label}</p>
            <p className="ticket-text">{half.text}</p>
            {half.note && <p className="ticket-note">{half.note}</p>}
          </div>
          {!compact && <Portrait role={half.role} expression={half.expression} />}
        </div>
      ))}
    </div>
  );
}

/** The rubber stamp ("SAH"). `small` sits in the corner of a positioned card. */
export function Stamp({ children, small = false }: { children: ReactNode; small?: boolean }) {
  return <div className={`stamp${small ? ' small' : ''}`} role={small ? undefined : 'status'}>{children}</div>;
}

/** A big answer: a native radio (or checkbox) under a whole-card target. Group them in a fieldset with class "tiles". */
export function OptionTile({ name, checked, onChange, title, note, letter, votes = 0, disabled = false, type = 'radio' }: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: ReactNode;
  /** What it does, or why it cannot be chosen. */
  note?: ReactNode;
  letter?: string;
  votes?: number;
  disabled?: boolean;
  type?: 'radio' | 'checkbox';
}) {
  return (
    <label className={`tile${checked ? ' on' : ''}${disabled ? ' off' : ''}`}>
      <input type={type} name={name} checked={checked} onChange={onChange} disabled={disabled} />
      {letter && <span className="slot" aria-hidden="true">{letter}</span>}
      <span className="tile-body">
        <span className="tile-title">{title}</span>
        {note && <span className="tile-note">{note}</span>}
      </span>
      {votes > 0 && <span className="votes" aria-label={`${votes} suara`}>{votes}</span>}
      <span className="tile-mark" aria-hidden="true">{checked ? '✓' : ''}</span>
    </label>
  );
}

/** How to read the board, taught once on the projector briefing and kept in the phone's team sheet. */
export function BoardLegend({ className = '' }: { className?: string }) {
  return (
    <div className={`board-legend ${className}`}>
      <p className="kicker">Cara membaca papan negara</p>
      <ul>{BOARD_LEGEND.map(line => <li key={line}>{line}</li>)}</ul>
    </div>
  );
}

/** The step's countdown; `round` is the projector's big clock face. */
export function Timer({ endsAt, pausedMs, now, round = false }: { endsAt: number | null; pausedMs: number | null; now: () => number; round?: boolean }) {
  const seconds = useSecondsLeft(endsAt, now);
  const shape = round ? ' round' : '';
  if (pausedMs !== null) return <span className={`timer${shape} paused`}>Jeda {formatSeconds(Math.ceil(pausedMs / 1000))}</span>;
  if (seconds === null) return null;
  // Screen readers hear only the last 30 and 10 seconds (GDD, "Waktu dan gerak").
  const announce = seconds === 30 || seconds === 10;
  return (
    <span className={`timer${shape}${seconds <= 10 ? ' urgent' : ''}`}>
      <span aria-hidden="true">{formatSeconds(seconds)}</span>
      <span className="sr-only" aria-live="polite">{announce ? `${seconds} detik lagi` : ''}</span>
    </span>
  );
}

/** Press and hold for a second to confirm; a tap does nothing (GDD, "Momen kunci": tombol SAH). */
export function HoldButton({ label, onConfirm, disabled = false, ms = 1000 }: { label: ReactNode; onConfirm: () => void; disabled?: boolean; ms?: number }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = () => {
    if (disabled || timer.current) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      navigator.vibrate?.(120);
      onConfirm();
    }, ms);
  };
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  useEffect(() => cancel, []);
  return (
    <button
      type="button"
      className={`btn hold${holding ? ' holding' : ''}`}
      style={{ ['--hold-ms' as string]: `${ms}ms` }}
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') cancel(); }}
      onContextMenu={e => e.preventDefault()}
      aria-describedby="hold-hint"
    >
      <span className="hold-fill" aria-hidden="true" />
      <span className="hold-label">{label}</span>
      <span id="hold-hint" className="sr-only">Tahan tombol selama satu detik untuk mengesahkan.</span>
    </button>
  );
}

/** Steps a list forward on a timer, for the dramatic reveal; reduced motion shows everything at once. */
export function useSequence(length: number, intervalMs: number, key: unknown): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? length : 0);
  useEffect(() => {
    if (reduced) { setShown(length); return; }
    setShown(0);
    let i = 0;
    const id = setInterval(() => {
      i++;
      setShown(i);
      if (i >= length) clearInterval(id);
    }, intervalMs);
    return () => clearInterval(id);
  }, [key, length, intervalMs, reduced]);
  return shown;
}
