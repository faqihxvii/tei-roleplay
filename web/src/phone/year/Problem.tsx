import type { ReactNode } from 'react';
import { INDICATORS, type Indicator } from '../../../../engine/src/types';
import type { PlayerView } from '../../../../room/src/views';
import { useArt } from '../../art';
import { EffectIcon } from '../../plain/Effects';
import { PlainMeters } from '../../plain/PlainMeter';
import { MissionProgress } from '../Mission';

/**
 * This year's crisis in Pemula: one photo, one sentence, the meters it moved and the mission. `slim`
 * keeps only the sentence, once the player is weighing one choice; `big` is the Krisis step, with
 * nothing else to look at.
 */
export function ProblemCard({ view, slim = false, big = false, title = false }: { view: PlayerView; slim?: boolean; big?: boolean; title?: boolean }) {
  const crisis = view.crisis!;
  const photo = useArt().foto[crisis.id];
  const moved = INDICATORS.filter((stat: Indicator) => view.stats![stat] !== crisis.statsBefore[stat]);
  const goals = view.team!.agenda?.mission?.goals ?? [];
  const words = crisis.problem ?? crisis.title;
  const Sentence = title ? 'h1' : 'p';
  return (
    <section className={`card problem${big ? ' big' : ''}`}>
      <div className="problem-scene">
        {photo && <img src={`/art/${photo.file}`} alt={photo.alt} width={960} height={640} decoding="async" />}
        <Sentence className={`problem-words${title ? ' screen-title' : ''}`} tabIndex={title ? -1 : undefined}>{words}</Sentence>
      </div>
      {!slim && (moved.length > 0 || goals.length > 0) && (
        <div className="problem-state">
          {moved.length > 0 && <PlainMeters brief stats={view.stats!} from={crisis.statsBefore} only={moved} />}
          <MissionProgress goals={goals} />
        </div>
      )}
      {big && photo && <p className="photo-credit">Foto: {photo.credit}</p>}
    </section>
  );
}

/** The one rule that starts this year, told on the screen where it first matters. */
export function NewRule({ children }: { children: ReactNode }) {
  return <p className="callout new-rule"><span><strong>Baru:</strong> {children}</span></p>;
}

export function WaitingRule() {
  return <NewRule>tanda <EffectIcon kind="nanti" /><span className="sr-only">jam</span> artinya tahun depan.</NewRule>;
}
