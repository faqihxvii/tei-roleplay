import type { FrontPage } from '../../../../room/src/koran';
import type { PlayerView } from '../../../../room/src/views';
import { HarianCard, PostBubble, postsOf } from '../../Harian';
import { ReactionBar } from '../../Reactions';
import { useReveal } from '../../reveal';
import { Screen } from '../Screen';
import type { Send } from '../types';
import { CountryCard } from './Outcome';
import { DecisionList, Verdicts, YearMeters } from './Reveal';

/** Linimasa: the year in the news, what it did to the country and the team, then what residents say. */
export function LinimasaScreen({ view, now, send }: { view: PlayerView; now: () => number; send: Send }) {
  const { mine, board, pacts } = useReveal(view, now);
  const page = view.frontPage;
  const pemula = view.options.mode === 'pemula';
  // A like floats up on the projector.
  const like = () => send({ t: 'react', kind: 'tepuk' });
  return (
    <Screen action={<ReactionBar onReact={kind => send({ t: 'react', kind })} />}>
      <h1 className="screen-title sr-only" tabIndex={-1}>Berita {view.practice ? 'tahun latihan' : `tahun ${view.year}`}</h1>
      {page && <HarianCard page={page} onLike={like} />}
      {/* In Pemula, Hasil has already told the team's own part in full. */}
      {pemula ? board && <CountryCard board={board} /> : <><YearMeters board={board} /><Verdicts pacts={pacts} view={view} /></>}
      {page && <Comments page={page} onLike={like} />}
      {!pemula && mine && <DecisionList mine={mine} />}
    </Screen>
  );
}

function Comments({ page, onLike }: { page: FrontPage; onLike: () => void }) {
  return (
    <section className="phone-feed flex flex-col gap-3" aria-label="Kata warga">
      {postsOf(page).slice(1).map((p, i) => <PostBubble key={p.id} post={p} index={i} onLike={onLike} />)}
      {!!page.trending?.length && <p className="text-xs">Sedang ramai: {page.trending.map(t => `#${t}`).join(', ')}</p>}
    </section>
  );
}
