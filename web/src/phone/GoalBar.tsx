import type { PlayerView } from '../../../room/src/views';
import { endingAt } from '../../../engine/src/scoring';
import { shownNow, useReveal } from '../reveal';
import { signed } from '../text';

/** Mode Pemula's goal, on every screen until the game is over. */
export function GoalLine() {
  return <p className="goal-line"><span>Jaga negara sampai tahun 5.</span> <span>Poin terbanyak menang.</span></p>;
}

/** The lowest index that ends well enough, straight from the engine's own scale. */
const indexFor = (ending: 'sejahtera' | 'bertahan') => Array.from({ length: 11 }, (_, i) => i).find(i => endingAt(i) === ending)!;

/**
 * "Kalau selesai sekarang": each source of points as the engine would count it now. During Hasil
 * nothing here may run ahead of the projector, so every part waits for its turn.
 */
export function GoalPoints({ view, now }: { view: PlayerView; now: () => number }) {
  const progress = useReveal(view, now);
  const { index, ending } = shownNow(view, progress);
  const team = view.team!;
  const { points } = view;
  if (index === null || !ending || !team.agenda) return null;
  // Only the hidden Oknum gains from a fall, and nothing else counts for it (scoring.ts).
  const oknum = team.agenda.name === 'Oknum';
  if (ending === 'kolaps') return <p className="goal-over">Negara runtuh. {oknum ? `Misimu: +${points.agenda} poin.` : 'Semua tim 0 poin.'}</p>;

  const mission = team.agenda.mission;
  const waiting = view.step === 'pengungkapan' && !progress.board && mission?.before;
  const achieved = waiting ? waiting.achieved : team.agenda.achieved;
  const goals = waiting ? waiting.goals : mission?.goals ?? [];
  const role = team.role;
  const unseen = (view.reveal?.pacts ?? []).filter(p => (p.from === role || p.to === role) && !progress.pacts.some(s => s.id === p.id));
  const hidden = unseen.map(p => (p.from === role ? p.result?.keptFrom : p.result?.keptTo));
  const kept = team.promises.kept - hidden.filter(k => k === true).length;
  const broken = team.promises.broken - hidden.filter(k => k === false).length;
  const promises = kept * points.pactKept + broken * points.pactBroken;

  const country = points.bonus[ending];
  const next = ending === 'sejahtera' ? 'sejahtera'
    : ending === 'bertahan' ? `sejahtera di ${indexFor('sejahtera')}: +${points.bonus.sejahtera}`
      : `bertahan di ${indexFor('bertahan')}: +${points.bonus.bertahan}`;
  const missionNote = !achieved ? (goals.some(g => g.lost) ? 'gagal' : `tercapai: +${points.agenda}`) : goals.some(g => g.gap) ? 'terancam' : 'sejauh ini';
  return (
    <section className="goal-points" aria-label="Poin kalau selesai sekarang">
      <p className="goal-points-label">Kalau selesai sekarang</p>
      <dl>
        <Cell name="Misi" value={achieved ? points.agenda : 0} note={missionNote} />
        <Cell name={`Negara ${index}/10`} value={oknum ? 0 : country} note={oknum ? 'bukan poinmu' : next} />
        {!oknum && kept + broken > 0 && <Cell name="Janji" value={promises} note="sejauh ini" />}
      </dl>
    </section>
  );
}

function Cell({ name, value, note }: { name: string; value: number; note: string }) {
  return (
    <div className={`goal-cell${value > 0 ? ' plus' : value < 0 ? ' minus' : ''}`}>
      <dt>{name}: {value ? signed(value) : '0'}</dt>
      <dd>{note}</dd>
    </div>
  );
}
