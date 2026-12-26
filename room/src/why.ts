import { ROLE_LABEL } from '../../engine/src/content/roles';
import { getCard } from '../../engine/src/content/policies';
import { INDICATORS, type Indicator, type Role, type Stat, type Stats, type YearLog } from '../../engine/src/types';
import { SUAP } from './content/suap';
import { inDanger, worse } from './debrief';
import { cardLabel, causeLabel } from './labels';

// Mode Pemula's answer to "why did the country change?": at most three lines, the biggest first.
// Public by design: only the five country meters are looked at, never a team's own numbers.

export interface WhyLine {
  good: boolean;
  /** The meters this line explains, biggest change first; the web words them (plain/words.ts, phrase). */
  changes: { stat: Indicator; amount: number }[];
  /** What did most of it: "Pemerintah: subsidi cabai", "Pemerintah dan Bank Sentral", "Hasil tahun lalu: …". */
  cause: string;
  /** The teams named in `cause`, so a phone can point out its own. */
  roles: Role[];
}

export interface YearWhy {
  lines: WhyLine[];
  /** For every meter that moved, or was pushed both ways: see noteOn. */
  notes: Partial<Record<Indicator, string>>;
  /** The whole sum behind every meter that was pushed: "Pemerintah +1, harga tinggi +1". */
  sums: Partial<Record<Indicator, string>>;
}

export const MAX_WHY_LINES = 3;

interface Source {
  cause: string;
  /** Short form after "karena". */
  short: string;
  /** Set when the source can share the blame in one sentence; a rule of the country cannot. */
  who: string | null;
  roles: Role[];
}

const lowerFirst = (text: string) => text[0]!.toLowerCase() + text.slice(1);
const upperFirst = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** The country's own rules, short enough to stand beside a team's name. */
const RULE_NAME: Record<string, string> = {
  'sistem:bebanRutin': 'belanja rutin', 'sistem:inflasiBawaan': 'bunga rendah', 'sistem:hargaTinggi': 'harga tinggi', 'sistem:inflasiTabungan': 'harga tinggi',
  'sistem:pengangguran': 'pengangguran', 'sistem:tidakPercaya': 'kepercayaan rendah', 'sistem:labaUsaha': 'laba usaha', 'sistem:gaji': 'gaji',
};

/** A bribe that worked is one choice to the class: its cost to Kas belongs to the response itself. */
const ownCause = (cause: string, log: YearLog) =>
  (cause === 'lobi:berhasil' && log.decisions.pengusaha.cardId ? `kartu:${log.decisions.pengusaha.cardId}` : cause);

/** Plain names start with a capital but are said mid-sentence here. */
const said = (cardId: string) => lowerFirst(cardLabel(cardId));

function sourceOf(cause: string): Source {
  const [kind, ...rest] = cause.split(':');
  const id = rest.join(':');
  switch (kind) {
    case 'kartu': {
      const { role } = getCard(id);
      return { cause: `${ROLE_LABEL[role]}: ${said(id)}`, short: ROLE_LABEL[role], who: ROLE_LABEL[role], roles: [role] };
    }
    case 'jalur': {
      const card = getCard(id.replace(/^kartu:/, ''));
      return { cause: `Hasil tahun lalu: ${said(card.id)}`, short: 'hasil tahun lalu', who: 'hasil tahun lalu', roles: [card.role] };
    }
    case 'krisis': return { cause: 'Krisisnya belum selesai', short: 'krisis', who: 'krisis', roles: [] };
    case 'lobi': {
      const text = SUAP[cause]!;
      return { cause: text, short: lowerFirst(text), who: lowerFirst(text), roles: ['pengusaha'] };
    }
    default: {
      const text = causeLabel(cause);
      return { cause: text, short: lowerFirst(text), who: null, roles: [] };
    }
  }
}

/** Everything that pushed one number up (`sign` 1) or down (−1), the strongest first. */
function pushes(stat: Stat, sign: number, log: YearLog): [cause: string, amount: number][] {
  const sums = new Map<string, number>();
  for (const delta of log.deltas) {
    if (delta.stat !== stat || Math.sign(delta.amount) !== sign) continue;
    const cause = ownCause(delta.cause, log);
    sums.set(cause, (sums.get(cause) ?? 0) + Math.abs(delta.amount));
  }
  return [...sums].sort((a, b) => b[1] - a[1]);
}

/** What did most of one number's change. Two sources are named when neither did more than half of it, and "lainnya" when there were more. */
function mainSource(stat: Stat, net: number, log: YearLog): Source | null {
  const ranked = pushes(stat, Math.sign(net), log);
  const [first, second] = ranked;
  if (!first) return null;
  const top = sourceOf(first[0]);
  const next = second && sourceOf(second[0]);
  const total = ranked.reduce((sum, [, amount]) => sum + amount, 0);
  if (!next?.who || !top.who || next.who === top.who || first[1] * 2 > total) return top;
  const both = ranked.length > 2 ? `${top.who}, ${next.who}, dan lainnya` : `${top.who} dan ${next.who}`;
  return { cause: upperFirst(both), short: both, who: both, roles: [...new Set([...top.roles, ...next.roles])] };
}

/**
 * What moved one number, to follow "karena". One that ended level although it was pushed both ways says
 * on its own who raised it and who lowered it: that is when a team wonders what became of its choice.
 */
export function noteOn(stat: Stat, net: number, log: YearLog): string | null {
  if (net) return mainSource(stat, net, log)?.short ?? null;
  const [up, down] = [1, -1].map(sign => pushes(stat, sign, log)[0]).map(p => p && (RULE_NAME[p[0]] ?? sourceOf(p[0]).who));
  if (!up || !down) return null;
  return up === down ? `${upperFirst(up)} menaikkan lalu menurunkan` : `${upperFirst(up)} menaikkan, ${down} menurunkan`;
}

/** Everything that pushed a meter this year, team by team, so its move can be added up on the phone. */
function sumOf(stat: Indicator, before: number, log: YearLog): string | null {
  const parts = new Map<string, number>();
  for (const { cause, amount } of log.deltas.filter(d => d.stat === stat)) {
    const own = ownCause(cause, log);
    const name = RULE_NAME[own] ?? sourceOf(own).short;
    parts.set(name, (parts.get(name) ?? 0) + amount);
  }
  if (!parts.size) return null;
  const pushed = [...parts.values()].reduce((sum, n) => sum + n, 0);
  const text = [...parts].map(([name, n]) => `${name} ${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`).join(', ');
  // A meter at its end cannot go further, so the sum may be more than the move.
  return upperFirst(pushed === log.statsAfter[stat] - before ? text : `${text}, batangnya mentok`);
}

/** `before` is the board as teams decided: last year's end plus this year's crisis. */
export function yearWhy(log: YearLog, before: Stats): YearWhy {
  const groups = new Map<string, WhyLine & { weight: number }>();
  for (const stat of INDICATORS) {
    const amount = log.statsAfter[stat] - before[stat];
    const source = amount ? mainSource(stat, amount, log) : null;
    if (!source) continue;
    const good = !worse(stat, amount);
    const key = `${good}|${source.cause}`;
    const group = groups.get(key) ?? { good, changes: [], cause: source.cause, roles: source.roles, weight: 0 };
    group.changes.push({ stat, amount });
    // A meter that got worse and stands in danger is told first, however small the step.
    group.weight += Math.abs(amount) + (!good && inDanger(stat, log.statsAfter[stat]) ? 10 : 0);
    groups.set(key, group);
  }
  const ranked = [...groups.values()].sort((a, b) => b.weight - a.weight);
  const notes: YearWhy['notes'] = {};
  const sums: YearWhy['sums'] = {};
  for (const stat of INDICATORS) {
    const note = noteOn(stat, log.statsAfter[stat] - before[stat], log);
    if (note) notes[stat] = note;
    const sum = sumOf(stat, before[stat], log);
    if (sum) sums[stat] = sum;
  }
  const lines = ranked.slice(0, MAX_WHY_LINES).map(({ good, changes, cause, roles }) =>
    ({ good, changes: changes.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)), cause, roles }));
  return { lines, notes, sums };
}
