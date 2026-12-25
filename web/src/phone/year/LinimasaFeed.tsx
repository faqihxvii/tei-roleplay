import type { FrontPage } from '../../../../room/src/koran';
import type { PlayerView } from '../../../../room/src/views';
import { HarianCard, PostBubble, postsOf } from '../../Harian';
import { ReactionBar } from '../../Reactions';
import { useReveal } from '../../reveal';
import { Screen } from '../Screen';
import type { Send } from '../types';
import { DecisionList, Verdicts, YearMeters } from './Reveal';

/** Linimasa: the year in the news (in Lanjutan also what it did to the country), then what residents say. */
export function LinimasaScreen({ view, now, send }: { view: PlayerView; now: () => number; send: Send }) {
  const { mine, board, pacts } = useReveal(view, now);
  const page = view.frontPage;
  const pemula = view.options.mode === 'pemula';
  // A like floats up on the projector.
  const like = () => send({ t: 'react', kind: 'tepuk' });
  return (
    <Screen action={<ReactionBar onReact={kind => send({ t: 'react', kind })} />}>
      <h1 className="screen-title sr-only" tabIndex={-1}>Berita {view.practice ? 'tahun latihan' : `tahun ${view.year}`}</h1>
      {/* In Pemula only the news: Hasil has just told the rest, and the projector keeps the meters in view. */}
      {page && <HarianCard page={page} onLike={like} />}
      {!pemula && <><YearMeters board={board} /><Verdicts pacts={pacts} view={view} /></>}
      {page && <Comments page={page} onLike={like} few={pemula} />}
      {!pemula && mine && <DecisionList mine={mine} />}
    </Screen>
  );
}

/** How many posts Pemula reads after the year's result. */
const FEW = 3;

/** `few`: only a taste, without the recap (its numbers are the meters on the projector) and the advert. */
function Comments({ page, onLike, few }: { page: FrontPage; onLike: () => void; few: boolean }) {
  const all = postsOf(page).slice(1);
  const posts = few ? all.filter(p => !p.promoted && !p.id.endsWith('-data')).slice(-FEW) : all;
  return (
    <section className="phone-feed flex flex-col gap-3" aria-label="Kata warga">
      {posts.map((p, i) => <PostBubble key={p.id} post={p} index={i} onLike={onLike} />)}
      {!few && !!page.trending?.length && <p className="text-xs">Sedang ramai: {page.trending.map(t => `#${t}`).join(', ')}</p>}
    </section>
  );
}
