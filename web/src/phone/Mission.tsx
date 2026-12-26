import type { MissionGoal, MissionMove } from '../../../engine/src/content/missions';
import type { PlayerView } from '../../../room/src/views';
import { EffectIcon, EffectRow } from '../plain/Effects';
import { lowerFirst, upperFirst } from '../plain/words';

type Agenda = NonNullable<NonNullable<PlayerView['team']>['agenda']>;

/** The secret mission as Pemula tells it: the words, what it is worth, and who may see it. */
export function MissionCard({ agenda, points }: { agenda: Agenda; points: number }) {
  return (
    <section className="panel-dark mission-card">
      <h2 className="mission-head"><span><EffectIcon kind="misi" /> Misi rahasiamu</span><strong>+{points} poin</strong></h2>
      <p className="mission-words">{agenda.mission?.plain ?? agenda.description}</p>
      <p className="agenda-warn">Jangan tunjukkan ke tim lain.</p>
    </section>
  );
}

/** Progress, one line per part. `before` adds how far each part moved this year, `why` what moved the team's own number. */
export function MissionProgress({ goals, before, why }: { goals: MissionGoal[]; before?: MissionGoal[]; why?: { name: string; note: string } | null }) {
  if (!goals.length) return null;
  return (
    <ul className="mission-progress">
      {goals.map((goal, i) => {
        const moved = before && !goal.lost ? goal.value - before[i]!.value : 0;
        const done = !goal.gap && !goal.lost;
        return (
          <li key={goal.name} className={goal.lost ? 'lost' : done ? 'done' : ''}>
            <EffectIcon kind={goal.lost ? 'buruk' : done ? 'baik' : 'misi'} />
            <span>{goal.lost ? 'Misi ' : 'Misi: '}{lowerFirst(goal.text)}{done && <span className="sr-only">, sudah tercapai</span>}{why?.name === goal.name && <small>{moved ? 'karena ' : ''}{why.note}</small>}</span>
            {moved !== 0 && <em>{moved > 0 ? 'naik' : 'turun'} {Math.abs(moved)}</em>}
            {goal.target !== null && <progress value={Math.min(goal.value, goal.target)} max={goal.target} aria-hidden="true" />}
          </li>
        );
      })}
    </ul>
  );
}

const WAY = { maju: 'maju', mundur: 'mundur', aman: 'tetap aman', gagal: 'bisa gagal permanen' } as const;

/** What a choice does to the mission, as rows of an effects list. `kalau` says when: a bribe may go either way. */
export function MissionRows({ moves, kalau = true }: { moves: MissionMove[] | undefined; kalau?: boolean }) {
  // One part closer and another further: said as one verdict, since both parts are needed.
  const tie = moves?.length === 2 && moves[0]!.kalau === moves[1]!.kalau && moves.some(m => m.way === 'maju') && moves.some(m => m.way === 'mundur');
  if (tie) return <EffectRow kind="buruk">{upperFirst(`${kalau && moves[0]!.kalau ? `kalau ${moves[0]!.kalau}, ` : ''}misimu tetap belum tercapai: ${moves.map(m => m.text).join(', ')}`)}</EffectRow>;
  return moves?.map(m => (
    <EffectRow key={`${m.kalau}${m.text}`} kind={m.way === 'mundur' || m.way === 'gagal' ? 'buruk' : 'misi'}>
      {upperFirst(`${kalau && m.kalau ? `kalau ${m.kalau}, ` : ''}misimu ${WAY[m.way]}: ${m.text}`)}
    </EffectRow>
  ));
}
