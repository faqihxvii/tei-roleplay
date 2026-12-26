import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import { indexNegara } from '../../../../engine/src/scoring';
import { INDICATORS, type Indicator } from '../../../../engine/src/types';
import type { PlayerView } from '../../../../room/src/views';
import { SlideIn } from '../../motion';
import { EffectRow, Effects } from '../../plain/Effects';
import { PlainMeters } from '../../plain/PlainMeter';
import { list, lowerFirst, phrase, statName, type Change } from '../../plain/words';
import { dealSides, promisePoints } from '../../promises';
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
              {team.choice && <Effects now={team.choice.effects} later={team.choice.delayed} role={team.role} lastYear={view.year === view.maxYears}><BribeRows choice={team.choice} /></Effects>}
              <Overruled view={view} board={board} />
              {joke && <blockquote className="kata-warga"><p className="kicker">Kata warga tentang pilihanmu</p><p><strong>{joke.name}.</strong> {joke.description}</p></blockquote>}
              {pacts.length > 0 && <PromiseResults pacts={pacts} view={view} />}
              {board && mission && <MissionProgress goals={mission.goals} before={mission.before?.goals} why={team.resource?.why ? { name: statName(team.resource.stat, team.role), note: team.resource.why } : null} />}
            </section>
          </SlideIn>
        )}
        {board && <CountryCard board={board} sums={view.reveal?.why?.sums} />}
      </div>
    </Screen>
  );
}

/** The year's end on the country's meters and the number they add up to (indexNegara), each with everything that moved it. */
export function CountryCard({ board, sums }: { board: NonNullable<RevealProgress['board']>; sums?: Partial<Record<Indicator, string>> }) {
  return <SlideIn><section className="card"><h2 className="kicker">Negara {indexNegara(board.after)}/10, dari semua batang kecuali kas</h2><PlainMeters stats={board.after} from={board.before} notes={sums} exact /></section></SlideIn>;
}

/** How this year's bribe went, and what last year's did when it came out after all. */
function BribeRows({ choice }: { choice: NonNullable<NonNullable<PlayerView['team']>['choice']> }) {
  return (
    <>
      {choice.suap && <EffectRow kind={choice.suap === 'berhasil' ? 'baik' : 'buruk'}>Suapmu {choice.suap}</EffectRow>}
      {choice.susulan.length > 0 && <EffectRow kind="buruk">Suapmu tahun lalu ketahuan: {lowerFirst(phrase(choice.susulan, 'pengusaha'))}</EffectRow>}
    </>
  );
}

/** Where the year ended level, or the other way than this team pushed: without this line the meters look wrong. */
function Overruled({ view, board }: { view: PlayerView; board: RevealProgress['board'] }) {
  const line = board && overruled(view.team!.choice?.effects ?? [], board);
  return line && <p className="overruled">{line}</p>;
}

/** "Akhirnya kas turun, harga tetap, lihat bawah.": only the meters that did not go the way this team pushed. */
export function overruled(own: readonly Change[], { before, after }: { before: Record<Indicator, number>; after: Record<Indicator, number> }): string | null {
  const level: string[] = [];
  const turned: Change[] = [];
  for (const stat of INDICATORS) {
    const push = { stat, amount: own.find(e => e.stat === stat)?.amount ?? 0 };
    const net = { stat, amount: after[stat] - before[stat] };
    if (!push.amount || Math.sign(push.amount) === Math.sign(net.amount)) continue;
    if (net.amount) turned.push(net);
    else level.push(statName(stat));
  }
  const parts = [lowerFirst(phrase(turned)), level.length ? `${list(level)} tetap` : ''].filter(Boolean);
  return parts.length ? `Akhirnya ${parts.join(', ')}, lihat bawah.` : null;
}

/** Our word first, then theirs. */
function PromiseResults({ pacts, view }: { pacts: RevealProgress['pacts']; view: PlayerView }) {
  const role = view.team!.role;
  return (
    <ul className="plain-effects promise-results">
      {pacts.map(p => {
        const ours = p.from === role ? p.result?.keptFrom : p.result?.keptTo;
        const theirs = p.from === role ? p.result?.keptTo : p.result?.keptFrom;
        const partner = ROLE_LABEL[dealSides(p, role).partner];
        return [
          <EffectRow key={`${p.id}-kita`} kind={ours ? 'baik' : 'buruk'}>Janji ke {partner} {ours ? 'ditepati' : 'diingkari'}: <strong>{promisePoints(view, !!ours)}</strong></EffectRow>,
          <EffectRow key={`${p.id}-mereka`} kind={theirs ? 'baik' : 'buruk'}>{partner} {theirs ? 'menepati janji' : 'ingkar janji'}</EffectRow>,
        ];
      })}
    </ul>
  );
}
