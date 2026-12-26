import type { Decision } from '../../../../engine/src/types';
import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import type { PlayerView } from '../../../../room/src/views';
import { SlideIn } from '../../motion';
import { ownPromises } from '../../promises';
import { FaceCard, HoldButton, Stamp } from '../../shared';
import { Screen } from '../Screen';
import type { Send } from '../types';
import { Effects } from '../../plain/Effects';
import { MissionRows } from '../Mission';
import { PromiseRow } from './Choose';
import { decisionRows, sameDecision } from './draft';

/** The decision on a card, and what it does to each promise. */
function Decided({ view, decision, sealed = false }: { view: PlayerView; decision: Decision; sealed?: boolean }) {
  const [card, ...levers] = decisionRows(view.decision!, decision);
  const promises = ownPromises(view.pacts, decision);
  const ctx = view.decision!;
  const chosen = ctx.hand.find(c => c.id === decision.cardId);
  if (ctx.mode === 'pemula') {
    return (
      <SlideIn className="decided flex grow flex-col">
        <div className="sealed-card">
          <FaceCard role={decision.role} expression={promises.some(p => !p.holds) ? 'panik' : 'senang'}>
            <p className="card-title">{card!.label}</p>
            {chosen && (
              <Effects now={chosen.effects} later={chosen.delayed} gamble={chosen.gamble} role={ctx.role} lastYear={view.year === view.maxYears}>
                <MissionRows moves={ctx.missions[chosen.id]} />
                {promises.map(p => <PromiseRow key={p.pact.id} promise={p} view={view} />)}
              </Effects>
            )}
          </FaceCard>
          {sealed && <Stamp>SAH</Stamp>}
        </div>
      </SlideIn>
    );
  }
  return (
    <SlideIn className={`decided flex grow flex-col ${promises.length > 1 ? 'gap-2 many-promises' : 'gap-4'}${promises.length ? ' has-promises' : ''}`}>
      <div className="sealed-card">
        <FaceCard role={decision.role} expression={promises.some(p => !p.holds) ? 'panik' : 'senang'}>
          <p className="kicker">Kebijakan timmu</p>
          <p className="card-title">{card!.label}</p>
          {levers.length > 0 && <dl className="lever-lines">{levers.map(l => <div key={l.field}><dt>{l.name}</dt><dd>{l.label}{l.frozen ? ' (dikunci krisis)' : ''}</dd></div>)}</dl>}
        </FaceCard>
        {sealed && <Stamp>SAH</Stamp>}
      </div>
      {promises.map(p => (
        <div key={p.pact.id} className={`promise-card${p.holds ? '' : ' broken'}`}>
          <p className="kicker">Janji ke {ROLE_LABEL[p.partner]}</p>
          <p><strong>{p.give}.</strong> {p.holds ? 'Keputusan ini menepatinya.' : `${sealed ? 'K' : 'Awas, k'}eputusan ini mengingkarinya: −1 poin.`}</p>
        </div>
      ))}
    </SlideIn>
  );
}

/** Pengesahan: the Jubir holds SAH on the team's live majority, or on their own change (`edited`). */
export function SealScreen({ view, send, edited, onChange, onMajority }: {
  view: PlayerView;
  send: Send;
  edited: Decision | null;
  onChange: () => void;
  onMajority: () => void;
}) {
  const ctx = view.decision!;
  const jubir = view.me.isSpokesperson;
  const shown = (jubir && edited) || ctx.majority;
  const promises = ownPromises(view.pacts, shown);
  const broken = promises.filter(p => !p.holds).length;
  const pemula = ctx.mode === 'pemula';
  const ownPick = !!edited && !sameDecision(edited, ctx.majority);
  if (!jubir) {
    return (
      <Screen
        title={`Tunggu Jubir${view.team!.spokesperson ? ` (${view.team!.spokesperson})` : ''}`}
        action={(
          <>
            <p className="dock-note">Kalau waktu habis, suara terbanyak yang dipakai.</p>
            <button type="button" className="btn small" onClick={onChange}>{ctx.myProposal ? 'Ganti pilihanku' : pemula ? 'Pilih satu' : 'Pilih kebijakan'}</button>
          </>
        )}
      >
        <p>{ctx.proposers || !pemula ? 'Ini suara terbanyak timmu. Jubir yang mengesahkannya.' : 'Belum ada yang memilih.'}</p>
        <Decided view={view} decision={shown} />
      </Screen>
    );
  }
  return (
    <Screen
      title="Sahkan keputusan tim?"
      action={(
        <>
          {/* With several deals a warning can still be below the fold, so the count stands beside the button. */}
          {!pemula && promises.length > 1 && broken > 0 && <p className="dock-note" role="status">Keputusan ini mengingkari {broken} janji: −{broken} poin.</p>}
          {/* Remounted when the decision changes, so a hold can never seal something other than what is on screen. */}
          <HoldButton key={JSON.stringify(shown)} label="Tahan untuk SAH" onConfirm={() => send({ t: 'lock', decision: shown })} />
          <div className={ownPick ? 'dock-pair' : 'contents'}>
            <button type="button" className="btn small" onClick={onChange}>{pemula ? 'Ganti pilihan' : 'Ganti kebijakan'}</button>
            {ownPick && <button type="button" className="btn small" onClick={onMajority}>Suara terbanyak</button>}
          </div>
        </>
      )}
    >
      <p role="status">{ownPick ? 'Ini pilihanmu sebagai Jubir.' : ctx.proposers ? `Suara terbanyak timmu, ${ctx.proposers} dari ${ctx.members} sudah memilih.` : `Belum ada yang memilih. Tekan ${pemula ? 'Ganti pilihan' : 'Ganti kebijakan'} dulu.`}</p>
      <Decided view={view} decision={shown} />
    </Screen>
  );
}

/** Sealed: nothing left to do here but look up. */
export function SealedScreen({ view }: { view: PlayerView }) {
  const { decision, source } = view.decision!.locked!;
  return (
    <Screen
      title={source === 'fasilitator' ? 'Fasilitator memutuskan untuk timmu' : 'Keputusan timmu sah'}
      action={<p className="dock-note text-md">Sekarang lihat layar depan.</p>}
    >
      <Decided view={view} decision={decision} sealed />
    </Screen>
  );
}
