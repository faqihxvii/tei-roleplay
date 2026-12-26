import { useState } from 'react';
import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import type { MissionMove } from '../../../../engine/src/content/missions';
import { INDICATORS, type Decision } from '../../../../engine/src/types';
import type { CardView, EffectView, Gamble, PlayerView } from '../../../../room/src/views';
import { votesFor } from '../../levers';
import { EffectRow, Effects } from '../../plain/Effects';
import { PlainMeters } from '../../plain/PlainMeter';
import { goodAndBad, levelWord, lowerFirst, phrase, previewStats, ruins, statName, upperFirst } from '../../plain/words';
import { ownPromises, promisePoints, type OwnPromise } from '../../promises';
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
  const goals = view.team!.agenda?.mission?.goals ?? [];
  const unmet = goals.filter(g => g.gap);
  // Every goal still open is a meter of the country, and none of these choices brings one closer.
  const needsOthers = unmet.length > 0 && !goals.some(g => g.lost) && unmet.every(g => INDICATORS.some(stat => statName(stat) === g.name))
    && !ctx.hand.some(c => ctx.missions[c.id]?.some(m => m.way === 'maju'));
  const waits = view.aturanBaru === 'efekTertunda' && ctx.hand.some(c => c.delayed.length);
  return (
    <Screen className="choose" action={onCancel && <button type="button" className="btn small" onClick={onCancel}>Batal</button>}>
      <ProblemCard view={view} slim={!!open} />
      {waits && !open && <WaitingRule />}
      <div className="choose-head">
        <h1 className="screen-title" tabIndex={-1}>{open ? 'Yakin pilih ini?' : 'Pilih satu'}</h1>
        {needsOthers && !open && <p>Tahun ini misimu butuh tim lain.</p>}
      </div>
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
                : !open && <Effects now={card.effects} later={card.delayed} gamble={card.gamble} role={ctx.role} lastYear={view.year === view.maxYears} />}
            </li>
          );
        })}
      </ul>
      {open && <p className="dock-note">Baru dampak timmu, belum tim lain.</p>}
    </Screen>
  );
}

/** One choice before it is made: where the meters would go, the mission, the promises, and what happens next. */
function Weigh({ view, card, promises, onPick }: { view: PlayerView; card: CardView; promises: OwnPromise[]; onPick: () => void }) {
  const ctx = view.decision!;
  const stats = view.stats!;
  const mission = ctx.missions[card.id] ?? [];
  // A bribe has two ways to end, so it is weighed twice.
  const ways = card.gamble
    ? [{ kalau: 'berhasil' as const, effects: card.gamble.berhasil }, { kalau: 'ketahuan' as const, effects: card.gamble.ketahuan }]
    : [{ kalau: undefined, effects: card.effects }];
  const fallen = INDICATORS.filter(stat => ways.some(w => ruins(stats, w.effects, view.crisis!.nanti).includes(stat)));
  const jubir = view.me.isSpokesperson;
  const next = ctx.members < 2 ? 'Nanti kamu sahkan.'
    : jubir ? 'Suara terbanyak kamu sahkan nanti.' : `Suara terbanyak disahkan Jubir${view.team!.spokesperson ? ` (${view.team!.spokesperson})` : ''}.`;
  return (
    <div className="weigh">
      {fallen.map(stat => <p key={stat} className="card-warning">Negara bisa runtuh: {statName(stat)} {levelWord(stat, stat === 'kas' || stat === 'kepercayaan' ? 0 : 10).toLowerCase()}!</p>)}
      {ways.map(way => <Outlook key={way.kalau ?? 'pasti'} view={view} {...way} mission={mission.filter(m => m.kalau === way.kalau)} />)}
      {(card.delayed.length > 0 || promises.length > 0) && (
        <ul className="plain-effects">
          {card.delayed.length > 0 && <LaterRow view={view} card={card} />}
          {promises.map(p => <PromiseRow key={p.pact.id} promise={p} view={view} />)}
        </ul>
      )}
      <button type="button" className="btn primary" onClick={onPick}>Ya, pilih ini</button>
      {view.step !== 'pengesahan' && <p className="dock-note">{next}</p>}
    </div>
  );
}

/** Where one way of ending leaves the country and the team. */
function Outlook({ view, kalau, effects, mission }: { view: PlayerView; kalau?: keyof Gamble; effects: EffectView[]; mission: MissionMove[] }) {
  const stats = view.stats!;
  const { role } = view.decision!;
  const moved = INDICATORS.filter(stat => effects.some(e => e.stat === stat));
  const own = effects.filter(e => !(INDICATORS as readonly string[]).includes(e.stat));
  // The team's own number is already in the mission line when that is what the mission is about.
  const { good, bad } = goodAndBad(own.filter(e => !mission.some(m => m.text.startsWith(statName(e.stat, role)))), role);
  // It counts for points only through a mission that names it.
  const worth = own.some(e => view.team!.agenda?.mission?.goals.some(g => g.name === statName(e.stat, role))) ? '' : ', tidak jadi poin';
  return (
    <>
      {kalau && <h2 className="weigh-when">Kalau {kalau}</h2>}
      {moved.length > 0 && <PlainMeters preview stats={previewStats(stats, effects)} from={stats} only={moved} />}
      {(good || bad || !moved.length || mission.length > 0) && (
        <ul className="plain-effects">
          {good && <EffectRow kind="baik">{good}{worth}</EffectRow>}
          {bad && <EffectRow kind="buruk">{bad}{worth}</EffectRow>}
          {!moved.length && <li className="plain-effect">Keadaan negara tidak berubah</li>}
          <MissionRows moves={mission} kalau={false} />
        </ul>
      )}
    </>
  );
}

function LaterRow({ view, card }: { view: PlayerView; card: CardView }) {
  const next = phrase(card.delayed, view.decision!.role);
  if (!next) return null;
  return <EffectRow kind="nanti">{view.year === view.maxYears ? 'Hasilnya datang setelah permainan selesai' : `Tahun depan: ${lowerFirst(next)}`}</EffectRow>;
}

/** Whether a choice keeps the team's word, and what that is worth. */
export function PromiseRow({ promise, view }: { promise: OwnPromise; view: PlayerView }) {
  return (
    <EffectRow kind={promise.holds ? 'baik' : 'buruk'}>
      {upperFirst(`${promise.holds ? 'tepati' : 'ingkar'} janji ke ${ROLE_LABEL[promise.partner]}: ${promisePoints(view, promise.holds)}`)}
    </EffectRow>
  );
}
