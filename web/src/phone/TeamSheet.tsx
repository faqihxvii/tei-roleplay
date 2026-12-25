import type { PlayerView } from '../../../room/src/views';
import { shownNow, useReveal } from '../reveal';
import { Board, BoardLegend, Ticket } from '../shared';
import { ROLE_LABEL } from '../../../engine/src/content/roles';
import { PlainMeters } from '../plain/PlainMeter';
import { PRIVATE_NAME, upperFirst } from '../plain/words';
import { MissionCard, MissionProgress } from './Mission';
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
  const progress = useReveal(view, now);
  const { stats, resource } = shownNow(view, progress);
  const pemula = view.options.mode === 'pemula';
  const mission = team.agenda?.mission;
  const agreed = view.pacts.filter(p => p.status === 'disepakati');
  const incoming = view.pacts.filter(p => p.to === team.role && p.status === 'diajukan').length;
  return (
    <>
      {incoming > 0 && <p className="callout" role="status">Ada {incoming} tawaran menunggu jawaban timmu. Tutup kartu ini untuk melihatnya.</p>}
      {pemula && team.agenda && (
        <>
          <MissionCard agenda={team.agenda} points={view.points.agenda} />
          {mission && <section className="card"><h2 className="kicker">Sejauh ini</h2><MissionProgress goals={view.step === 'pengungkapan' && !progress.board && mission.before ? mission.before.goals : mission.goals} /></section>}
        </>
      )}
      {resource && <Resource resource={pemula ? { ...resource, label: upperFirst(PRIVATE_NAME[resource.stat as keyof typeof PRIVATE_NAME].other) } : resource} />}
      {!pemula && team.agenda && <AgendaCard agenda={team.agenda} />}
      {!pemula && <RoleBriefCard role={team.role} />}
      <div className="card"><Members view={view} /></div>
      {view.crisis && (
        <section className="card">
          <p className="kicker">Krisis {view.practice ? 'latihan' : `tahun ${view.year}`}</p>
          <h2 className="card-title">{view.crisis.title}</h2>
          {pemula ? <p>{view.crisis.narrative}</p> : <p><strong>Aturan tahun ini.</strong> {view.crisis.ruleText}</p>}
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
        {!stats ? <p>Negara belum berjalan.</p> : pemula ? <div className="card"><PlainMeters stats={stats} legend /></div> : <><Board stats={stats} /><BoardLegend className="card" /></>}
      </section>
    </>
  );
}
