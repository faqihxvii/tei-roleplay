import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import { ROLES, type Role } from '../../../../engine/src/types';
import type { PactView, PlayerView } from '../../../../room/src/views';

// The negotiation table from one team's side, worked out from the server's list on every broadcast.

const LIVE: PactView['status'][] = ['diajukan', 'disepakati'];
const involves = (p: PactView, role: Role) => p.from === role || p.to === role;

interface Table {
  /** Offers waiting for this team's answer, oldest first. */
  incoming: PactView[];
  /** Agreed deals, then this team's own offers that are waiting or were turned down. */
  rows: PactView[];
  /** The last offer to this team, when its sender took it back and nothing has followed. */
  withdrawn: PactView | null;
  agreed: number;
  /** Open offers count too, as on the server. */
  live: number;
  full: boolean;
}

export function tableOf(pacts: PactView[], role: Role, maxPacts: number | undefined): Table {
  const own = pacts.filter(p => involves(p, role));
  const agreed = own.filter(p => p.status === 'disepakati');
  const live = own.filter(p => LIVE.includes(p.status)).length;
  const sent = own.filter(p => p.from === role);
  // The server lists agreed deals apart from the rest, which it keeps in order.
  const last = own.filter(p => p.status !== 'disepakati').at(-1);
  return {
    incoming: own.filter(p => p.to === role && p.status === 'diajukan'),
    rows: [...agreed, ...sent.filter(p => p.status === 'diajukan'), ...sent.filter(p => p.status === 'ditolak')],
    withdrawn: last?.to === role && last.status === 'ditarik' ? last : null,
    agreed: agreed.length,
    live,
    full: maxPacts !== undefined && live >= maxPacts,
  };
}

/** Whether this team already has exactly this deal open or agreed, whoever offered it. */
export const alreadyOnTable = (pacts: PactView[], mine: string, theirs: string) =>
  pacts.some(p => LIVE.includes(p.status) && ((p.fromTerm === mine && p.toTerm === theirs) || (p.fromTerm === theirs && p.toTerm === mine)));

interface Partner {
  role: Role;
  /** Why no offer can reach this team, in the words under its face. */
  blocked: string | null;
}

/** The other four teams. A team without phones can never answer, and a full one would be refused by the server. */
export function partnersOf(view: Pick<PlayerView, 'teams' | 'pacts'>, role: Role, maxPacts: number): Partner[] {
  return ROLES.filter(r => r !== role).map(r => {
    const agreed = view.pacts.filter(p => p.status === 'disepakati' && involves(p, r)).length;
    const offline = !!view.teams.find(t => t.role === r)?.offline;
    return { role: r, blocked: offline ? 'Main tanpa HP' : agreed >= maxPacts ? 'Janjinya sudah penuh' : null };
  });
}

/** Where one of this team's rows stands, in a word or two. */
export function rowStatus(pact: PactView, role: Role): string {
  const partner = ROLE_LABEL[pact.from === role ? pact.to : pact.from];
  if (pact.status === 'disepakati') return 'Disepakati';
  return pact.status === 'ditolak' ? `Ditolak ${partner}` : 'Menunggu jawaban';
}
