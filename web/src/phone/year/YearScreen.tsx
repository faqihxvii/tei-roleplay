import type { PlayerView } from '../../../../room/src/views';
import type { Send } from '../types';
import { coachFor } from './coach';
import { DecideScreen } from './Decide';
import { KrisisScreen } from './Krisis';
import { LinimasaScreen } from './LinimasaFeed';
import { OutcomeScreen } from './Outcome';
import { RevealScreen } from './Reveal';

interface StepProps { view: PlayerView; send: Send; now: () => number }

/** A year in progress: one screen per step, with a line of coaching above it in the practice year. */
export function YearScreen(props: StepProps) {
  return <div className="phone-year contents"><Coach view={props.view} /><StepScreen {...props} /></div>;
}

function StepScreen({ view, send, now }: StepProps) {
  if (view.step === 'krisis' && view.crisis) return <KrisisScreen view={view} send={send} />;
  // One instance for Rapat, Negosiasi and Pengesahan keeps the draft; a new year or team starts clean.
  if (view.decision) return <DecideScreen key={`${view.year}-${view.decision.role}`} view={view} send={send} />;
  if (view.step === 'koran') return <LinimasaScreen view={view} send={send} now={now} />;
  if (view.options.mode === 'pemula') return <OutcomeScreen view={view} send={send} now={now} />;
  return <RevealScreen view={view} send={send} now={now} />;
}

function Coach({ view }: { view: PlayerView }) {
  if (!view.practice) return null;
  const coach = coachFor(view.step!, view.options.mode === 'pemula');
  // Nothing left to hold once it is sealed.
  const words = view.options.mode === 'pemula' && view.decision?.locked ? '' : view.me.isSpokesperson && coach.spokesperson ? coach.spokesperson : coach.phone;
  return (
    <aside className="callout plain coach" role="note">
      <strong>Latihan, tidak dihitung.</strong> {words}
    </aside>
  );
}
