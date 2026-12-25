import type { PactView, PlayerView } from '../../../../room/src/views';
import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import type { Role } from '../../../../engine/src/types';
import { Effects } from '../../plain/Effects';
import { RoleMark } from '../../shared';
import { MissionRows } from '../Mission';
import { NewRule } from './Problem';

/** Both halves of a Pemula deal are choices, so both show what they do: theirs first, then ours. */
export function PlainDeal({ view, partner, theirs, mine }: { view: PlayerView; partner: Role; theirs: string; mine: string }) {
  const role = view.team!.role;
  const half = (of: Role, who: string, term: string, own: boolean) => {
    const choice = view.lobby?.choices[term];
    if (!choice) return null;
    return (
      <section className="card deal-half">
        <p className="deal-who"><RoleMark role={of} small /> {who}</p>
        <h2 className="deal-choice">{choice.name}</h2>
        <Effects now={choice.effects} later={choice.delayed} gamble={choice.gamble} role={role} lastYear={view.year === view.maxYears}>
          {own && <MissionRows moves={view.decision?.missions[choice.cardId]} />}
        </Effects>
      </section>
    );
  };
  return <>{half(partner, 'Mereka pilih', theirs, false)}{half(role, 'Kamu pilih', mine, true)}</>;
}

/** Said in the first year with Negosiasi only. */
export function PromiseRule({ view }: { view: PlayerView }) {
  if (view.aturanBaru !== 'negosiasi') return null;
  return <NewRule>tiap janji ditepati {`+${view.points.pactKept}`}, diingkari {`−${Math.abs(view.points.pactBroken)}`} poin.</NewRule>;
}

/** The name of the choice a term stands for, for one-line summaries. */
export const choiceOf = (view: PlayerView, term: string, text: string) => view.lobby?.choices[term]?.name ?? text;

export const termsOf = (pact: PactView, role: Role) => (pact.from === role ? { mine: pact.fromTerm, theirs: pact.toTerm } : { mine: pact.toTerm, theirs: pact.fromTerm });

export const offerTitle = (partner: Role) => `Tawaran ${ROLE_LABEL[partner]}`;
