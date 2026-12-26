import { useEffect, useState } from 'react';
import type { Decision } from '../../../../engine/src/types';
import type { PlayerView } from '../../../../room/src/views';
import { SlideIn } from '../../motion';
import { FaceCard } from '../../shared';
import { Screen } from '../Screen';
import type { Send } from '../types';
import { decisionRows, sameDecision, unconfirmed, type DecisionRow, type Unconfirmed } from './draft';
import { ReadyDock } from './Ready';

const RESEND_MS = 3000;
const TRIES = 4;

/**
 * Sends this player's choice and keeps at it until the server shows it back: a message sent while the
 * signal is gone is lost without a word. `state` is what the player may believe about it.
 */
export function useProposal(view: PlayerView, send: Send) {
  const ctx = view.decision!;
  const [waiting, setWaiting] = useState<Unconfirmed | null>(null);
  // Arrived, or no longer wanted: settled while rendering, so "terkirim" never flashes late.
  if (waiting && (ctx.locked || sameDecision(waiting.decision, ctx.myProposal))) setWaiting(null);
  useEffect(() => {
    if (!waiting || waiting.tries >= TRIES) return;
    const id = setTimeout(() => {
      if (waiting.tries < TRIES - 1) send({ t: 'propose', decision: waiting.decision });
      setWaiting(w => w && { ...w, tries: w.tries + 1 });
    }, RESEND_MS);
    return () => clearTimeout(id);
    // `send` is new on every render; only a new attempt restarts the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);
  const propose = (decision: Decision) => {
    setWaiting(unconfirmed(decision, ctx.myProposal));
    send({ t: 'propose', decision });
  };
  const state: 'terkirim' | 'mengirim' | 'gagal' = !waiting ? 'terkirim' : waiting.tries < TRIES ? 'mengirim' : 'gagal';
  return { mine: waiting?.decision ?? ctx.myProposal, state, propose };
}

const TITLE = { terkirim: 'Pilihanmu terkirim', mengirim: 'Mengirim pilihanmu…', gagal: 'Pilihanmu belum terkirim' } as const;

/** After choosing in Rapat: my choice, how the team is voting, and the Jubir's way on. */
export function SentScreen({ view, send, mine, state, onChange, onRetry }: {
  view: PlayerView;
  send: Send;
  mine: Decision;
  state: keyof typeof TITLE;
  onChange: (field: string) => void;
  onRetry: () => void;
}) {
  const ctx = view.decision!;
  const rows = decisionRows(ctx, mine);
  const pemula = rows.length === 1;
  return (
    <Screen
      title={TITLE[state]}
      action={(
        <>
          {state === 'gagal' && <button type="button" className="btn primary" onClick={onRetry}>Kirim lagi</button>}
          <ReadyDock view={view} send={send} />
          {pemula && <button type="button" className={`btn${view.me.isSpokesperson ? ' small' : ''}`} onClick={() => onChange(rows[0]!.field)}>Ganti pilihan</button>}
        </>
      )}
    >
      <SlideIn className="flex grow flex-col gap-4">
        <FaceCard role={ctx.role} expression="senang"><DecisionLines rows={rows} plain={ctx.mode === 'pemula'} onChange={pemula ? undefined : onChange} /></FaceCard>
        {ctx.members > 1 && <TeamVotes view={view} rows={rows} />}
      </SlideIn>
    </Screen>
  );
}

/** How many have chosen, and whether the team agrees with me so far. */
function TeamVotes({ view, rows }: { view: PlayerView; rows: DecisionRow[] }) {
  const ctx = view.decision!;
  const differs = rows.some(r => r.leading);
  const jubir = view.team!.spokesperson;
  if (ctx.mode === 'pemula') {
    return (
      <div className="card" role="status">
        <p className="text-md"><strong>{ctx.proposers} dari {ctx.members}</strong> sudah memilih.</p>
        <VoteDots done={ctx.proposers} all={ctx.members} />
        {differs && <p>Suara terbanyak: <strong>{rows[0]!.leading!.label}</strong>. Bahas dulu bersama.</p>}
        <p>{view.me.isSpokesperson ? 'Kamu' : `Jubir${jubir ? ` (${jubir})` : ''}`} nanti mengesahkan suara terbanyak.</p>
      </div>
    );
  }
  return (
    <div className="card" role="status">
      <p className="text-md"><strong>{ctx.proposers} dari {ctx.members}</strong> anggota timmu sudah memilih.</p>
      <VoteDots done={ctx.proposers} all={ctx.members} />
      {ctx.proposers > 1 && (
        <p>{differs ? 'Pilihanmu berbeda dari suara terbanyak timmu. Bahas dulu bersama.' : 'Sejauh ini pilihanmu sama dengan suara terbanyak timmu.'}</p>
      )}
    </div>
  );
}

function VoteDots({ done, all }: { done: number; all: number }) {
  return <span className="vote-dots" aria-hidden="true">{Array.from({ length: all }, (_, i) => <span key={i} className={i < done ? 'on' : ''} />)}</span>;
}

/** A decision in lines. With `onChange`, each line can be changed on its own. */
function DecisionLines({ rows, plain, onChange }: { rows: DecisionRow[]; plain: boolean; onChange?: (field: string) => void }) {
  const lines = rows.map((r, i) => (
    <li key={r.field}>
      <div className="flex-1">
        {!plain && <p className="kicker">{r.name}</p>}
        <p className={i === 0 ? 'card-title' : 'text-md font-bold'}>{r.label}</p>
        {r.frozen && <p className="text-xs">Dikunci krisis tahun ini</p>}
        {!plain && r.leading && <p className="text-xs">Suara terbanyak: <strong>{r.leading.label}</strong> ({r.leading.votes} suara)</p>}
      </div>
      {onChange && !r.frozen && <button type="button" className="btn small" aria-label={`Ubah ${r.name.toLowerCase()}`} onClick={() => onChange(r.field)}>Ubah</button>}
    </li>
  ));
  return <ul className="decision-lines">{lines}</ul>;
}
