import type { PlayerView } from '../../../room/src/views';
import { shownNow, useReveal } from '../reveal';
import { Board, BoardLegend, Ticket } from '../shared';
import { ROLE_LABEL } from '../../../engine/src/content/roles';
import { Sheet } from './Sheet';
import { AgendaCard, Members, Resource, RoleBriefCard } from './TeamCards';

/**
 * "Kartu tim": everything to look up, one tap from every screen. The team's secrets come first, then
 * the country as the projector shows it, for a player who cannot see it well.
 */
export function TeamSheet({ view, now, open, onOpenChange }: { view: PlayerView; now: () => number; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={`Tim ${view.team!.label}`} description="Kartu dan rahasia timmu, lalu keadaan negara.">
      <TeamSheetBody view={view} now={now} />
    </Sheet>
  );
}

/** Mounted only while the sheet is open, so its reveal clock does not tick behind a closed one. */
function TeamSheetBody({ view, now }: { view: PlayerView; now: () => number }) {
  const team = view.team!;
  const { stats, resource } = shownNow(view, useReveal(view, now));
  const agreed = view.pacts.filter(p => p.status === 'disepakati');
  const incoming = view.pacts.filter(p => p.to === team.role && p.status === 'diajukan').length;
  return (
    <>
      {incoming > 0 && <p className="callout" role="status">Ada {incoming} tawaran menunggu jawaban timmu. Tutup kartu ini untuk melihatnya.</p>}
      {resource && <Resource resource={resource} />}
      {team.agenda && <AgendaCard agenda={team.agenda} />}
      <RoleBriefCard role={team.role} pemula={view.options.mode === 'pemula'} />
      <div className="card"><Members view={view} /></div>
      {view.crisis && (
        <section className="card">
          <p className="kicker">Krisis {view.practice ? 'latihan' : `tahun ${view.year}`}</p>
          <h2 className="card-title">{view.crisis.title}</h2>
          <p><strong>Aturan tahun ini.</strong> {view.crisis.ruleText}</p>
        </section>
      )}
      {agreed.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="card-title">Kesepakatan yang disetujui</h2>
          {agreed.map(p => (
            <Ticket key={p.id} compact halves={[{ role: p.from, label: ROLE_LABEL[p.from], text: p.fromText }, { role: p.to, label: ROLE_LABEL[p.to], text: p.toText }]} />
          ))}
        </section>
      )}
      <section className="flex flex-col gap-4">
        <h2 className="card-title">Keadaan negara</h2>
        {stats ? <><Board stats={stats} /><BoardLegend className="card" /></> : <p>Negara belum berjalan.</p>}
      </section>
    </>
  );
}
