import { useState } from 'react';
import type { Decision } from '../../../../engine/src/types';
import type { PlayerView } from '../../../../room/src/views';
import type { YearStep } from '../../../../room/src/room';
import type { Send } from '../types';
import { ChooseScreen } from './Choose';
import { answersOf, type Answers } from './draft';
import { EMPTY_OFFER, IncomingScreen, LobbyScreen, OfferAlert, offerOnShow, type OfferDraft } from './Lobby';
import { Picker } from './Picker';
import { SealedScreen, SealScreen } from './Seal';
import { SentScreen, useProposal } from './Sent';
import { useTitleFocus } from './useTitleFocus';

/**
 * Rapat tim, Negosiasi and Pengesahan share one draft, so it is one component across the three steps.
 * What the player started stays here; what the team agreed always comes from the server.
 */
export function DecideScreen({ view, send }: { view: PlayerView; send: Send }) {
  const ctx = view.decision!;
  const { step } = view;
  const jubir = view.me.isSpokesperson;
  const { mine, state, propose } = useProposal(view, send);
  const [answers, setAnswers] = useState<Answers>(() => (ctx.myProposal ? answersOf(ctx.myProposal) : {}));
  // The picker opened from a summary. It belongs to the step it was opened in, so it never covers the next one.
  const [opened, setOpened] = useState<{ step: YearStep; field?: string } | null>(null);
  // In Pengesahan the Jubir seals the team's majority, live, unless they pick something else there.
  const [edited, setEdited] = useState<Decision | null>(null);
  const [offer, setOffer] = useState<OfferDraft>(EMPTY_OFFER);
  const patchOffer = (patch: Partial<OfferDraft>) => setOffer(o => ({ ...o, ...patch }));

  const sealing = step === 'pengesahan' && jubir;
  // A team sealed from the console has nothing left to pick, even with the picker still open.
  const picking = !ctx.locked && (opened?.step === step || (step === 'rapat' && !mine));
  const incoming = step === 'lobi' ? offerOnShow(view, offer, picking) : null;
  // The last offer is answered (or gone): back to whatever was open before.
  if (offer.reading && !incoming) patchOffer({ reading: false });
  const locked = !!ctx.locked && step !== 'lobi';

  const screen = locked ? 'sah'
    : incoming ? `tawaran-${incoming.id}`
      : picking ? `pilih-${opened?.field ?? ''}`
        : step === 'rapat' ? 'terkirim' : step === 'lobi' ? `lobi-${offer.page}` : 'sahkan';
  useTitleFocus(`${step}:${screen}`);

  /** Opens the picker on a finished decision, or on the answers left unfinished earlier. */
  const open = (from: Decision | null, field?: string) => {
    if (from) setAnswers(answersOf(from));
    setOpened({ step: step!, field });
  };
  const cancel = () => {
    if (mine) setAnswers(answersOf(mine));
    setOpened(null);
  };
  const done = (decision: Decision) => {
    setAnswers(answersOf(decision));
    if (sealing) setEdited(decision);
    propose(decision);
    setOpened(null);
  };

  if (locked) return <SealedScreen view={view} />;
  if (incoming) return <IncomingScreen key={incoming.id} view={view} send={send} draft={offer} onDraft={patchOffer} pact={incoming} />;
  if (picking) {
    return (
      <>
        {step === 'lobi' && <OfferAlert view={view} draft={offer} onDraft={patchOffer} />}
        {ctx.mode === 'pemula'
          ? <ChooseScreen view={view} answers={answers} onDone={done} onCancel={opened?.step === step ? cancel : undefined} />
          : <Picker key={opened?.field ?? 'semua'} view={view} answers={answers} onAnswers={setAnswers} only={opened?.field} onDone={done} onCancel={opened?.step === step ? cancel : undefined} />}
      </>
    );
  }
  if (step === 'rapat') return <SentScreen view={view} send={send} mine={mine!} state={state} onChange={field => open(mine, field)} onRetry={() => propose(mine!)} />;
  if (step === 'lobi') return <LobbyScreen view={view} send={send} draft={offer} onDraft={patchOffer} onPolicy={() => open(mine)} onPromised={cardId => done({ ...ctx.majority, cardId })} />;
  return (
    <SealScreen
      view={view}
      send={send}
      edited={edited}
      onChange={() => open(sealing && ctx.proposers ? edited ?? ctx.majority : mine)}
      onMajority={() => setEdited(null)}
    />
  );
}
