import { useState } from 'react';
import { ROLE_LABEL } from '../../engine/src/content/roles';
import type { Indicator } from '../../engine/src/types';
import type { ClientMessage } from '../../room/src/protocol';
import type { HostView, PublicStats, RevealView } from '../../room/src/views';
import type { YearWhy } from '../../room/src/why';
import { CrisisPhoto, Portrait } from './art';
import { countryLine, plainCause } from './hostText';
import { LinimasaStage } from './Linimasa';
import { Deals, Hero, PengesahanStage, readyText, RevealCountdown, TalkingTeams, TeamTile, TopBar, useRevealRun } from './MainScreens';
import { DUR, EASE, m } from './motion';
import { EffectIcon } from './plain/Effects';
import { PlainMeters } from './plain/PlainMeter';
import { phrase } from './plain/words';
import { RoleMark, roleProps, Timer } from './shared';
import { signed, STEP_LABEL } from './text';
import { ViewPills } from './ViewPills';

// Mode Pemula's year on the projector, for a class that has never played: one photo with the problem in
// one sentence, the country's five meters, and only then the clock and the teams. What a step asks of the
// class is on the phones and in the facilitator's console, not here.

type Send = (message: ClientMessage) => void;

export function PemulaYear({ view, now, send }: { view: HostView; now: () => number; send: Send }) {
  const step = view.step!;
  if (step === 'pengungkapan' && view.reveal) {
    return (
      <>
        <TopBar view={view} send={send} />
        <PlainReveal key={view.year} reveal={view.reveal} ending={view.ending!} />
      </>
    );
  }
  const scrolls = step === 'lobi' || step === 'koran';
  return (
    <>
      <TopBar view={view} send={send} />
      <m.div
        key={`${view.year}-${step}`}
        className={`chapter chapter-${step}`}
        tabIndex={scrolls ? 0 : undefined}
        role={scrolls ? 'region' : undefined}
        aria-label={scrolls ? STEP_LABEL[step] : undefined}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DUR.base, ease: EASE.paper }}
      >
        {step === 'krisis' && <Scene view={view} />}
        {step === 'rapat' && <div className="scene-row"><Scene view={view} /><TeamDots view={view} now={now} /></div>}
        {step === 'lobi' && <PromiseStage view={view} now={now} />}
        {step === 'pengesahan' && <PengesahanStage view={view} now={now} hint={false} />}
        {step === 'koran' && view.reveal && view.frontPage && (
          <>
            <h1 className={`country-line${view.reveal.collapses.length ? ' fell' : ''}`}>{countryLine({ ...view.reveal, stats: view.reveal.statsAfter, ending: view.ending! })}</h1>
            {/* The country's journey is drawn large after the game (Garis waktu); here it was too small to read. */}
            <LinimasaStage page={view.frontPage} growth={null} few />
          </>
        )}
      </m.div>
      {step === 'koran' && view.reveal
        ? <Country stats={view.reveal.statsAfter} from={view.reveal.statsBefore} notes={view.reveal.why?.notes} />
        : view.stats && <Country stats={view.stats} from={view.crisis?.statsBefore} />}
    </>
  );
}

/** The five meters, always in the same place at the foot of the screen; after the year, each says what moved it (`notes`). */
function Country({ stats, from, notes }: { stats: PublicStats; from?: PublicStats; notes?: YearWhy['notes'] }) {
  return <div className="country-strip plain paper"><PlainMeters wide legend={!notes} stats={stats} from={from} notes={notes} /></div>;
}

/** The crisis: its photo and what went wrong, in one sentence. */
function Scene({ view }: { view: HostView }) {
  const crisis = view.crisis;
  if (!crisis) return null;
  return (
    <article className="scene">
      <CrisisPhoto id={crisis.id} year={view.year} />
      <div className="scene-words">
        <h1>{crisis.problem ?? crisis.title}</h1>
      </div>
    </article>
  );
}

/** The clock over the five teams; a tick once a team is done, how many have chosen until then. */
function TeamDots({ view, now }: { view: HostView; now: () => number }) {
  return (
    <aside className="team-dots">
      <Timer endsAt={view.phaseEndsAt} pausedMs={view.pausedMs} now={now} round />
      <p className="sr-only" role="status">{readyText(view)}</p>
      <ul aria-label="Tim">
        {view.teams.map(team => {
          const done = team.locked || (team.ready && !team.offline);
          return (
            <li key={team.role} className={done ? 'done' : ''} {...roleProps(team.role)}>
              <Portrait role={team.role} expression={done ? 'senang' : 'tenang'} fallback={<RoleMark role={team.role} small />} />
              <span className="team-dots-name">{team.label}</span>
              <span className="team-dot" aria-hidden="true">{done ? <EffectIcon kind="baik" /> : team.offline ? '…' : `${team.proposers}/${team.members}`}</span>
              <span className="sr-only">{done ? 'Siap' : team.offline ? 'Menunggu fasilitator' : `${team.proposers} dari ${team.members} sudah memilih`}</span>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

/** Negosiasi: the promises agreed so far; until the first one, the teams and what a promise is worth. */
function PromiseStage({ view, now }: { view: HostView; now: () => number }) {
  const { pactKept, pactBroken } = view.points;
  return (
    <>
      <Hero view={view} now={now} title={view.pacts.length ? 'Janji antartim' : 'Ajak tim lain saling janji.'}>
        {view.aturanBaru === 'negosiasi' && <span className="tag">Baru</span>} Ditepati {signed(pactKept)} poin. Ingkar {signed(pactBroken)} poin.
      </Hero>
      {view.pacts.length ? <Deals pacts={view.pacts} plain /> : <TalkingTeams view={view} />}
    </>
  );
}

/** Why the meters moved that the card on stage has no line for. */
const unsaid = (why: YearWhy | null): YearWhy['notes'] => {
  const said = why?.lines.flatMap(l => l.changes.map(c => c.stat)) ?? [];
  return Object.fromEntries(Object.entries(why?.notes ?? {}).filter(([stat]) => !said.includes(stat as Indicator)));
};

type Part = 'tim' | 'janji' | 'negara';

/**
 * Hasil: every team's choice with its joke as the punchline, then the meters moving cause by cause while
 * the choices stay readable, then the promises, and last how the country is doing and why.
 */
function PlainReveal({ reveal, ending }: { reveal: RevealView; ending: NonNullable<HostView['ending']> }) {
  const { countdown, teamsShown, groupsShown, pactsShown, done, stats } = useRevealRun(reveal);
  const [picked, setPicked] = useState<Part | null>(null);
  const at: Part = done ? picked ?? 'negara' : pactsShown > 0 ? 'janji' : 'tim';
  const fell = done && reveal.collapses.length > 0;
  // Only while the causes run; going back to the choices afterwards shows them on their own.
  const cause = done ? undefined : reveal.groups[groupsShown - 1];
  const views = [
    { id: 'tim' as const, label: 'Pilihan tim' },
    ...(reveal.pacts.length ? [{ id: 'janji' as const, label: 'Janji' }] : []),
    { id: 'negara' as const, label: 'Kenapa berubah?' },
  ];
  return (
    <>
      <RevealCountdown value={countdown} />
      {fell && <div className="red-flash" aria-hidden="true" />}
      <div className={`chapter chapter-pengungkapan reveal plain${done ? ' done' : ''}${fell ? ' shake' : ''}`}>
        {done && <ViewPills label="Bagian hasil" views={views} value={at} onPick={setPicked} />}
        <div key={at} className="reveal-stage" tabIndex={0} role="region" aria-label={views.find(v => v.id === at)?.label}>
          {at === 'tim' && (
            <>
              <h1 className="reveal-cause">
                {cause ? <m.span key={cause.cause} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.fast }}>{phrase(cause.changes)}<small>{plainCause(cause)}</small></m.span>
                  : <span>Pilihan semua tim</span>}
              </h1>
              <div className="team-row">
                {reveal.teams.map((team, i) => <ChoiceTile key={team.role} team={team} open={i < teamsShown} active={cause?.role === team.role} />)}
              </div>
            </>
          )}
          {at === 'janji' && <><h1 className="reveal-cause">Siapa menepati janji?</h1><Deals pacts={done ? reveal.pacts : reveal.pacts.slice(0, pactsShown)} plain /></>}
          {at === 'negara' && <WhyCard reveal={reveal} ending={ending} />}
        </div>
      </div>
      <Country stats={stats} from={reveal.statsBefore} notes={at === 'negara' ? unsaid(reveal.why) : undefined} />
    </>
  );
}

/** A sealed card, then what the team did in plain words, and a beat later what it was sold as. */
function ChoiceTile({ team, open, active }: { team: RevealView['teams'][number]; open: boolean; active: boolean }) {
  const label = ROLE_LABEL[team.role];
  if (!open) return <TeamTile role={team.role} label={label} status="Tertutup" />;
  return (
    <div className={`reveal-card${active ? ' active' : ''}`}>
      <TeamTile role={team.role} label={label} done expression={team.joke ? 'senang' : 'panik'}>
        <div className="tile-lines">
          <p>{team.lines[0]}</p>
          {team.joke && <m.p className="tile-joke" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: DUR.fast }}>{team.joke.description}</m.p>}
        </div>
      </TeamTile>
    </div>
  );
}


/** How the country is doing, then what did most of it: at most three lines (room/src/why.ts). */
function WhyCard({ reveal, ending }: { reveal: RevealView; ending: NonNullable<HostView['ending']> }) {
  const lines = reveal.why?.lines ?? [];
  return (
    <article className={`why-card card${reveal.collapses.length ? ' kolaps' : ''}`}>
      <h1>{countryLine({ ...reveal, stats: reveal.statsAfter, ending })}</h1>
      {lines.length ? (
        <ul>
          {lines.map(line => (
            <li key={line.cause + String(line.good)}>
              <span className={`why-change ${line.good ? 'baik' : 'buruk'}`}><EffectIcon kind={line.good ? 'baik' : 'buruk'} /><span className="sr-only">{line.good ? 'Baik: ' : 'Buruk: '}</span>{phrase(line.changes)}</span>
              <span className="why-cause">{line.roles.map(role => <RoleMark key={role} role={role} small />)}{line.cause}</span>
            </li>
          ))}
        </ul>
      ) : <p>Tidak banyak berubah.</p>}
    </article>
  );
}
