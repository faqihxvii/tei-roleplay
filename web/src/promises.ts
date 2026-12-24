import { PACT_TERMS } from '../../engine/src/pacts';
import type { Decision, Role } from '../../engine/src/types';
import type { PactView } from '../../room/src/views';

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
