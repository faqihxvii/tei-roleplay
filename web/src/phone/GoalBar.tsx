import type { PlayerView } from '../../../room/src/views';
import { isOknum } from '../promises';
import { shownNow, useReveal } from '../reveal';
import { indexFor } from '../score';
import { signed } from '../text';

/** Mode Pemula's goal, on every screen until the game is over. */
export function GoalLine() {
  return <p className="goal-line"><span>Jaga negara sampai tahun 5.</span> <span>Poin terbanyak menang.</span></p>;
}

/**
 * "Perkiraan poin akhir": each source of points as the engine would count it now. During Hasil
 * nothing here may run ahead of the projector, so every part waits for its turn.
 */
export function GoalPoints({ view, now }: { view: PlayerView; now: () => number }) {
  const progress = useReveal(view, now);
  const { index, ending } = shownNow(view, progress);
  const team = view.team!;
  const { points } = view;
  if (index === null || !ending || !team.agenda) return null;
  // Only the hidden Oknum gains from a fall, and nothing else counts for it (scoring.ts).
  const oknum = isOknum(view);
  if (ending === 'kolaps') return <p className="goal-over">Negara runtuh. {oknum ? `Misimu: +${points.agenda} poin.` : view.options.oknum ? 'Timmu 0 poin.' : 'Semua tim 0 poin.'}</p>;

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
  // A mission checked at every year's end fails on this board, but this year can still save it.
  const atRisk = achieved && goals.some(g => g.everyYear && g.gap);
  // Never "0" while it can still come: that read as points taken away.
  const [missionName, missionNote] = goals.some(g => g.lost) ? ['Misi gagal', '0 poin']
    : !achieved ? ['Misi belum', `tercapai: +${points.agenda}`] : atRisk ? ['Misi belum', `aman: +${points.agenda}`] : [`Misi: +${points.agenda}`, 'sejauh ini'];
  return (
    <section className="goal-points" aria-label="Poin kalau selesai sekarang">
      <p className="goal-points-label">Perkiraan poin akhir</p>
      <dl>
        <Cell title={missionName!} value={achieved && !atRisk ? points.agenda : 0} note={missionNote!} />
        <Cell title={`Negara ${index}/10: ${pointsText(oknum ? 0 : country)}`} value={oknum ? 0 : country} note={oknum ? 'bukan poinmu' : next} />
        {!oknum && kept + broken > 0 && <Cell title={`Janji: ${pointsText(promises)}`} value={promises} note="sejauh ini" />}
      </dl>
    </section>
  );
}

const pointsText = (value: number) => (value ? signed(value) : '0');

function Cell({ title, value, note }: { title: string; value: number; note: string }) {
  return (
    <div className={`goal-cell${value > 0 ? ' plus' : value < 0 ? ' minus' : ''}`}>
      <dt>{title}</dt>
      <dd>{note}</dd>
    </div>
  );
}
