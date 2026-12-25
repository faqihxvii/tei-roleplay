import { endingAt } from '../../engine/src/scoring';
import type { HostView, ResultsView } from '../../room/src/views';

/** The lowest index that ends well enough, straight from the engine's own scale. */
export const indexFor = (ending: 'sejahtera' | 'bertahan') => Array.from({ length: 11 }, (_, i) => i).find(i => endingAt(i) === ending)!;

type TeamScore = ResultsView['teams'][number];

/** Where a team's points came from. The parts always add up to the engine's score (test/host-text.test.ts). */
export function scoreParts(team: TeamScore, results: Pick<ResultsView, 'ending' | 'oknum'>, points: HostView['points']) {
  const oknum = results.oknum?.role === team.role;
  const misi = team.achieved && (oknum || results.ending !== 'kolaps') ? points.agenda : 0;
  // A fallen country is worth nothing to anyone, and an Oknum lives by its mission alone.
  const counts = !oknum && results.ending !== 'kolaps';
  return {
    misi,
    negara: counts ? points.bonus[results.ending] : 0,
    janji: counts ? team.pactsKept * points.pactKept + team.pactsBroken * points.pactBroken : 0,
  };
}
