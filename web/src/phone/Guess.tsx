import { ROLE_LABEL } from '../../../engine/src/content/roles';
import { ROLES, type AgendaId, type Role } from '../../../engine/src/types';
import type { FinalVote } from '../../../room/src/room';
import type { PlayerView } from '../../../room/src/views';
import { Portrait } from '../art';
import { FaceCard, OptionTile, RoleName, roleProps, Stamp } from '../shared';
import { useDraft } from './draft';
import { Screen } from './Screen';
import { Stepper, type StepperStep } from './Stepper';
import type { Send } from './types';
import { useTitleFocus } from './year/useTitleFocus';

/** Guessing the other teams' secret agendas; the Jubir sends one vote for the team. */
export function GuessScreen({ view, send }: { view: PlayerView; send: Send }) {
  const final = view.final!;
  useTitleFocus(final.mine ? 'terkirim' : 'menebak');
  if (final.mine) return <GuessSent view={view} vote={final.mine} />;
  if (view.me.isSpokesperson) return <GuessForm view={view} send={send} />;
  return (
    <Screen title="Tebak agenda tim lain" action={<p className="dock-note">Jubir ({view.team!.spokesperson}) yang mengirim tebakan timmu.</p>}>
      <p>Diskusikan dengan timmu. Setiap tebakan benar +1 poin{view.options.oknum ? '. Oknum terbongkar kalau minimal 3 tim menunjuknya' : ''}.</p>
      <div className="flex flex-col gap-3">
        {(Object.keys(final.options) as Role[]).map(target => (
          <details key={target} className="card">
            <summary><RoleName role={target} /></summary>
            <ul className="flex flex-col gap-3 pt-3">
              {final.options[target]!.map(o => <li key={o.id}><strong>{o.name}</strong><br /><span className="text-xs text-copy">{o.description}</span></li>)}
            </ul>
          </details>
        ))}
      </div>
    </Screen>
  );
}

function GuessForm({ view, send }: { view: PlayerView; send: Send }) {
  const final = view.final!;
  const [vote, setVote] = useDraft<FinalVote>(`${view.code}:${view.me.id}:tebak`, { agendas: {}, oknum: null });
  const guess = (target: Role, id: AgendaId | null) => {
    const { [target]: _, ...rest } = vote.agendas;
    setVote({ ...vote, agendas: id ? { ...rest, [target]: id } : rest });
  };

  const steps: StepperStep[] = (Object.keys(final.options) as Role[]).map(target => ({
    id: target,
    title: `Apa agenda ${ROLE_LABEL[target]}?`,
    // Every guess is optional.
    ready: true,
    skipLabel: vote.agendas[target] ? undefined : 'Lewati',
    content: (
      <>
        <div className="guess-face" {...roleProps(target)}><Portrait role={target} /></div>
        <fieldset className="tiles answers">
          <legend className="sr-only">Agenda {ROLE_LABEL[target]}</legend>
          {final.options[target]!.map(o => (
            <OptionTile key={o.id} name={`tebak-${target}`} checked={vote.agendas[target] === o.id} onChange={() => guess(target, o.id as AgendaId)} title={o.name} note={o.description} />
          ))}
        </fieldset>
        {vote.agendas[target]
          ? <button type="button" className="btn small self-center" onClick={() => guess(target, null)}>Batalkan tebakan</button>
          : <p className="dock-note">Benar +1 poin. Boleh dilewati.</p>}
      </>
    ),
  }));
  if (view.options.oknum) {
    steps.push({
      id: 'oknum',
      title: 'Siapa Oknum?',
      ready: true,
      content: (
        <>
          <p>Oknum diam-diam ingin negara kolaps. Ia terbongkar kalau minimal 3 tim menunjuknya.</p>
          <fieldset className="tiles">
            <legend className="sr-only">Tim yang kamu tunjuk sebagai Oknum</legend>
            {ROLES.filter(r => r !== view.team!.role).map(r => (
              <OptionTile key={r} name="oknum" checked={vote.oknum === r} onChange={() => setVote({ ...vote, oknum: r })} title={<RoleName role={r} />} />
            ))}
            <OptionTile name="oknum" checked={vote.oknum === null} onChange={() => setVote({ ...vote, oknum: null })} title="Tidak menunjuk" />
          </fieldset>
        </>
      ),
    });
  }
  return <Stepper steps={steps} noun="Tebakan" doneLabel="Kirim" onDone={() => send({ t: 'final', vote })} />;
}

/** What the team sent, for everyone in it; whether it was right comes in the debrief. */
function GuessSent({ view, vote }: { view: PlayerView; vote: FinalVote }) {
  const options = view.final!.options;
  return (
    <Screen title="Tebakan timmu" action={<p className="dock-note">Sekarang lihat layar depan.</p>}>
      <FaceCard role={view.team!.role} expression="senang">
        <dl className="facts">
          {(Object.keys(options) as Role[]).map(target => (
            <div key={target}><dt>{ROLE_LABEL[target]}</dt><dd>{options[target]!.find(o => o.id === vote.agendas[target])?.name ?? 'Tidak ditebak'}</dd></div>
          ))}
          {view.options.oknum && <div><dt>Oknum</dt><dd>{vote.oknum ? ROLE_LABEL[vote.oknum] : 'Tidak menunjuk'}</dd></div>}
        </dl>
      </FaceCard>
      <Stamp>Terkirim</Stamp>
    </Screen>
  );
}
