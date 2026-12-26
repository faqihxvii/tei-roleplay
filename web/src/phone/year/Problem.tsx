import type { ReactNode } from 'react';
import { INDICATORS, type Indicator } from '../../../../engine/src/types';
import type { PlayerView } from '../../../../room/src/views';
import { useArt } from '../../art';
import { EffectIcon } from '../../plain/Effects';
import { PlainMeters } from '../../plain/PlainMeter';
import { alarms, lowerFirst, METER_HINT, phrase } from '../../plain/words';
import { MissionProgress } from '../Mission';

/**
 * This year's crisis in Pemula: one photo, one sentence, the meters it moved or that stand in danger, and the mission. `slim`
 * keeps only the sentence, once the player is weighing one choice; `big` is the Krisis step, with
 * nothing else to look at.
 */
export function ProblemCard({ view, slim = false, big = false, title = false }: { view: PlayerView; slim?: boolean; big?: boolean; title?: boolean }) {
  const crisis = view.crisis!;
  const photo = useArt().foto[crisis.id];
  const { stats: danger, warn } = alarms(view.stats!, view.crisis!.nanti.tahunLalu);
  const shown = INDICATORS.filter((stat: Indicator) => view.stats![stat] !== crisis.statsBefore[stat] || danger.includes(stat));
  // Taught once, in the first year that counts, next to the first meters a team reads.
  const teach = view.year === 1 && !big;
  const { krisis, tahunLalu } = crisis.nanti;
  const coming = [krisis.length && `${lowerFirst(phrase(krisis))} karena krisis ini`, tahunLalu.length && `${lowerFirst(phrase(tahunLalu))} dari pilihan tahun lalu`].filter(Boolean).join(', ');
  const goals = view.team!.agenda?.mission?.goals ?? [];
  const words = crisis.problem ?? crisis.title;
  const Sentence = title ? 'h1' : 'p';
  return (
    <section className={`card problem${big ? ' big' : ''}`}>
      <div className="problem-scene">
        {photo && <img src={`/art/${photo.file}`} alt={photo.alt} width={960} height={640} decoding="async" />}
        <Sentence className={`problem-words${title ? ' screen-title' : ''}`} tabIndex={title ? -1 : undefined}>{words}</Sentence>
      </div>
      {!slim && (shown.length > 0 || goals.length > 0) && (
        <div className="problem-state">
          {shown.length > 0 && (
            <div>
              <PlainMeters brief stats={view.stats!} from={crisis.statsBefore} only={shown} warn={warn} />
              {coming && <p className="meter-coming">Akhir tahun: {coming}.</p>}
              {teach && <p className="meter-hint">{METER_HINT}</p>}
            </div>
          )}
          {goals.some(g => g.lost)
            ? <ul className="mission-progress"><li><EffectIcon kind="misi" /><span>Misi gagal. Negara sejahtera: +{view.points.bonus.sejahtera}</span></li></ul>
            : <MissionProgress goals={goals} />}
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
