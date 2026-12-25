import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DebriefSection } from '../../../room/src/debrief';
import type { PlayerView } from '../../../room/src/views';
import { ROLE_CODE } from '../../../engine/src/content/roles';
import { RoleMark, Timer } from '../shared';
import { railIndex, stepTitle, YEAR_RAIL } from '../text';
import { GoalLine, GoalPoints } from './GoalBar';
import { focusTitle } from './Screen';
import { TeamSheet } from './TeamSheet';

/**
 * The phone's frame: where the class is, the clock, and one button to the team's own cards. What to
 * do now is the screen below, one task at a time. A new phase closes the sheet and starts at the top.
 */
export function PhoneShell({ view, now, children }: { view: PlayerView; now: () => number; children: ReactNode }) {
  const phaseKey = `${view.phase}:${view.year}:${view.step}:${view.debrief?.section ?? ''}`;
  // Open for one phase only: when the key moves on, the sheet is closed without an extra render.
  const [openIn, setOpenIn] = useState<string | null>(null);
  const seen = useRef(phaseKey);
  useEffect(() => {
    if (seen.current === phaseKey) return;
    seen.current = phaseKey;
    // After the closing sheet has handed focus back to its button.
    const id = setTimeout(() => focusTitle());
    return () => clearTimeout(id);
  }, [phaseKey]);
  // Before the briefing nobody has cards yet, and teams can still change.
  const hasCards = !!view.team && view.phase !== 'gabung';
  return (
    <>
      <PhoneHeader view={view} now={now} onCards={hasCards ? () => setOpenIn(phaseKey) : undefined} />
      <div className="phone-page">{children}</div>
      {hasCards && <TeamSheet view={view} now={now} open={openIn === phaseKey} onOpenChange={open => setOpenIn(open ? phaseKey : null)} />}
    </>
  );
}

const DEBRIEF_TITLE: Record<DebriefSection, string> = {
  hasil: 'Hasil akhir', garisWaktu: 'Garis waktu', sebab: 'Sebab dan akibat', agenda: 'Buka agenda', diskusi: 'Diskusi', duniaNyata: 'Di dunia nyata', kuis: 'Kuis akhir', penutup: 'Penutup',
};

/** Pemula calls a team's secret goal its mission, everywhere. */
const debriefTitle = ({ debrief, options }: PlayerView) =>
  (debrief?.section === 'agenda' && options.mode === 'pemula' ? 'Buka misi' : DEBRIEF_TITLE[debrief?.section ?? 'hasil']);

function PhoneHeader({ view, now, onCards }: { view: PlayerView; now: () => number; onCards?: () => void }) {
  const title = view.phase === 'tahun' && view.step ? stepTitle({ step: view.step, year: view.year, practice: view.practice })
    : view.phase === 'briefing' ? 'Kartu peran' : view.phase === 'tebak' ? 'Tebak agenda' : view.phase === 'selesai' ? debriefTitle(view) : `Ruangan ${view.code}`;
  // Before the briefing teams can still change, and after the game there is nothing left to seal.
  const isJubir = view.team && view.me.isSpokesperson && view.phase !== 'gabung' && view.phase !== 'selesai';
  // The projector shows the same rail; Pemula's phone needs the room.
  const rail = view.phase === 'tahun' && view.step && <StepRail at={YEAR_RAIL[railIndex(view.step)]!} steps={YEAR_RAIL.filter(name => name !== 'Negosiasi' || view.negosiasi)} />;
  const cards = onCards && view.team && (
    <button type="button" className="team-button" aria-label={`Kartu tim, ${ROLE_CODE[view.team.role]}`} aria-haspopup="dialog" onClick={onCards}>
      <RoleMark role={view.team.role} />
    </button>
  );
  // Pemula says what the game is about on every screen; after it, the results speak for themselves.
  if (view.options.mode === 'pemula' && view.phase !== 'selesai') {
    return (
      <header className="phone-head goal-head">
        <GoalLine />
        <div className="goal-where">
          <p>{title}</p>
          {isJubir && <span className="tag">Jubir</span>}
        </div>
        <Timer endsAt={view.phaseEndsAt} pausedMs={view.pausedMs} now={now} />
        {cards}
        {view.phase === 'tahun' && view.team && <GoalPoints view={view} now={now} />}
      </header>
    );
  }
  return (
    <header className="phone-head">
      {rail}
      <div className="phone-head-row">
        <div className="phone-where">
          <p>{title}</p>
          {isJubir && <p><span className="tag">Kamu Jubir</span></p>}
        </div>
        <Timer endsAt={view.phaseEndsAt} pausedMs={view.pausedMs} now={now} />
        {cards}
      </div>
    </header>
  );
}

/** The year's steps as segments, filled up to the current one. A year without Negosiasi has one less. */
function StepRail({ at, steps }: { at: string; steps: readonly string[] }) {
  const index = steps.indexOf(at);
  return (
    <ol className="step-rail" aria-label={`Langkah ${index + 1} dari ${steps.length}: ${at}`}>
      {steps.map((name, i) => <li key={name} className={i <= index ? 'on' : ''} aria-hidden="true" />)}
    </ol>
  );
}
