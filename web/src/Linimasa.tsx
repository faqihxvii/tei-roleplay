import { useState } from 'react';
import type { FrontPage } from '../../room/src/koran';
import type { PublicStats } from '../../room/src/views';
import { HarianCard, PostBubble, postsOf } from './Harian';
import { TimelineChart } from './TimelineChart';
import { ViewPills } from './ViewPills';

// Linimasa TEI on the projector: the headline fills the stage, with one short column beside it
// (phones: phone/year/LinimasaFeed.tsx).

type Side = 'warga' | 'ramai' | 'perjalanan';

/** The front page, and beside it what residents say, what else is trending, or the growth chart. */
export function LinimasaStage({ page, growth }: { page: FrontPage; growth: { year: number; stats: PublicStats }[] | null }) {
  const [side, setSide] = useState<Side>('warga');
  const posts = postsOf(page);
  const lead = posts[0]!;
  const residents = posts.filter(p => p.replyTo === lead.id);
  // Left to the phones: the yearly recap, whose numbers the meters already show, and the advert.
  const others = posts.filter(p => p !== lead && p.replyTo !== lead.id && !p.promoted && !p.id.endsWith('-data'));
  const hasGrowth = !!growth && growth.length > 1;
  const views = [
    { id: 'warga' as const, label: 'Kata warga' },
    ...(others.length ? [{ id: 'ramai' as const, label: 'Sedang ramai' }] : []),
    ...(hasGrowth ? [{ id: 'perjalanan' as const, label: 'Perjalanan negara' }] : []),
  ];
  return (
    <section className="linimasa" aria-label={`Linimasa TEI tahun ${page.year}`}>
      <HarianCard page={page} />
      <div className="linimasa-side">
        <ViewPills label="Yang ditampilkan di samping berita" views={views} value={side} onPick={setSide} />
        {side === 'perjalanan' && growth ? (
          <div className="growth"><TimelineChart timeline={growth} focus={null} /></div>
        ) : (
          <div key={side} className="linimasa-posts">
            {(side === 'warga' ? residents : others).map((p, i) => <PostBubble key={p.id} post={p} index={i} stats={false} />)}
            {side === 'ramai' && !!page.trending?.length && <p className="trending">{page.trending.map(tag => <span key={tag}>#{tag}</span>)}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
