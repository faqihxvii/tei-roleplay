import { useState } from 'react';
import { ROLE_BRIEF } from '../../../engine/src/content/briefs';
import type { PlayerView } from '../../../room/src/views';
import { Glossed } from '../Glossary';
import { FaceCard, RoleMark } from '../shared';
import { HowToPlay } from './HowToPlay';
import { Screen } from './Screen';
import { Stepper, type StepperStep } from './Stepper';
import { AgendaCard, Members, Resource, RolePowers } from './TeamCards';
import { useTitleFocus } from './year/useTitleFocus';

/** The task here is reading, one card at a time: who you are, what you secretly want, what you control. */
export function BriefingScreen({ view, onQuiz }: { view: PlayerView; onQuiz?: () => void }) {
  const [stage, setStage] = useState<'kuis' | 'baca' | 'selesai'>('kuis');
  useTitleFocus(stage);
  const team = view.team!;
  const pemula = view.options.mode === 'pemula';

  // The cards explain what the quiz asks, so an unanswered pre quiz is offered before them.
  if (stage === 'kuis' && onQuiz) {
    return (
      <Screen title="Kuis awal dulu" action={(
        <div className="dock-pair">
          <button type="button" className="btn" onClick={() => setStage('baca')}>Nanti saja</button>
          <button type="button" className="btn primary" onClick={onQuiz}>Mulai</button>
        </div>
      )}>
        <FaceCard role={team.role} expression="panik">
          <h2 className="card-title">5 soal singkat</h2>
          <p>Tidak dinilai, dan jawabanmu tidak ditunjukkan ke siapa pun. Sesudah ini kamu membaca kartu timmu.</p>
        </FaceCard>
      </Screen>
    );
  }

  if (stage === 'selesai') {
    return (
      <Screen title="Siap bermain!" action={(
        <>
          <p className="dock-note">Tunggu fasilitator memulai permainan.</p>
          <div className={onQuiz ? 'dock-pair' : 'contents'}>
            <button type="button" className="btn" onClick={() => setStage('baca')}>Baca lagi</button>
            {onQuiz && <button type="button" className="btn primary" onClick={onQuiz}>Kuis awal</button>}
          </div>
        </>
      )}>
        <FaceCard role={team.role} expression="senang" tint="peran">
          <div className="flex items-center gap-3">
            <RoleMark role={team.role} />
            <p>Lupa isi kartumu? Ketuk tombol ini di kanan atas, kapan saja.</p>
          </div>
        </FaceCard>
      </Screen>
    );
  }

  const steps: StepperStep[] = [
    {
      id: 'peran', title: `Kamu ${team.label}`, ready: true, content: (
        <FaceCard role={team.role} tint="peran">
          <p className="card-title">{ROLE_BRIEF[team.role].focus}</p>
          <Members view={view} />
          {view.me.isSpokesperson && <p className="callout">Kamu Jubir (juru bicara) tahun 1. Kamu yang mengesahkan keputusan tim dan menjawab tawaran tim lain.</p>}
        </FaceCard>
      ),
    },
    {
      id: 'rahasia', title: 'Rahasia timmu', ready: true, content: (
        <>
          {team.agenda && <AgendaCard agenda={team.agenda} face={team.role} />}
          {team.resource && <Resource resource={team.resource} />}
        </>
      ),
    },
    // Pemula has no levers or powers to learn.
    ...(pemula ? [] : [{ id: 'kuasa', title: 'Yang bisa kamu atur', ready: true, content: <div className="card"><RolePowers role={team.role} /></div> }]),
    {
      id: 'main', title: 'Cara bermain', ready: true, content: (
        <>
          <HowToPlay pemula={pemula} />
          <p className="callout"><strong>Kawan dan lawan.</strong> <Glossed text={ROLE_BRIEF[team.role].allies} /></p>
        </>
      ),
    },
  ];
  return <Stepper steps={steps} noun="Kartu" doneLabel="Selesai" onDone={() => setStage('selesai')} />;
}
