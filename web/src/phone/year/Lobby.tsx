import type { ReactNode } from 'react';
import type { PactTermId } from '../../../../engine/src/pacts';
import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import type { Role } from '../../../../engine/src/types';
import type { PactView, PlayerView } from '../../../../room/src/views';
import { Portrait } from '../../art';
import { SlideIn } from '../../motion';
import { clashWith, dealSides, ownPromises, promisedCard, promisePoints } from '../../promises';
import { FaceCard, OptionTile, RoleMark, roleProps, Ticket } from '../../shared';
import { Effects } from '../../plain/Effects';
import { Screen } from '../Screen';
import { Stepper } from '../Stepper';
import type { Send } from '../types';
import { cardName } from './draft';
import { choiceOf, offerTitle, PlainDeal, PromiseRule, termsOf } from './PlainDeal';
import { ReadyDock } from './Ready';
import { alreadyOnTable, partnersOf, rowStatus, tableOf } from './table';
import { useArmed } from './useArmed';

// Negosiasi. An offer to answer comes first; otherwise the Jubir stands at the table ("meja"), picks a
// partner and offers a deal. The rest of the team sees the same table and who presses.

const RULE = 'Tepati janji +1 poin. Ingkar −1 poin.';

/** What the Jubir is putting together. DecideScreen owns it, so an offer or a policy change never loses it. */
export interface OfferDraft {
  page: 'meja' | 'siap' | 'sendiri';
  to: Role | null;
  /** Which ready-made deal is on show. */
  index: number;
  mine: string;
  theirs: string;
  /** Offers put aside with "Jawab nanti", and withdrawn ones the player has seen. */
  later: string[];
  /** Reading offers in the middle of something else; it comes back afterwards. */
  reading: boolean;
}
export const EMPTY_OFFER: OfferDraft = { page: 'meja', to: null, index: 0, mine: '', theirs: '', later: [], reading: false };

/** The offer to put in front of this team now, if any. */
export function offerOnShow(view: PlayerView, draft: OfferDraft, busy: boolean): PactView | null {
  const next = tableOf(view.pacts, view.team!.role, view.lobby?.maxPacts).incoming.find(p => !draft.later.includes(p.id));
  // Only the Jubir composes; a draft page left from before the Jubir changed holds nobody up.
  const composing = view.me.isSpokesperson && draft.page !== 'meja';
  return next && (draft.reading || !(busy || composing)) ? next : null;
}

interface LobbyProps {
  view: PlayerView;
  send: Send;
  draft: OfferDraft;
  onDraft: (patch: Partial<OfferDraft>) => void;
}

/** "Tawaran baru dari Pengusaha", over whatever the player is in the middle of. */
export function OfferAlert({ view, draft, onDraft }: Omit<LobbyProps, 'send'>) {
  const { incoming, withdrawn } = tableOf(view.pacts, view.team!.role, view.lobby?.maxPacts);
  const waiting = incoming.filter(p => !draft.later.includes(p.id));
  return (
    <div role="status">
      {!waiting.length && withdrawn && !draft.later.includes(withdrawn.id) && (
        <SlideIn className="callout offer-alert">
          <p>{ROLE_LABEL[withdrawn.from]} menarik tawarannya.</p>
          <button type="button" className="btn small" onClick={() => onDraft({ later: [...draft.later, withdrawn.id] })}>Oke</button>
        </SlideIn>
      )}
      {waiting.length > 0 && (
        <SlideIn className="callout offer-alert">
          <p>Tawaran baru dari {ROLE_LABEL[waiting[0]!.from]}.</p>
          <button type="button" className="btn small" onClick={() => onDraft({ reading: true })}>Lihat</button>
        </SlideIn>
      )}
    </div>
  );
}

/** What we get over what we promise. Long promises are set smaller, so both halves show at once. */
function DealTicket({ partner, role, get, give }: { partner: Role; role: Role; get: string; give: string }) {
  const long = Math.max(get.length, give.length) > 36;
  return (
    <div className={`flex grow flex-col${long ? ' long-deal' : ''}`}>
      <Ticket halves={[{ role: partner, label: 'Kamu dapat', text: get, expression: 'senang' }, { role, label: 'Kamu janji', text: give }]} />
    </div>
  );
}

/** An offer to this team, and its answer. */
export function IncomingScreen({ view, send, draft, onDraft, pact }: LobbyProps & { pact: PactView }) {
  const role = view.team!.role;
  const { partner, give, get } = dealSides(pact, role);
  const jubir = view.me.isSpokesperson;
  const { incoming, withdrawn } = tableOf(view.pacts, role, view.lobby?.maxPacts);
  const others = incoming.filter(p => !draft.later.includes(p.id)).length - 1;
  // An offer can appear, or take a withdrawn one's place, right under a thumb: wait a moment before
  // the answer counts, and again after answering, until the server has moved the offer on.
  const [armed, disarm] = useArmed();
  const answer = (accept: boolean) => {
    disarm();
    if (withdrawn) onDraft({ later: [...draft.later, withdrawn.id] }); // old news by now
    send({ t: 'pactRespond', pactId: pact.id, accept });
  };
  const later = () => onDraft({ later: [...draft.later, pact.id] });
  const pemula = view.options.mode === 'pemula';
  const terms = termsOf(pact, role);
  const clash = pemula ? clashWith(view.pacts, role, terms.mine) : null;
  const breaks = !!view.decision?.proposers && ownPromises([{ ...pact, status: 'disepakati' }], view.decision.locked?.decision ?? view.decision.majority).some(p => !p.holds);
  return (
    <Screen
      title={pemula ? offerTitle(partner) : `${ROLE_LABEL[partner]} mengajak barter`}
      className={pemula ? 'plain-offer' : ''}
      action={jubir ? (
        <>
          {!pemula && <p className="dock-note">{RULE}</p>}
          <div className="dock-pair">
            <button type="button" className="btn" disabled={!armed} onClick={() => answer(false)}><AnswerWords word="Tolak" note={pemula && 'bebas pilih'} /></button>
            <button type="button" className="btn primary" disabled={!armed} onClick={() => answer(true)}><AnswerWords word="Setuju" note={pemula && (clash ? 'ingkar janji lain' : breaks ? 'harus ganti pilihan' : `ditepati: +${view.points.pactKept}`)} /></button>
          </div>
          <button type="button" className="btn small" onClick={later}>Jawab nanti</button>
        </>
      ) : (
        <>
          <p className="dock-note">Jubir ({view.team!.spokesperson ?? '-'}) yang menjawab. Beri tahu pendapatmu.</p>
          <button type="button" className="btn" onClick={later}>{others > 0 ? 'Tawaran berikutnya' : 'Lihat semua janji'}</button>
        </>
      )}
    >
      <SlideIn className="flex grow flex-col gap-3">
        {pemula
          ? <><PromiseRule view={view} /><PlainDeal view={view} partner={partner} {...terms} /></>
          : <DealTicket partner={partner} role={role} get={get} give={give} />}
      </SlideIn>
      {/* In Pemula the Jubir reads it on the button itself. */}
      {(breaks || clash) && !(pemula && jubir) && <p className="card-warning text-center">{clash ? `Bentrok dengan janji ke ${ROLE_LABEL[clash]}.` : 'Pilihan timmu sekarang belum menepati janji ini.'}</p>}
      {others > 0 && <p className="dock-note">{others} tawaran lain menunggu.</p>}
    </Screen>
  );
}

/** An answer's word, and in Pemula what it means underneath. */
function AnswerWords({ word, note }: { word: string; note: string | false }) {
  return note ? <span className="answer-words">{word}<small>{note}</small></span> : word;
}

/** Ways from the table to the team's own choice: open the choices, or take the promised one at once. */
interface TableProps { onPolicy: () => void; onPromised: (cardId: string) => void }

export function LobbyScreen(props: LobbyProps & TableProps) {
  const { view, draft } = props;
  const jubir = view.me.isSpokesperson;
  if (jubir && view.lobby && draft.to && draft.page === 'siap') return <><OfferAlert {...props} /><ReadyMade {...props} to={draft.to} /></>;
  if (jubir && view.lobby && draft.to && draft.page === 'sendiri') {
    return <><OfferAlert {...props} /><OwnDeal {...props} to={draft.to} /></>;
  }
  return <><OfferAlert {...props} /><TableScreen {...props} /></>;
}

/** Who to deal with, what stands so far, and the team's own policy. */
function TableScreen({ view, send, draft, onDraft, onPolicy, onPromised }: LobbyProps & TableProps) {
  const role = view.team!.role;
  const lobby = view.lobby;
  const jubir = view.me.isSpokesperson;
  const table = tableOf(view.pacts, role, lobby?.maxPacts);
  const waiting = table.incoming.length;
  const pemula = view.options.mode === 'pemula';
  const title = !jubir ? 'Bantu Jubir menawar' : !lobby ? 'Bicara dengan tim lain' : table.full ? 'Janji timmu sudah penuh' : pemula ? 'Saling janji dengan siapa?' : 'Mau barter dengan siapa?';
  // This player's own vote, or the empty one of someone who has not chosen yet.
  const ctx = view.decision!;
  const promised = pemula && !ctx.locked ? promisedCard(view, ctx.myProposal ?? { ...ctx.majority, cardId: null }) : null;
  const breaks = pemula && !ctx.locked && ownPromises(view.pacts, ctx.majority).some(p => !p.holds);
  const start = (to: Role) => {
    const hasDeals = lobby!.suggestions.some(s => s.to === to);
    // Coming back to the same partner finds the draft as it was.
    onDraft({ page: hasDeals ? 'siap' : 'sendiri', to, ...(to === draft.to ? {} : { index: 0, mine: '', theirs: '' }) });
  };
  return (
    <Screen title={title} action={(
      <>
        {promised && <button type="button" className="btn primary" onClick={() => onPromised(promised)}>{ctx.myProposal ? 'Tepati janji: ganti pilihan' : 'Pilih yang dijanjikan'}</button>}
        <ReadyDock view={view} send={send} unsettled={!!promised || breaks || (pemula && jubir && !!lobby && !table.rows.length)} />
      </>
    )}>
      {pemula && !table.rows.length && <PromiseRule view={view} />}
      {waiting > 0 && (
        <div className="callout offer-alert" role="status">
          <p>{waiting} tawaran menunggu jawaban.</p>
          <button type="button" className="btn small" onClick={() => onDraft({ later: draft.later.filter(id => !table.incoming.some(p => p.id === id)) })}>Lihat</button>
        </div>
      )}
      {jubir && lobby && !table.full && <PartnerGrid view={view} maxPacts={lobby.maxPacts} onPick={start} />}
      {jubir && lobby && table.full && <p>{table.agreed === table.live ? 'Tidak bisa menambah lagi tahun ini. Sekarang tinggal menepatinya.' : `Batasnya ${lobby.maxPacts} per tahun, termasuk yang masih menunggu. Tarik satu tawaran kalau mau mengganti.`}</p>}
      {jubir && !lobby && <p>Datangi tim lain dan bahas apa yang bisa saling dibantu.</p>}
      {!jubir && (table.rows.length > 0
        ? <p>Jubir ({view.team!.spokesperson ?? '-'}) yang menawar. Usulkan janji yang untung untuk timmu.</p>
        : (
          <SlideIn className="flex grow flex-col">
            <FaceCard role={role}>
              {!pemula && <p className="card-title">Tim mana yang bisa membantu kalian?</p>}
              <p className="year-copy">Jubir ({view.team!.spokesperson ?? '-'}) yang menawar dan menjawab. Bisikkan idemu, atau ikut datangi tim lain.</p>
            </FaceCard>
          </SlideIn>
        ))}
      {table.rows.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2>Janji timmu <span className="deal-count">{table.agreed} disepakati</span></h2>
          <ul className="flex flex-col gap-3">{table.rows.map(p => <DealRow key={p.id} view={view} pact={p} role={role} onWithdraw={jubir ? () => send({ t: 'pactRespond', pactId: p.id, accept: false }) : undefined} />)}</ul>
        </section>
      )}
      <PolicyLine view={view} onPolicy={onPolicy} />
    </Screen>
  );
}

function PartnerGrid({ view, maxPacts, onPick }: { view: PlayerView; maxPacts: number; onPick: (role: Role) => void }) {
  return (
    <ul className="partner-grid">
      {partnersOf(view, view.team!.role, maxPacts).map(({ role, blocked }) => (
        <li key={role}>
          <button type="button" className="partner" disabled={!!blocked} onClick={() => onPick(role)} {...roleProps(role)}>
            <span className="partner-face" aria-hidden="true"><Portrait role={role} /></span>
            <span className="partner-name">{ROLE_LABEL[role]}{blocked && <small>{blocked}</small>}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function DealRow({ view, pact, role, onWithdraw }: { view: PlayerView; pact: PactView; role: Role; onWithdraw?: () => void }) {
  const { partner, give, get } = dealSides(pact, role);
  const terms = termsOf(pact, role);
  const pemula = view.options.mode === 'pemula';
  return (
    <li className={`deal-row ${pact.status}`}>
      <div className="deal-row-head">
        <RoleMark role={partner} small />
        <strong className="grow">{ROLE_LABEL[partner]}</strong>
        <span className={`tag${pact.status === 'disepakati' ? '' : ' soft'}`}>{rowStatus(pact, role)}</span>
      </div>
      <p><strong>{pemula ? 'Mereka pilih' : 'Kamu dapat'}:</strong> {pemula ? choiceOf(view, terms.theirs, get) : get}</p>
      <p><strong>{pemula ? 'Kamu pilih' : 'Kamu janji'}:</strong> {pemula ? choiceOf(view, terms.mine, give) : give}</p>
      {onWithdraw && pact.status === 'diajukan' && <button type="button" className="btn small self-start" onClick={onWithdraw}>Tarik tawaran</button>}
    </li>
  );
}

/** The team's policy as it stands, still open to change; it warns when it would break a deal just made. */
function PolicyLine({ view, onPolicy }: { view: PlayerView; onPolicy: () => void }) {
  const ctx = view.decision!;
  const decision = ctx.locked?.decision ?? ctx.majority;
  const broken = ownPromises(view.pacts, decision).filter(p => !p.holds);
  const mine = ctx.myProposal;
  const pemula = ctx.mode === 'pemula';
  const role = view.team!.role;
  // Two promises of different choices: one is broken whatever the team does.
  const clash = pemula && view.pacts.some(p => p.status === 'disepakati' && (p.from === role || p.to === role) && clashWith(view.pacts, role, termsOf(p, role).mine));
  return (
    <section className="card">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <p className="kicker">{pemula ? 'Pilihan' : 'Kebijakan'} timmu{ctx.locked ? ', sudah sah' : ' sementara'}</p>
          <p className="text-md font-bold">{ctx.locked || ctx.proposers ? cardName(ctx, decision.cardId) : 'Belum ada yang memilih'}</p>
        </div>
        {!ctx.locked && <button type="button" className="btn small" aria-label={mine ? 'Ganti pilihanku' : pemula ? 'Pilih satu' : 'Pilih kebijakan'} onClick={onPolicy}>{mine ? 'Ganti' : 'Pilih'}</button>}
      </div>
      {broken.map(p => <p key={p.pact.id} className="card-warning">{pemula ? `${clash ? 'Janjimu bentrok, ingkar' : 'Ingkar janji'} ke ${ROLE_LABEL[p.partner]}: ${promisePoints(view, false)}` : `Pilihan ini mengingkari janji ke ${ROLE_LABEL[p.partner]}: ${p.give}`}.</p>)}
    </section>
  );
}

/** Everything both ways of composing share: the way back, and why nothing can be sent. */
const backButton = (onDraft: LobbyProps['onDraft']): ReactNode => (
  <button type="button" className="btn small self-start" onClick={() => onDraft({ page: 'meja' })}>Ganti tim</button>
);

function blockedReason(view: PlayerView, mine: string, theirs: string): string | null {
  if (alreadyOnTable(view.pacts, mine, theirs)) return 'Sudah ditawarkan';
  return tableOf(view.pacts, view.team!.role, view.lobby!.maxPacts).full ? 'Janji timmu penuh' : null;
}

/** Ready-made deals with one team, one at a time. */
function ReadyMade({ view, send, draft, onDraft, to }: LobbyProps & { to: Role }) {
  const deals = view.lobby!.suggestions.filter(s => s.to === to);
  const at = draft.index % deals.length;
  const deal = deals[at]!;
  const blocked = blockedReason(view, deal.fromTerm, deal.toTerm);
  const pemula = view.options.mode === 'pemula';
  const offer = () => {
    send({ t: 'pactPropose', to, fromTerm: deal.fromTerm as PactTermId, toTerm: deal.toTerm as PactTermId });
    onDraft({ page: 'meja', to: null });
  };
  return (
    <Screen
      title={`Tawaran ke ${ROLE_LABEL[to]}`}
      action={(
        <>
          <p className="dock-note" role="status">{deals.length > 1 ? `Tawaran ${at + 1} dari ${deals.length}. ` : ''}{!pemula && RULE}</p>
          <button type="button" className="btn primary" disabled={!!blocked} onClick={offer}>{blocked ?? `Tawarkan ke ${ROLE_LABEL[to]}`}</button>
          <div className={deals.length > 1 ? 'dock-pair' : 'contents'}>
            {deals.length > 1 && <button type="button" className="btn small" onClick={() => onDraft({ index: (at + 1) % deals.length })}>Tawaran lain</button>}
            <button type="button" className="btn small" onClick={() => onDraft({ page: 'sendiri' })}>Buat sendiri</button>
          </div>
        </>
      )}
    >
      {backButton(onDraft)}
      <SlideIn key={`${deal.fromTerm}-${deal.toTerm}`} from="kanan" className={`flex grow flex-col${pemula ? ' gap-3' : ''}`}>
        {pemula ? <PlainDeal view={view} partner={to} theirs={deal.toTerm} mine={deal.fromTerm} /> : <DealTicket partner={to} role={view.team!.role} get={deal.toText} give={deal.fromText} />}
      </SlideIn>
    </Screen>
  );
}

/** In Pemula a promise is a choice, so it says what it does. */
function termNote(view: PlayerView, term: string): ReactNode {
  const choice = view.lobby!.choices[term];
  if (!choice) return undefined;
  return <Effects now={choice.effects} later={choice.delayed} gamble={choice.gamble} role={view.team!.role} lastYear={view.year === view.maxYears} />;
}

/** A deal of the team's own: our promise, then theirs. */
function OwnDeal({ view, send, draft, onDraft, to }: LobbyProps & { to: Role }) {
  const lobby = view.lobby!;
  const role = view.team!.role;
  const blocked = draft.mine && draft.theirs ? blockedReason(view, draft.mine, draft.theirs) : null;
  const clash = view.options.mode === 'pemula' && draft.mine ? clashWith(view.pacts, role, draft.mine) : null;
  const terms = (of: Role, field: 'mine' | 'theirs') => (
    <fieldset className="tiles">
      <legend className="sr-only">Pilih satu janji</legend>
      {lobby.terms[of].map(t => <OptionTile key={t.id} name={field} checked={draft[field] === t.id} onChange={() => onDraft({ [field]: t.id })} title={choiceOf(view, t.id, t.text)} note={termNote(view, t.id)} />)}
    </fieldset>
  );
  const offer = () => {
    send({ t: 'pactPropose', to, fromTerm: draft.mine as PactTermId, toTerm: draft.theirs as PactTermId });
    onDraft({ page: 'meja', to: null });
  };
  const hasDeals = lobby.suggestions.some(s => s.to === to);
  return (
    <Stepper
      noun="Langkah"
      doneLabel="Tawarkan"
      start={draft.mine ? 1 : 0}
      onDone={offer}
      onExit={() => onDraft({ page: hasDeals ? 'siap' : 'meja' })}
      steps={[
        { id: 'mine', title: 'Apa janji kalian?', ready: !!draft.mine, content: <>{terms(role, 'mine')}{clash && <p className="card-warning" role="status">Bentrok dengan janji ke {ROLE_LABEL[clash]}. Satu pasti ingkar.</p>}</> },
        {
          id: 'theirs',
          title: `Apa janji ${ROLE_LABEL[to]}?`,
          ready: !!draft.theirs && !blocked,
          content: (
            <>
              <p>Sebagai gantinya, kalian berjanji: <strong>{choiceOf(view, draft.mine, lobby.terms[role].find(t => t.id === draft.mine)?.text ?? '')}</strong>.</p>
              {terms(to, 'theirs')}
              {blocked && <p className="card-warning" role="status">{blocked}. Pilih janji lain.</p>}
            </>
          ),
        },
      ]}
    />
  );
}
