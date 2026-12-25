import { ROLE_LABEL } from '../../../engine/src/content/roles';
import { RULES } from '../../../engine/src/rules';
import { INDICATORS, type Indicator, type Role, type Stat } from '../../../engine/src/types';
import { isGood, STATUS_WORD, statusOf, ZONES } from '../text';

// Mode Pemula's words for the country: consequences as "Harga turun", never as arrows or numbers.
// How safe a meter is comes from statusOf and ZONES in text.ts, so both modes judge it the same way.

export interface Change { stat: Stat; amount: number }

export const METER_NAME: Record<Indicator, string> = {
  harga: 'Harga',
  kerja: 'Lapangan kerja',
  kas: 'Kas negara',
  kepercayaan: 'Kepercayaan',
  keresahan: 'Keresahan',
};

/** How to read the meters: on the phone beside "Negara 6/10", and on the projector. */
export const METER_HINT = 'Makin hijau, angka negara naik.';
export const METER_KEY = 'Makin hijau, makin sejahtera. Mentok merah, negara runtuh.';

/** Whose private number each one is, and what that team calls it. */
export const PRIVATE_NAME: Record<Exclude<Stat, Indicator>, { owner: Role; own: string; other: string }> = {
  modal: { owner: 'pengusaha', own: 'modalmu', other: 'modal' },
  solidaritas: { owner: 'buruh', own: 'kekompakan timmu', other: 'kekompakan' },
  kredibilitas: { owner: 'bankSentral', own: 'nama baikmu', other: 'nama baik' },
  tabungan: { owner: 'masyarakat', own: 'tabunganmu', other: 'tabungan' },
};

const isPublic = (stat: Stat): stat is Indicator => (INDICATORS as readonly Stat[]).includes(stat);

/** A stat mid-sentence, as `role` reads it: "harga", "modalmu", "modal Pengusaha". */
export function statName(stat: Stat, role?: Role): string {
  if (isPublic(stat)) return stat === 'kas' ? 'kas' : METER_NAME[stat].toLowerCase();
  const { owner, own, other } = PRIVATE_NAME[stat];
  return owner === role ? own : `${other} ${ROLE_LABEL[owner]}`;
}

/** Whether a change is good news: falling Harga and Keresahan are, everything else should rise. */
export const isGoodChange = ({ stat, amount }: Change) => (isPublic(stat) ? isGood(stat, amount) : amount > 0);

/** "naik", "naik banyak", "melonjak" and the way down. "Anjlok" sounds bad, so a good fall is "turun jauh". */
export function changeVerb(change: Change): string {
  const { amount } = change;
  const size = Math.min(Math.abs(amount), 3);
  if (size === 0) return 'tetap';
  if (amount > 0) return ['naik', 'naik banyak', 'melonjak'][size - 1]!;
  return ['turun', 'turun banyak', isGoodChange(change) ? 'turun jauh' : 'anjlok'][size - 1]!;
}

export const list = (names: string[]) => (names.length < 3 ? names.join(' dan ') : `${names.slice(0, -1).join(', ')}, dan ${names.at(-1)}`);

export const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
export const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Changes as one phrase: "Harga dan keresahan turun, kepercayaan naik". Empty when nothing changes. */
export function phrase(changes: readonly Change[], role?: Role): string {
  // Another team's own number means nothing to this reader: it moves neither the country nor any points here.
  const byVerb = new Map<string, string[]>();
  for (const change of changes) {
    if (!change.amount || (role && !isPublic(change.stat) && PRIVATE_NAME[change.stat].owner !== role)) continue;
    const verb = changeVerb(change);
    byVerb.set(verb, [...(byVerb.get(verb) ?? []), statName(change.stat, role)]);
  }
  return upperFirst([...byVerb].map(([verb, names]) => `${list(names)} ${verb}`).join(', '));
}

/** The good and the bad side of a choice, each as one phrase. */
export const goodAndBad = (changes: readonly Change[], role?: Role) => ({
  good: phrase(changes.filter(isGoodChange), role),
  bad: phrase(changes.filter(c => !isGoodChange(c)), role),
});

/** How safe a meter is, in one word; at the collapse end itself it says what happened. */
export function levelWord(stat: Indicator, value: number): string {
  const { level } = statusOf(stat, value);
  return level === 'kolaps' ? (ZONES[stat].worseWhen === 'tinggi' ? 'Mentok' : 'Habis') : STATUS_WORD[level];
}

/** What will push Keresahan up by itself at the year's end, whatever the teams choose (game.ts, step 5). */
export function unrestPushes(stats: Record<Indicator, number>): string[] {
  const { harga, kerja, kepercayaan } = RULES.zonaResah;
  return [stats.harga >= harga && 'harga tinggi', stats.kerja <= kerja && 'pengangguran', stats.kepercayaan <= kepercayaan && 'kepercayaan rendah'].filter(w => w !== false);
}

const endWord = (stat: Indicator) => (ZONES[stat].worseWhen === 'tinggi' ? 'mentok' : 'habis');
/** One bad choice, or one bad year, from the end. */
const NEAR_END = 2;

/** The meters a team must not lose sight of while choosing: in danger, or about to be pushed there. */
export function alarms(stats: Record<Indicator, number>): { stats: Indicator[]; warn: Partial<Record<Indicator, string>> } {
  const pushes = unrestPushes(stats);
  const warn: Partial<Record<Indicator, string>> = {};
  for (const stat of INDICATORS) {
    const { collapse } = ZONES[stat];
    if (collapse === null) continue;
    if (Math.abs(stats[stat] - collapse) <= NEAR_END) warn[stat] = `${upperFirst(statName(stat))} ${stats[stat] === collapse ? 'sudah' : 'hampir'} ${endWord(stat)}.`;
  }
  if (pushes.length && stats.keresahan + pushes.length >= 10 - NEAR_END) {
    warn.keresahan = `${warn.keresahan ? `${stats.keresahan >= 10 ? 'Sudah' : 'Hampir'} mentok! ` : ''}Akhir tahun naik karena ${list(pushes)}.`;
  }
  return { stats: INDICATORS.filter(stat => warn[stat] || ['bahaya', 'kolaps'].includes(statusOf(stat, stats[stat]).level)), warn };
}

/** Meters that would stand at their end after `changes` and what the year's end adds by itself. */
export function ruins(stats: Record<Indicator, number>, changes: readonly Change[], year: number): Indicator[] {
  const bill: Change[] = year >= RULES.eskalasiKrisisMulaiTahun ? [{ stat: 'kas', amount: -RULES.bebanRutinKas }] : [];
  const after = previewStats(stats, [...changes, ...bill]);
  const end = previewStats(after, [{ stat: 'keresahan', amount: unrestPushes(after).length }]);
  return INDICATORS.filter(stat => statusOf(stat, end[stat]).level === 'kolaps');
}

/** What a meter says beside its bar. `preview` is a choice not made yet: which way it goes, and whether it ends in danger. */
export function meterText(stat: Indicator, from: number, to: number, preview = false): string {
  const level = levelWord(stat, to).toLowerCase();
  if (!preview) return from === to ? upperFirst(level) : `${to > from ? 'Naik' : 'Turun'}, ${level}`;
  if (from === to) return level === 'aman' || level === 'waspada' ? 'tetap' : `tetap ${level}`;
  const way = isGood(stat, to - from) ? 'membaik' : 'memburuk';
  const after = statusOf(stat, to).level;
  if (after === 'aman' || after === 'waspada') return way;
  return `${way}, ${way === 'membaik' && after === statusOf(stat, from).level ? 'masih ' : ''}${level}`;
}

/** The board if only these changes happened, kept on the 0–10 scale. */
export function previewStats<S extends Record<Indicator, number>>(stats: S, changes: readonly Change[]): S {
  const out: Record<Indicator, number> = { ...stats };
  for (const { stat, amount } of changes) if (isPublic(stat)) out[stat] = Math.min(10, Math.max(0, out[stat] + amount));
  return { ...stats, ...out };
}
