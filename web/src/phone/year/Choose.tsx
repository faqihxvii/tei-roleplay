import { useState } from 'react';
import { RULES } from '../../../../engine/src/rules';
import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import { INDICATORS, type Decision, type Indicator } from '../../../../engine/src/types';
import type { CardView, PlayerView } from '../../../../room/src/views';
import { votesFor } from '../../levers';
import { EffectRow, Effects } from '../../plain/Effects';
import { PlainMeters } from '../../plain/PlainMeter';
import { goodAndBad, levelWord, phrase, previewStats, statName, upperFirst } from '../../plain/words';
import { ownPromises, type OwnPromise } from '../../promises';
import { zoneOf } from '../../text';
import { MissionRows } from '../Mission';
import { Screen } from '../Screen';
import { CARD, completeDecision, preview, promisesOn, type Answers } from './draft';
import { ProblemCard, WaitingRule } from './Problem';

/** Mode Pemula: the problem and its three answers on one screen; touching one opens what it would do. */
export function ChooseScreen({ view, answers, onDone, onCancel }: {
  view: PlayerView;
  answers: Answers;
  onDone: (decision: Decision) => void;
  onCancel?: () => void;
}) {
  const ctx = view.decision!;
  const [open, setOpen] = useState<string | null>(null);
  const values = ctx.hand.map(c => c.id);
  const waits = view.aturanBaru === 'efekTertunda' && ctx.hand.some(c => c.delayed.length);
  return (
    <Screen className="choose" action={onCancel && <button type="button" className="btn small" onClick={onCancel}>Batal</button>}>
      <ProblemCard view={view} slim={!!open} />
      {waits && !open && <WaitingRule />}
      <h1 className="screen-title" tabIndex={-1}>{open ? 'Yakin pilih ini?' : 'Pilih satu'}</h1>
      <ul className="choices">
        {ctx.hand.map(card => {
          const decision = preview(ctx, { [CARD]: card.id });
          const promises = promisesOn(view.pacts, decision, CARD, values);
          const votes = ctx.members > 1 ? votesFor(ctx, CARD, card.id) : 0;
          const isOpen = open === card.id;
          return (
            <li key={card.id} className={`choice${isOpen ? ' open' : ''}`}>
              <div className="choice-head">
                <button type="button" className="choice-name" aria-expanded={isOpen} disabled={!card.playable} onClick={() => setOpen(isOpen ? null : card.id)}>{card.name}</button>
                {promises.some(p => p.holds) && <span className="tag soft">janjimu</span>}
                {answers[CARD] === card.id && <span className="tag">pilihanmu</span>}
                {votes > 0 && <span className="tag">{votes} suara</span>}
              </div>
              {isOpen
                ? <Weigh view={view} card={card} promises={ownPromises(view.pacts, decision)} onPick={() => onDone(completeDecision(ctx, { [CARD]: card.id })!)} />
                : !open && <Effects now={card.effects} later={card.delayed} role={ctx.role} lastYear={view.year === view.maxYears} />}
            </li>
          );
        })}
      </ul>
      {open && <p className="dock-note">Ini dampak timmu saja. Tim lain juga memilih.</p>}
    </Screen>
  );
}

/** One choice before it is made: where the meters would go, the mission, the promises, and what happens next. */
function Weigh({ view, card, promises, onPick }: { view: PlayerView; card: CardView; promises: OwnPromise[]; onPick: () => void }) {
  const ctx = view.decision!;
  const stats = view.stats!;
  const after = previewStats(stats, card.effects);
  const moved = INDICATORS.filter(stat => card.effects.some(e => e.stat === stat));
  const fallen = ruins(view, card);
  const own = card.effects.filter(e => !(INDICATORS as readonly string[]).includes(e.stat));
  const missionSays = ctx.missions[card.id] ?? [];
  // The team's own number is already in the mission line when that is what the mission is about.
  const unsaid = own.filter(e => !missionSays.some(m => m.text.startsWith(statName(e.stat, ctx.role))));
  const { good, bad } = goodAndBad(unsaid, ctx.role);
  const jubir = view.me.isSpokesperson;
  const next = ctx.members < 2 ? 'Nanti kamu sahkan.'
    : jubir ? 'Suara terbanyak kamu sahkan nanti.' : `Suara terbanyak disahkan Jubir${view.team!.spokesperson ? ` (${view.team!.spokesperson})` : ''}.`;
  return (
    <div className="weigh">
      {fallen.map(stat => <p key={stat} className="card-warning">Negara bisa runtuh: {statName(stat)} {levelWord(stat, stat === 'kas' || stat === 'kepercayaan' ? 0 : 10).toLowerCase()}!</p>)}
      {moved.length > 0 && <PlainMeters preview stats={after} from={stats} only={moved} />}
      <ul className="plain-effects">
        {good && <EffectRow kind="baik">{good}</EffectRow>}
        {bad && <EffectRow kind="buruk">{bad}</EffectRow>}
        {card.delayed.length > 0 && <LaterRow view={view} card={card} />}
        {!moved.length && <li className="plain-effect">Keadaan negara tidak berubah</li>}
        <MissionRows moves={missionSays} />
        {promises.map(p => <PromiseRow key={p.pact.id} promise={p} view={view} />)}
      </ul>
      <button type="button" className="btn primary" onClick={onPick}>Ya, pilih ini</button>
      {view.step !== 'pengesahan' && <p className="dock-note">{next}</p>}
    </div>
  );
}

function LaterRow({ view, card }: { view: PlayerView; card: CardView }) {
  const next = phrase(card.delayed, view.decision!.role);
  return <EffectRow kind="nanti">{view.year === view.maxYears ? 'Hasilnya datang setelah permainan selesai' : `Tahun depan: ${next.charAt(0).toLowerCase()}${next.slice(1)}`}</EffectRow>;
}

/** Whether a choice keeps the team's word, and what that is worth. */
export function PromiseRow({ promise, view }: { promise: OwnPromise; view: PlayerView }) {
  const { pactKept, pactBroken } = view.points;
  return (
    <EffectRow kind={promise.holds ? 'baik' : 'buruk'}>
      {upperFirst(`${promise.holds ? 'tepati' : 'ingkar'} janji ke ${ROLE_LABEL[promise.partner]}: ${promise.holds ? `+${pactKept}` : `−${Math.abs(pactBroken)}`} poin`)}
    </EffectRow>
  );
}

/** Meters this choice alone could push to the end, counting the yearly bill that comes with the later years. */
function ruins(view: PlayerView, card: CardView): Indicator[] {
  const bill = view.year >= RULES.eskalasiKrisisMulaiTahun ? [{ stat: 'kas' as const, amount: -RULES.bebanRutinKas }] : [];
  const after = previewStats(view.stats!, [...card.effects, ...bill]);
  return INDICATORS.filter(stat => card.effects.some(e => e.stat === stat && !e.good) && zoneOf(stat, after[stat]) === 'kolaps');
}
