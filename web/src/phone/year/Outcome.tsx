import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import { INDICATORS } from '../../../../engine/src/types';
import type { PlayerView } from '../../../../room/src/views';
import { SlideIn } from '../../motion';
import { EffectRow, Effects } from '../../plain/Effects';
import { PlainMeters } from '../../plain/PlainMeter';
import { phrase, type Change } from '../../plain/words';
import { dealSides } from '../../promises';
import { ReactionBar } from '../../Reactions';
import { useReveal, type RevealProgress } from '../../reveal';
import { FaceCard } from '../../shared';
import { MissionProgress } from '../Mission';
import { Screen } from '../Screen';
import type { Send } from '../types';

/**
 * Hasil in Pemula: the team's choice and what it did, how residents take it (the joke comes only now),
 * its promises and its mission. Each part waits until the projector has shown it.
 */
export function OutcomeScreen({ view, now, send }: { view: PlayerView; now: () => number; send: Send }) {
  const progress = useReveal(view, now);
  const { mine, board, pacts } = progress;
  const team = view.team!;
  const mission = team.agenda?.mission;
  const joke = mine?.joke;
  return (
    <Screen title={mine ? undefined : 'Lihat layar depan'} action={<ReactionBar onReact={kind => send({ t: 'react', kind })} />}>
      <div className="flex grow flex-col gap-4" aria-live="polite">
        {!mine && (
          <FaceCard role={team.role} expression="panik" tint="peran">
            <p className="year-copy">Pilihan semua tim dibuka satu per satu.</p>
          </FaceCard>
        )}
        {mine && (
          <SlideIn>
            <section className="card outcome">
              <div>
                <p className="kicker">Timmu memilih</p>
                <h1 className="screen-title card-title" tabIndex={-1}>{mine.lines[0]}</h1>
              </div>
              {team.choice && <Effects now={team.choice.effects} later={team.choice.delayed} role={team.role} lastYear={view.year === view.maxYears} />}
              <Overruled view={view} board={board} />
              {joke && <blockquote className="kata-warga"><p className="kicker">Kata warga</p><p><strong>{joke.name}.</strong> {joke.description}</p></blockquote>}
              {pacts.length > 0 && <PromiseResults pacts={pacts} view={view} />}
              {board && mission && <MissionProgress goals={mission.goals} before={mission.before?.goals} />}
            </section>
          </SlideIn>
        )}
        {board && <CountryCard board={board} />}
      </div>
    </Screen>
  );
}

/** The year's end on the country's meters. */
export function CountryCard({ board }: { board: NonNullable<RevealProgress['board']> }) {
  return <SlideIn><section className="card"><h2 className="kicker">Keadaan negara</h2><PlainMeters stats={board.after} from={board.before} /></section></SlideIn>;
}

/** Where the year went the other way than this team pushed: without this line the meters look wrong. */
function Overruled({ view, board }: { view: PlayerView; board: RevealProgress['board'] }) {
  if (!board) return null;
  const changes = INDICATORS.flatMap((stat): Change[] => {
    const own = view.team!.choice?.effects.find(e => e.stat === stat)?.amount ?? 0;
    const net = board.after[stat] - board.before[stat];
    return own && net && Math.sign(own) !== Math.sign(net) ? [{ stat, amount: net }] : [];
  });
  if (!changes.length) return null;
  const end = phrase(changes);
  return <p className="overruled">Tapi akhirnya {end.charAt(0).toLowerCase()}{end.slice(1)}, karena hal lain.</p>;
}

/** Our word first, then theirs. */
function PromiseResults({ pacts, view }: { pacts: RevealProgress['pacts']; view: PlayerView }) {
  const role = view.team!.role;
  const { pactKept, pactBroken } = view.points;
  return (
    <ul className="plain-effects promise-results">
      {pacts.map(p => {
        const ours = p.from === role ? p.result?.keptFrom : p.result?.keptTo;
        const theirs = p.from === role ? p.result?.keptTo : p.result?.keptFrom;
        const partner = ROLE_LABEL[dealSides(p, role).partner];
        return [
          <EffectRow key={`${p.id}-kita`} kind={ours ? 'baik' : 'buruk'}>Janji ke {partner} {ours ? 'ditepati' : 'diingkari'}: <strong>{ours ? `+${pactKept}` : `−${Math.abs(pactBroken)}`} poin</strong></EffectRow>,
          <EffectRow key={`${p.id}-mereka`} kind={theirs ? 'baik' : 'buruk'}>{partner} {theirs ? 'menepati janji' : 'ingkar janji'}</EffectRow>,
        ];
      })}
    </ul>
  );
}
