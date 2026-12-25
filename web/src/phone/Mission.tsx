import type { MissionGoal, MissionMove } from '../../../engine/src/content/missions';
import type { PlayerView } from '../../../room/src/views';
import { EffectIcon, EffectRow } from '../plain/Effects';
import { upperFirst } from '../plain/words';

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

/** Progress, one line per part. `before` adds how far each part moved this year. */
export function MissionProgress({ goals, before }: { goals: MissionGoal[]; before?: MissionGoal[] }) {
  if (!goals.length) return null;
  return (
    <ul className="mission-progress">
      {goals.map((goal, i) => {
        const moved = before ? goal.value - before[i]!.value : 0;
        const done = !goal.gap && !goal.lost;
        return (
          <li key={goal.name} className={goal.lost ? 'lost' : done ? 'done' : ''}>
            <EffectIcon kind={goal.lost ? 'buruk' : done ? 'baik' : 'misi'} />
            <span><span className="sr-only">Misimu{done ? ', sudah tercapai' : ''}: </span>{goal.text}</span>
            {moved !== 0 && <em>{moved > 0 ? 'naik' : 'turun'} {Math.abs(moved)}</em>}
            {goal.target !== null && <progress value={Math.min(goal.value, goal.target)} max={goal.target} aria-hidden="true" />}
          </li>
        );
      })}
    </ul>
  );
}

const WAY = { maju: 'maju', mundur: 'mundur', aman: 'tetap aman' } as const;

/** What a choice does to the mission, as rows of an effects list. */
export function MissionRows({ moves }: { moves: MissionMove[] | undefined }) {
  return moves?.map(m => <EffectRow key={m.text} kind={m.way === 'mundur' ? 'buruk' : 'misi'}>{upperFirst(`misimu ${WAY[m.way]}: ${m.text}`)}</EffectRow>);
}
