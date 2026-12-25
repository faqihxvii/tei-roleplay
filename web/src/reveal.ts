import { useEffect, useState } from 'react';
import type { PactView, PlayerView, PublicStats, RevealTeam } from '../../room/src/views';

// The timing of Hasil, shared by the projector and the phones. The projector counts 3-2-1, then opens
// one item every 1.5 s: teams, then causes, then deals (MainScreens RevealStage). A phone has the
// whole reveal from the first moment, so it must hold each part back until the projector gets there.

export const REVEAL_LEAD_SECONDS = 3;
export const REVEAL_STEP_MS = 1500;

export interface RevealProgress {
  /** The phone's own team, once its card is open on the projector. */
  mine: RevealTeam | null;
  /** The country before and after the decisions, once every cause has been shown. */
  board: { before: PublicStats; after: PublicStats } | null;
  /** The team's own deals the projector has checked so far. */
  pacts: PactView[];
}

/** How far a reveal is after `shown` items, for one team. */
export function revealProgress(reveal: PlayerView['reveal'], role: PlayerView['me']['role'], shown: number): RevealProgress {
  if (!reveal || !role) return { mine: null, board: null, pacts: [] };
  const index = reveal.teams.findIndex(t => t.role === role);
  const causesAt = reveal.teams.length + reveal.groups.length;
  return {
    mine: index >= 0 && shown > index ? reveal.teams[index]! : null,
    board: shown >= causesAt ? { before: reveal.statsBefore, after: reveal.statsAfter } : null,
    pacts: reveal.pacts.filter((p, i) => shown > causesAt + i && (p.from === role || p.to === role)),
  };
}

/** What this phone may show of the reveal right now, in step with the projector; everything from Linimasa on. */
export function useReveal(view: PlayerView, now: () => number): RevealProgress {
  const started = view.step === 'pengungkapan' ? view.stepStartedAt : null;
  const count = () => (started === null ? Infinity : Math.max(0, Math.floor((now() - started - REVEAL_LEAD_SECONDS * 1000) / REVEAL_STEP_MS)));
  const [, tick] = useState(0);
  useEffect(() => {
    if (started === null) return;
    const id = setInterval(() => tick(n => n + 1), 500);
    return () => clearInterval(id);
  }, [started]);
  return revealProgress(view.reveal, view.me.role, count());
}

/**
 * The country (with its index and ending) and the team's own number as the phone may show them. During Hasil the server already
 * sends the year's end, so until the projector has shown every cause these stay at the year's start.
 */
export function shownNow(view: PlayerView, progress: RevealProgress): Pick<PlayerView, 'stats' | 'index' | 'ending'> & { resource: NonNullable<PlayerView['team']>['resource'] } {
  const resource = view.team?.resource ?? null;
  if (view.step !== 'pengungkapan' || progress.board || !view.reveal) return { stats: view.stats, index: view.index, ending: view.ending, resource };
  return { stats: view.reveal.statsBefore, index: view.reveal.indexBefore, ending: view.reveal.endingBefore, resource: resource && { ...resource, value: resource.value - (resource.change ?? 0), change: null } };
}
