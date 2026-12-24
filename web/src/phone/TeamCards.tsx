import { ROLE_BRIEF } from '../../../engine/src/content/briefs';
import { ROLE_LABEL } from '../../../engine/src/content/roles';
import type { Role } from '../../../engine/src/types';
import type { PlayerView } from '../../../room/src/views';
import { Glossed } from '../Glossary';
import { FaceCard } from '../shared';
import { changeWord } from '../text';

// The team's own cards: private number, secret agenda, role card, members. The "Kartu tim" sheet
// holds them all year; the briefing introduces them.

/** The team's private number and, once the year is settled, how it moved. */
export function Resource({ resource }: { resource: NonNullable<NonNullable<PlayerView['team']>['resource']> }) {
  return (
    <p className="resource">
      <span>{resource.label} timmu</span>
      <strong>{resource.value}</strong>
      <small>{resource.change ? `Tahun ini ${changeWord(resource.change)}. ` : ''}Hanya terlihat di HP timmu.</small>
    </p>
  );
}

/** The team's secret; `face` makes it a whole screen's card with the team's caricature. */
export function AgendaCard({ agenda, face }: { agenda: NonNullable<NonNullable<PlayerView['team']>['agenda']>; face?: Role }) {
  const words = (
    <>
      <p className="kicker">Agenda rahasia</p>
      <h2 className="agenda-name">{agenda.name}</h2>
      <p className="text-md">{agenda.description}</p>
      <p className="agenda-warn">Jangan tunjukkan layar ini ke tim lain.</p>
    </>
  );
  return face ? <FaceCard role={face} expression="senang" className="secret">{words}</FaceCard> : <div className="panel-dark agenda">{words}</div>;
}

/** The role's lever and power (Lanjutan only), shared with the paper kit. */
export function RolePowers({ role }: { role: Role }) {
  const { lever, power, resource } = ROLE_BRIEF[role];
  return (
    <>
      <h2 className="card-title">{lever.name}</h2>
      <dl className="lever-list">
        {lever.options.map(([name, fx]) => (
          <div key={name}><dt>{name}</dt><dd>{fx}</dd></div>
        ))}
      </dl>
      <h2 className="card-title">Kekuatan: {power.name}</h2>
      <p><Glossed text={power.text} /></p>
      {resource?.income && <p className="text-xs text-muted">{resource.income}</p>}
    </>
  );
}

/** What this role controls, its power and its friends (GDD, "Peran"), folded in the team sheet. */
export function RoleBriefCard({ role, pemula }: { role: Role; pemula: boolean }) {
  const brief = ROLE_BRIEF[role];
  return (
    <details className="card">
      <summary>Kartu peran: {ROLE_LABEL[role]}</summary>
      <div className="flex flex-col gap-3 pt-2">
        <p className="text-md"><Glossed text={brief.focus} /></p>
        {!pemula && <RolePowers role={role} />}
        <p className="text-xs"><strong>Kawan dan lawan.</strong> {brief.allies}</p>
      </div>
    </details>
  );
}

export function Members({ view }: { view: PlayerView }) {
  const team = view.team!;
  return (
    <div className="flex flex-col gap-2">
      <p className="kicker" id="members">Anggota tim</p>
      <ul className="members" aria-labelledby="members">
        {team.members.map(name => (
          <li key={name} aria-current={name === view.me.nickname ? 'true' : undefined}>{name}{name === team.spokesperson ? ' (Jubir)' : ''}</li>
        ))}
      </ul>
    </div>
  );
}
