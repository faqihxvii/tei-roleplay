import type { Decision } from '../../../../engine/src/types';
import type { CardView, DecisionContext, PactView } from '../../../../room/src/views';
import { leverQuestions, leverValue, type LeverOption, type LeverQuestion } from '../../levers';
import { ownPromises, type OwnPromise } from '../../promises';

// One player's decision while it is being made: answers are kept field by field, so half a decision
// survives every broadcast and step change, and nothing is sent before it is whole.

/** Decision field → chosen value. A missing field has not been answered yet; `cardId: null` is "no card". */
export type Answers = Partial<Record<string, LeverOption['value']>>;

export const CARD = 'cardId';

export const answersOf = (decision: Decision): Answers => {
  const { role: _role, ...answers } = decision;
  return answers;
};

export const sameDecision = (a: Decision | null, b: Decision | null) =>
  !!a && !!b && Object.keys(a).every(field => leverValue(a, field) === leverValue(b, field));

/** A choice sent to the server that it has not shown back yet. */
export interface Unconfirmed { decision: Decision; tries: number }

/** What is still under way after choosing `decision`: nothing when the server already has it, even if another choice was. */
export const unconfirmed = (decision: Decision, confirmed: Decision | null): Unconfirmed | null =>
  (sameDecision(decision, confirmed) ? null : { decision, tries: 0 });

/** What the player is asked beside the card: a lever the crisis froze keeps its neutral value. */
export const openQuestions = (ctx: DecisionContext) => leverQuestions(ctx).filter(q => !q.frozen);

const allowed = (q: LeverQuestion, answers: Answers) => q.options.some(o => o.value === answers[q.field] && !o.blocked);

/** Whether this question needs nothing more from the player. */
export const answered = (q: LeverQuestion, answers: Answers) => q.frozen || allowed(q, answers);

/** The cards to browse: the hand, and in Lanjutan also playing none. */
export const cardChoices = (ctx: DecisionContext): (CardView | null)[] => (ctx.mode === 'pemula' ? ctx.hand : [...ctx.hand, null]);

function cardAnswered(ctx: DecisionContext, answers: Answers) {
  if (answers[CARD] === undefined) return false;
  if (answers[CARD] === null) return ctx.mode !== 'pemula';
  return ctx.hand.some(card => card.id === answers[CARD] && card.playable);
}

/** The whole decision, or null while something is still unanswered. Frozen levers come from the team's neutral majority. */
export function completeDecision(ctx: DecisionContext, answers: Answers): Decision | null {
  if (!cardAnswered(ctx, answers) || !leverQuestions(ctx).every(q => answered(q, answers))) return null;
  return preview(ctx, answers);
}

/** The decision as it would stand now: this player's answers over what the team has so far. */
export function preview(ctx: DecisionContext, answers: Answers): Decision {
  const own = Object.fromEntries([CARD, ...openQuestions(ctx).map(q => q.field)].filter(f => answers[f] !== undefined).map(f => [f, answers[f]]));
  return { ...ctx.majority, ...own } as Decision;
}

export const cardName = (ctx: DecisionContext, id: LeverOption['value'] | undefined) =>
  ctx.hand.find(card => card.id === id)?.name ?? (ctx.mode === 'pemula' ? 'Belum memilih' : 'Tidak memainkan kartu');

export interface DecisionRow {
  field: string;
  name: string;
  label: string;
  frozen: boolean;
  /** The team's leading choice, only when it differs from this one. */
  leading: { label: string; votes: number } | null;
}

/** A decision in lines, card first, each beside the team's leading choice when that is another one. */
export function decisionRows(ctx: DecisionContext, decision: Decision): DecisionRow[] {
  const row = (field: string, name: string, frozen: boolean, label: (d: Decision) => string): DecisionRow => {
    const lead = leverValue(ctx.majority, field);
    const votes = ctx.tally[field]?.find(v => v.value === lead)?.count ?? 0;
    const differs = !frozen && votes > 0 && lead !== leverValue(decision, field);
    return { field, name, frozen, label: label(decision), leading: differs ? { label: label(ctx.majority), votes } : null };
  };
  return [
    row(CARD, 'Kebijakan', false, d => cardName(ctx, d.cardId)),
    ...leverQuestions(ctx).map(q => row(q.field, q.name, q.frozen, d => q.options.find(o => o.value === leverValue(d, q.field))?.label ?? '')),
  ];
}

/**
 * The team's promises that hang on one field: some of its values keep them and others break them.
 * Asked per field, so a card is never blamed for a promise about the tax.
 */
export function promisesOn(pacts: PactView[], decision: Decision, field: string, values: LeverOption['value'][]): OwnPromise[] {
  const outcomes = values.map(value => ownPromises(pacts, { ...decision, [field]: value } as Decision));
  return ownPromises(pacts, decision).filter((_, i) => new Set(outcomes.map(list => list[i]!.holds)).size > 1);
}
