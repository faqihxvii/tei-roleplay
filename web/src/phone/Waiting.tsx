import { ROLE_BRIEF } from '../../../engine/src/content/briefs';
import type { PlayerView } from '../../../room/src/views';
import { SlideIn } from '../motion';
import { FaceCard } from '../shared';
import { Cast } from './Cast';
import { HowToPlay } from './HowToPlay';
import { Screen } from './Screen';
import { Members } from './TeamCards';

/** In the room, before the briefing: first without a team, then with one that can still change. */
export function WaitingScreen({ view, onQuiz, onLeave }: { view: PlayerView; onQuiz?: () => void; onLeave: (() => void) | null }) {
  const team = view.team;
  const pemula = view.options.mode === 'pemula';
  const join = onQuiz
    ? <><p className="dock-note">Sambil menunggu: 5 soal singkat, tidak dinilai.</p><button type="button" className="btn primary" onClick={onQuiz}>Mulai kuis awal</button></>
    : <p className="dock-note">{view.myQuiz?.done.pra ? 'Kuis awal terkirim. ' : ''}{team ? 'Tunggu fasilitator memulai.' : 'Tunggu fasilitator membagi tim.'}</p>;
  const action = <>{join}<button type="button" className="btn small" disabled={!onLeave} onClick={onLeave ?? undefined}>Bukan {view.me.nickname}? Masuk dengan nama lain</button></>;
  return (
    <>
      {/* The team arrives without a new phase, so it is announced here. */}
      <p className="sr-only" aria-live="polite">{team ? `Kamu di tim ${team.label}` : ''}</p>
      {team ? (
        <Screen key="tim" title={`Kamu di tim ${team.label}`} action={action}>
          <SlideIn key={team.role} className="screen-fill">
            <FaceCard role={team.role} expression="senang" tint="peran">
              {!pemula && <p>{ROLE_BRIEF[team.role].focus}</p>}
              <Members view={view} />
              <p className="text-xs text-muted">Tim masih bisa berubah sampai permainan dimulai.</p>
            </FaceCard>
          </SlideIn>
        </Screen>
      ) : (
        <Screen key="halo" title={`Halo, ${view.me.nickname}.`} action={action}>
          <Cast />
          {!pemula && <HowToPlay />}
        </Screen>
      )}
    </>
  );
}
