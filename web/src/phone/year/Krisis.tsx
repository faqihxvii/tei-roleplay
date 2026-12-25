import type { PlayerView } from '../../../../room/src/views';
import type { Indicator } from '../../../../engine/src/types';
import { Concepts, Glossed } from '../../Glossary';
import { SlideIn } from '../../motion';
import { ReactionBar } from '../../Reactions';
import { EffectChip, FaceCard } from '../../shared';
import { Screen } from '../Screen';
import type { Send } from '../types';
import { ProblemCard } from './Problem';
import { splitStory } from './story';

/** Krisis: what happened and this year's rule. There is nothing to press; the facilitator moves the class on. */
export function KrisisScreen({ view, send }: { view: PlayerView; send: Send }) {
  const crisis = view.crisis!;
  // Pemula: the same card that will stand above the three choices, so Rapat only adds the choices.
  if (view.options.mode === 'pemula') {
    return (
      <Screen action={(
        <>
          <p className="dock-note">Sebentar lagi timmu memilih.</p>
          <ReactionBar onReact={kind => send({ t: 'react', kind })} />
        </>
      )}>
        <ProblemCard view={view} big title />
      </Screen>
    );
  }
  const { lead, rest } = splitStory(crisis.narrative);
  return (
    <Screen
      title={crisis.title}
      big
      action={(
        <>
          <p className="dock-note">Bahas dulu dengan timmu.</p>
          <ReactionBar onReact={kind => send({ t: 'react', kind })} />
        </>
      )}
    >
      {view.pemilu && view.stats && <p className="badge">Tahun pemilu! Kepercayaan {view.stats.kepercayaan} dari 10.</p>}
      <SlideIn className="crisis-card-phone flex grow flex-col">
        <FaceCard role={view.team!.role} expression="panik" crisisId={crisis.id}>
          <p className="year-copy"><Glossed text={lead} /></p>
          {crisis.opening.length > 0 && (
            <p className="chips-row">{crisis.opening.map(o => <EffectChip key={o.stat} stat={o.stat as Indicator} amount={o.amount} />)}</p>
          )}
          <p className="year-copy"><strong>Aturan tahun ini.</strong> {crisis.ruleText}</p>
        </FaceCard>
      </SlideIn>
      <details className="card">
        <summary>Selengkapnya</summary>
        <div className="flex flex-col gap-3 pt-2">
          {rest && <p><Glossed text={rest} /></p>}
          <p><strong>Bahas di timmu.</strong> <Glossed text={crisis.question} /></p>
          <Concepts list={crisis.concepts} label="Ketuk istilahnya" />
          {crisis.didYouKnow && (
            <p className="text-xs">Tahukah kamu? Krisis seperti ini pernah terjadi: {crisis.didYouKnow.title} ({crisis.didYouKnow.source}). Ceritanya dibahas di akhir permainan.</p>
          )}
        </div>
      </details>
    </Screen>
  );
}
