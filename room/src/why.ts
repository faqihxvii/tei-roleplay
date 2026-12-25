import { ROLE_LABEL } from '../../engine/src/content/roles';
import { getCard } from '../../engine/src/content/policies';
import { INDICATORS, type Indicator, type Role, type Stats, type YearLog } from '../../engine/src/types';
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
  /** For the meters that moved but did not fit in `lines`: what moved them, to follow "karena". */
  notes: Partial<Record<Indicator, string>>;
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
      const text = id === 'terbongkarSusulan' ? 'suap Pengusaha tahun lalu terbongkar' : 'suap Pengusaha terbongkar';
      return { cause: upperFirst(text), short: text, who: text, roles: ['pengusaha'] };
    }
    default: {
      const text = causeLabel(cause);
      return { cause: text, short: lowerFirst(text), who: null, roles: [] };
    }
  }
}

/** What did most of one meter's change. Two sources are named when neither did more than half of it. */
function mainSource(stat: Indicator, net: number, log: YearLog): Source | null {
  const sums = new Map<string, number>();
  for (const delta of log.deltas) {
    if (delta.stat !== stat || Math.sign(delta.amount) !== Math.sign(net)) continue;
    const cause = ownCause(delta.cause, log);
    sums.set(cause, (sums.get(cause) ?? 0) + Math.abs(delta.amount));
  }
  const ranked = [...sums].sort((a, b) => b[1] - a[1]);
  const [first, second] = ranked;
  if (!first) return null;
  const top = sourceOf(first[0]);
  const next = second && sourceOf(second[0]);
  const total = ranked.reduce((sum, [, amount]) => sum + amount, 0);
  if (!next?.who || !top.who || next.who === top.who || first[1] * 2 > total) return top;
  const both = `${top.who} dan ${next.who}`;
  return { cause: upperFirst(both), short: both, who: both, roles: [...new Set([...top.roles, ...next.roles])] };
}

/** `before` is the board as teams decided: last year's end plus this year's crisis. */
export function yearWhy(log: YearLog, before: Stats): YearWhy {
  const groups = new Map<string, WhyLine & { short: string; weight: number }>();
  for (const stat of INDICATORS) {
    const amount = log.statsAfter[stat] - before[stat];
    const source = amount ? mainSource(stat, amount, log) : null;
    if (!source) continue;
    const good = !worse(stat, amount);
    const key = `${good}|${source.cause}`;
    const group = groups.get(key) ?? { good, changes: [], cause: source.cause, roles: source.roles, short: source.short, weight: 0 };
    group.changes.push({ stat, amount });
    // A meter that got worse and stands in danger is told first, however small the step.
    group.weight += Math.abs(amount) + (!good && inDanger(stat, log.statsAfter[stat]) ? 10 : 0);
    groups.set(key, group);
  }
  const ranked = [...groups.values()].sort((a, b) => b.weight - a.weight);
  const notes: YearWhy['notes'] = {};
  for (const group of ranked.slice(MAX_WHY_LINES)) for (const { stat } of group.changes) notes[stat] = group.short;
  const lines = ranked.slice(0, MAX_WHY_LINES).map(({ good, changes, cause, roles }) =>
    ({ good, changes: changes.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)), cause, roles }));
  return { lines, notes };
}
