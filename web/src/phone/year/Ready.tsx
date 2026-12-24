import type { PlayerView } from '../../../../room/src/views';
import type { Send } from '../types';
import { useArmed } from './useArmed';

/** Rapat and Negosiasi end early once every team's Jubir says the team is done; others see who presses it. */
export function ReadyDock({ view, send }: { view: PlayerView; send: Send }) {
  const [armed] = useArmed();
  const ready = !!view.teams.find(t => t.role === view.me.role)?.ready;
  const count = `${view.teams.filter(t => t.ready).length} dari ${view.teams.length} tim selesai.`;
  if (!view.me.isSpokesperson) {
    return <p className="dock-note" role="status">{ready ? 'Timmu sudah selesai.' : `Jubir (${view.team!.spokesperson ?? '-'}) yang menekan selesai.`} {count}</p>;
  }
  // A sealed decision already counts as done, and cannot be taken back.
  if (view.decision?.locked) return <p className="dock-note" role="status">Timmu sudah selesai. {count}</p>;
  return (
    <>
      <p className="dock-note" role="status">{ready ? 'Timmu sudah selesai.' : 'Sudah sepakat satu tim?'} {count}</p>
      {/* One button that changes, so it keeps the focus it was pressed with. */}
      <button type="button" className={`btn${ready ? '' : ' primary'}`} disabled={!armed} onClick={() => send({ t: 'ready', on: !ready })}>{ready ? 'Batal, masih diskusi' : 'Tim kami selesai'}</button>
    </>
  );
}
