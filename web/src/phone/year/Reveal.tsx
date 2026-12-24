import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import type { PactView, PlayerView } from '../../../../room/src/views';
import { SlideIn } from '../../motion';
import { dealSides } from '../../promises';
import { ReactionBar } from '../../Reactions';
import { useReveal, type RevealProgress } from '../../reveal';
import { FaceCard, Meters } from '../../shared';
import { cardLine, changesBetween } from '../../text';
import { Screen } from '../Screen';
import type { Send } from '../types';

/** Hasil: the team's own outcome, each part only once the projector has reached it. */
export function RevealScreen({ view, now, send }: { view: PlayerView; now: () => number; send: Send }) {
  const progress = useReveal(view, now);
  const { mine } = progress;
  const role = view.team!.role;
  return (
    <Screen title={mine ? 'Keputusan timmu dibuka' : 'Lihat layar depan'} action={<ReactionBar onReact={kind => send({ t: 'react', kind })} />}>
      <div className="flex grow flex-col gap-4" aria-live="polite">
        {!mine && (
          <FaceCard role={role} expression="panik" tint="peran">
            <p className="card-title">Giliran timmu sebentar lagi.</p>
            <p className="year-copy">Keputusan semua tim dibuka satu per satu.</p>
          </FaceCard>
        )}
        {mine && (
          <SlideIn className="flex grow flex-col">
            <FaceCard role={role} expression={mine.cancelled ? 'marah' : 'senang'}>
              <DecisionLinesOf mine={mine} />
              {!progress.board && <p className="year-copy">Tunggu dampaknya di layar depan.</p>}
            </FaceCard>
          </SlideIn>
        )}
        <YearMeters board={progress.board} />
        <Verdicts pacts={progress.pacts} view={view} />
      </div>
    </Screen>
  );
}

interface DecisionProps { mine: NonNullable<RevealProgress['mine']> }

/** The server's lines, card first. */
function DecisionLinesOf({ mine }: DecisionProps) {
  return (
    <>
      <ul className="flex flex-col gap-1 text-md font-bold">{mine.lines.map(line => <li key={line}>{cardLine(line)}</li>)}</ul>
      {mine.cancelled && <p className="card-warning">Kartumu dibatalkan.</p>}
    </>
  );
}

export function DecisionList(props: DecisionProps) {
  return <section className="card"><h2 className="kicker">Keputusan timmu</h2><DecisionLinesOf {...props} /></section>;
}

/** The country at the year's end, with what this year's decisions changed. */
export function YearMeters({ board }: { board: RevealProgress['board'] }) {
  return board && <SlideIn><Meters stats={board.after} changes={changesBetween(board.before, board.after)} /></SlideIn>;
}

/** Each of the team's deals: our word first, then whether the partner kept theirs. */
export function Verdicts({ pacts, view }: { pacts: PactView[]; view: PlayerView }) {
  const role = view.team!.role;
  return pacts.map(p => {
    const ours = p.from === role ? p.result?.keptFrom : p.result?.keptTo;
    const theirs = p.from === role ? p.result?.keptTo : p.result?.keptFrom;
    const partner = ROLE_LABEL[dealSides(p, role).partner];
    return (
      <SlideIn key={p.id}>
        <div className={`verdict${ours ? '' : ' bad'}`}>
          <p>Janji ke {partner} {ours ? 'ditepati: +1 poin' : 'diingkari: −1 poin'}</p>
          <p className="text-xs">{partner} {ours === theirs ? 'juga ' : ''}{theirs ? 'menepati' : 'mengingkari'} janjinya.</p>
        </div>
      </SlideIn>
    );
  });
}
