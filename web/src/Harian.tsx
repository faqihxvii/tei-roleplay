import type { FrontPage, Post } from '../../room/src/koran';
import { CrisisPhoto } from './art';
import { SlideIn } from './motion';

// The year in the news, shared by the phone's feed and the projector: the Harian TEI headline with its
// photo, and what residents, officials and buzzers say about it as bubbles on "Kicau", a made-up platform.

/** Older snapshots have no feed: rebuild a minimal one from the front page. The first post is the headline. */
export function postsOf(page: FrontPage): Post[] {
  if (page.posts?.length) return page.posts;
  const media = { handle: 'HarianTEI', name: 'Harian TEI', role: null, kind: 'media' as const };
  return [
    { id: 'berita', account: media, text: `${page.headline}. ${page.subheadline}`, photo: true, likes: 0, reposts: 0 },
    ...page.voices.map((v, i) => ({ id: `warga${i}`, account: { handle: `warga${i}`, name: v.who, role: null, kind: 'gosip' as const }, text: v.text, replyTo: 'berita', likes: 0, reposts: 0 })),
  ];
}

const count = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}rb` : String(n));

function PostStats({ post, onLike }: { post: Post; onLike?: () => void }) {
  return (
    <p className="post-stats">
      <span><span aria-hidden="true">⟲ {count(post.reposts)}</span><span className="sr-only">{post.reposts} kicau ulang</span></span>
      {onLike
        ? <button type="button" className="post-like" onClick={onLike} aria-label={`Suka, ${post.likes} suka`}>♥ {count(post.likes)}</button>
        : <span><span aria-hidden="true">♥ {count(post.likes)}</span><span className="sr-only">{post.likes} suka</span></span>}
    </p>
  );
}

/** The front page as one card: photo, paper, headline. `onLike` adds the like button. */
export function HarianCard({ page, onLike }: { page: FrontPage; onLike?: () => void }) {
  const lead = postsOf(page)[0]!;
  return (
    <article className="harian">
      {page.crisisId && <CrisisPhoto id={page.crisisId} year={page.year} />}
      <div className="harian-body">
        <p className="harian-from">Harian TEI, baru saja terbit</p>
        <h2 className="card-title">{page.headline}</h2>
        {page.subheadline && <p className="harian-sub">{page.subheadline}</p>}
        {onLike && <PostStats post={lead} onLike={onLike} />}
      </div>
    </article>
  );
}

/** One comment. `index` staggers its entrance and alternates the two pinks. */
export function PostBubble({ post, index = 0, stats = true, onLike }: { post: Post; index?: number; stats?: boolean; onLike?: () => void }) {
  const official = post.account.kind === 'pejabat';
  return (
    <SlideIn delay={0.2 + Math.min(index, 3) * 0.12}>
      <article className={`bubble${post.promoted ? ' promoted' : index % 2 === 0 ? ' soft' : ''}`}>
        <p className="bubble-head">
          <strong>@{post.account.handle}</strong>
          {official && <span>Akun resmi</span>}
          {post.promoted && <span>Iklan</span>}
        </p>
        <p className="bubble-text">{post.text}</p>
        {stats && !post.promoted && <PostStats post={post} onLike={onLike} />}
      </article>
    </SlideIn>
  );
}
