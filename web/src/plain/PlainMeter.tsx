import type { CSSProperties } from 'react';
import type { Indicator } from '../../../engine/src/types';
import { INDICATOR_ORDER, isGood, statusOf, ZONES } from '../text';
import { levelWord, METER_KEY, METER_NAME, meterText } from './words';

/** Values 0–10 are eleven equal cells, so a needle at either end still stands wholly on the bar. */
const middleOf = (value: number) => `${((value + 0.5) / 11) * 100}%`;
/** How much of the bar, from its bad end, is danger; the warning cell comes right after. */
const dangerCells = (stat: Indicator) => (ZONES[stat].worseWhen === 'tinggi' ? 11 - ZONES[stat].danger : ZONES[stat].danger + 1);

export interface PlainMeterProps {
  stat: Indicator;
  value: number;
  /** Where it stood before: a thin mark, with a line to the needle. */
  from?: number;
  /** `value` is what a choice would do, not what happened: says membaik or memburuk. */
  preview?: boolean;
  /** Only where it stands now: the move is in the words around it, and still read out in full. */
  brief?: boolean;
  /** What moved it, after "karena"; for a meter that stayed level, who pulled each way. */
  note?: string;
  /** `note` is a full sum of what moved it, so it stands without "karena". */
  exact?: boolean;
  /** Said under it when it is close to its end. */
  warn?: string;
}

/**
 * One country meter as a needle on a bar. Right is always "naik", as the words say; the striped end is
 * danger and the solid cap is where the country falls (Lapangan kerja has none). The word beside it
 * carries the same meaning, so nothing rests on colour.
 */
export function PlainMeter({ stat, value, from = value, preview = false, brief = false, note, exact = false, warn }: PlainMeterProps) {
  const { level } = statusOf(stat, value);
  const moved = value !== from;
  const text = meterText(stat, from, value, preview);
  const tone = preview && moved ? (isGood(stat, value - from) ? 'aman' : 'bahaya') : preview && level !== 'bahaya' ? 'tetap' : level;
  const reason = note && (moved && !exact ? `karena ${note}` : note);
  const zone = ZONES[stat];
  const style = {
    '--meter-from': middleOf(from), '--meter-to': middleOf(value),
    '--meter-left': middleOf(Math.min(from, value)), '--meter-span': `${(Math.abs(value - from) / 11) * 100}%`,
    '--meter-danger': `${(dangerCells(stat) / 11) * 100}%`, '--meter-warning': `${((dangerCells(stat) + 1) / 11) * 100}%`,
  } as CSSProperties;
  return (
    <div
      className={`plain-meter ${tone}${moved ? ' moved' : ''}`}
      style={style}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={10}
      aria-valuenow={value}
      aria-label={`${METER_NAME[stat]} ${preview ? 'perkiraan ' : ''}${value} dari 10, ${text.toLowerCase()}${reason ? `, ${reason}` : ''}${warn ? `. ${warn}` : ''}`}
    >
      <span className="plain-meter-name">{METER_NAME[stat]}</span>
      <span className={`plain-meter-bar ${zone.worseWhen}${zone.collapse === null ? ' no-end' : ''}`}>
        {moved && !brief && <><i className="plain-meter-line" /><i className="plain-meter-was" /></>}
        {/* A new needle per move, so it travels again from the old mark. */}
        <i key={`${from}-${value}`} className="plain-meter-needle" />
      </span>
      <span className="plain-meter-word">{brief ? `${value}, ${levelWord(stat, value).toLowerCase()}` : text}</span>
      {reason && <span className="plain-meter-note">{reason}</span>}
      {warn && <span className="plain-meter-note warn">{warn}</span>}
    </div>
  );
}

/**
 * The country's meters: five across on the projector (`wide`), one per line on a phone. `from` is the
 * board before; `only` keeps the phone to the meters that matter now.
 */
export function PlainMeters({ stats, from, preview, brief, notes, exact, warn, only = INDICATOR_ORDER, wide = false, legend = false }: {
  stats: Record<Indicator, number>;
  from?: Record<Indicator, number>;
  preview?: boolean;
  brief?: boolean;
  notes?: Partial<Record<Indicator, string>>;
  exact?: boolean;
  warn?: Partial<Record<Indicator, string>>;
  only?: readonly Indicator[];
  wide?: boolean;
  /** Adds the one line that explains the colours. */
  legend?: boolean;
}) {
  return (
    <div className={`plain-meters${wide ? ' wide' : ''}`} role="group" aria-label={preview ? 'Perkiraan dampak pada negara' : 'Keadaan negara'}>
      {legend && <p className="plain-meters-key">{METER_KEY}</p>}
      {only.map(stat => <PlainMeter key={stat} stat={stat} value={stats[stat]} from={from?.[stat]} preview={preview} brief={brief} note={notes?.[stat]} exact={exact} warn={warn?.[stat]} />)}
    </div>
  );
}
