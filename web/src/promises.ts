import { PACT_TERMS } from '../../engine/src/pacts';
import type { Decision, Role } from '../../engine/src/types';
import type { PactView, PlayerView } from '../../room/src/views';

// A deal from one team's side: what we promised, what we get, and whether a decision keeps our word.

export interface OwnPromise {
  pact: PactView;
  partner: Role;
  /** What this team promised, and what the partner did. */
  give: string;
  get: string;
  /** Whether this team's decision keeps its own promise. The partner's side stays unknown until Hasil. */
  holds: boolean;
}

export function dealSides(pact: PactView, role: Role): { partner: Role; give: string; get: string } {
  return pact.from === role
    ? { partner: pact.to, give: pact.fromText, get: pact.toText }
    : { partner: pact.from, give: pact.toText, get: pact.fromText };
}

/** The team's agreed deals this year, each checked against `decision` with the engine's own rule. */
export function ownPromises(pacts: PactView[], decision: Decision): OwnPromise[] {
  const role = decision.role;
  return pacts
    .filter(p => p.status === 'disepakati' && (p.from === role || p.to === role))
    .map(pact => ({ pact, ...dealSides(pact, role), holds: PACT_TERMS[pact.from === role ? pact.fromTerm : pact.toTerm].holds(decision) }));
}

/** The one choice that would keep every promise made this year; null when `decision` does already, or nothing can. */
export function promisedCard(view: Pick<PlayerView, 'pacts' | 'lobby'>, decision: Decision): string | null {
  const promises = ownPromises(view.pacts, decision);
  if (promises.every(p => p.holds)) return null;
  const cards = new Set(promises.map(({ pact }) => view.lobby?.choices[pact.from === decision.role ? pact.fromTerm : pact.toTerm]?.cardId));
  const [card] = cards;
  return cards.size === 1 && card ? card : null;
}

/** The partner of an agreed promise that a new promise of `term` would break: a team makes only one choice a year. */
export function clashWith(pacts: PactView[], role: Role, term: string): Role | null {
  const clash = pacts.find(p => p.status === 'disepakati' && ((p.from === role && p.fromTerm !== term) || (p.to === role && p.toTerm !== term)));
  return clash ? dealSides(clash, role).partner : null;
}

/** "+1 poin" or "−1 poin"; an Oknum's promises are worth nothing to it (engine/src/scoring.ts). */
export function promisePoints(view: Pick<PlayerView, 'points' | 'team'>, kept: boolean): string {
  if (isOknum(view)) return '0 poin';
  return kept ? `+${view.points.pactKept} poin` : `−${Math.abs(view.points.pactBroken)} poin`;
}

/** Whether this phone's team has the hidden Oknum mission. */
export const isOknum = (view: Pick<PlayerView, 'team'>) => view.team?.agenda?.name === 'Oknum';
