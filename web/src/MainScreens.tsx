import { useEffect, useState, type ReactNode } from 'react';
import { ROLE_LABEL } from '../../engine/src/content/roles';
import type { Indicator, Role } from '../../engine/src/types';
import type { ClientMessage } from '../../room/src/protocol';
import type { HostView, PactView, PublicStats, RevealView } from '../../room/src/views';
import { CrisisArt, endExpression, Portrait, type Expression } from './art';
import { Glossed } from './Glossary';
import { cueBus } from './audio/bus';
import { revealCue } from './audio/derive';
import { Confetti } from './Celebrate';
import { LinimasaStage } from './Linimasa';
import { AnimatedNumber, DUR, EASE, m } from './motion';
import { PRACTICE_COACH, promisedChoice, STEP_HINT } from './hostText';
import { PemulaResults } from './PemulaResults';
import { REVEAL_LEAD_SECONDS, REVEAL_STEP_MS } from './reveal';
import { Board, EffectChip, Meters, RoleMark, RoleName, Stamp, TeiLogo, Ticket, Timer, roleProps, useSequence } from './shared';
import { cardLine, changesBetween, COLLAPSE_LABEL, ENDING_LABEL, INDICATOR_LABEL, INDICATOR_ORDER, railIndex, STEP_LABEL, stepTitle, YEAR_RAIL } from './text';
import { ViewPills } from './ViewPills';

// The projected main screen during the year loop and the end of the game. Text sized to be read
// from the back row; one focus per phase (GDD, "UX/UI").

type Send = (message: ClientMessage) => void;

/**
 * The main screen's first line: the goal, where the class is, the year's steps as a rail (the same one the
 * phones show), and for steps without a clock the facilitator's button to move on. The clock itself
 * is big and round in the chapter. Pemula leads with the goal; Lanjutan with the step.
 */
export function TopBar({ view, send, title }: { view: HostView; send?: Send; title?: string }) {
  const inYear = view.phase === 'tahun' && !!view.step;
  const pemula = view.options.mode === 'pemula';
  const clock = view.phaseEndsAt !== null || view.pausedMs !== null;
  const canMoveOn = !!send && !clock && (view.phase === 'briefing' || view.phase === 'tahun' || view.phase === 'tebak');
  const where = (
    <p className="topbar-title">
      {title ?? (!inYear ? (view.phase === 'tebak' ? 'Tebak agenda' : pemula ? 'Persiapan' : 'Briefing peran')
        : view.practice ? <>{YEAR_RAIL[railIndex(view.step!)]} <span className="tag practice-tag">Latihan</span></>
          : stepTitle({ step: view.step!, year: view.year, practice: false }))}
    </p>
  );
  const rail = inYear && <YearRail step={view.step!} negosiasi={view.negosiasi} />;
  const goal = <p className="topbar-goal"><span>Jaga negara sampai tahun {view.maxYears}.</span> <span>Poin terbanyak menang.</span></p>;
  return (
    <header className={`topbar${pemula ? ' plain' : ''}`}>
      {pemula ? goal : <>{!inYear && <TeiLogo />}{where}{rail}{inYear && goal}</>}
      <div className="topbar-end">
        {pemula && <div className="topbar-where">{where}{rail}</div>}
        <span className="room-tag">Ruangan <strong>{view.code}</strong></span>
        {canMoveOn && <button type="button" className="btn" onClick={() => send({ t: 'next' })}>Lanjut →</button>}
      </div>
    </header>
  );
}

/** One segment per step of this year; a year without Negosiasi has none for it. */
function YearRail({ step, negosiasi }: { step: NonNullable<HostView['step']>; negosiasi: boolean }) {
  const steps = YEAR_RAIL.filter(name => negosiasi || name !== 'Negosiasi');
  const at = steps.indexOf(YEAR_RAIL[railIndex(step)]!);
  return (
    <ol className="year-rail" aria-label={`Langkah ${at + 1} dari ${steps.length}: ${steps[at]}`}>
      {steps.map((name, i) => <li key={name} className={i <= at ? 'on' : ''} aria-hidden="true" />)}
    </ol>
  );
}

/** What the class does in this chapter, as one line under its headline. */
const hintFor = (view: HostView): string => (view.practice ? PRACTICE_COACH : STEP_HINT)[view.step!];

/** A chapter's headline and one line of help, with the round clock beside them while it runs. */
export function Hero({ view, now, title, long = false, children }: { view: HostView; now?: () => number; title: string; long?: boolean; children?: ReactNode }) {
  return (
    <div className="chapter-hero">
      <div className="chapter-words">
        <h1 className={`chapter-question${long ? ' long' : ''}`}>{title}</h1>
        {children && <p className="chapter-hint">{children}</p>}
      </div>
      {now && <Timer endsAt={view.phaseEndsAt} pausedMs={view.pausedMs} now={now} round />}
    </div>
  );
}

export function YearScreen({ view, now, send }: { view: HostView; now: () => number; send: Send }) {
  const step = view.step!;
  if (step === 'pengungkapan' && view.reveal) {
    return (
      <>
        <TopBar view={view} send={send} />
        <RevealStage key={`${view.practice ? 0 : view.year}`} reveal={view.reveal} />
      </>
    );
  }
  // One focus per chapter. The country's numbers sit in a quiet strip at the foot of the screen;
  // they take the stage only when decisions move them (Hasil).
  const scrolls = step === 'rapat' || step === 'lobi' || step === 'koran';
  return (
    <>
      <TopBar view={view} send={send} />
      <m.div
        key={`${view.practice ? 0 : view.year}-${step}`}
        className={`chapter chapter-${step}`}
        // Long options, many deals and the Linimasa can outgrow a small projector; a keyboard can then scroll them.
        tabIndex={scrolls ? 0 : undefined}
        role={scrolls ? 'region' : undefined}
        aria-label={scrolls ? STEP_LABEL[step] : undefined}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DUR.base, ease: EASE.paper }}
      >
        {step === 'krisis' && <CrisisStage view={view} />}
        {step === 'rapat' && <RapatStage view={view} now={now} />}
        {step === 'lobi' && <LobiStage view={view} now={now} />}
        {step === 'pengesahan' && <PengesahanStage view={view} now={now} />}
        {step === 'koran' && view.frontPage && <LinimasaStage page={view.frontPage} growth={view.growth} />}
      </m.div>
      {/* What the decisions did, counted as in Hasil and on the phones: from the country the crisis left behind. */}
      {step === 'koran' && view.reveal ? (
        <div className="country-meters"><Meters wide stats={view.reveal.statsAfter} changes={changesBetween(view.reveal.statsBefore, view.reveal.statsAfter)} /></div>
      ) : view.stats && <div className="country-strip"><Board stats={view.stats} strip /></div>}
    </>
  );
}

/** The crisis: a huge headline and its story, a framed picture, and the rule it brings this year. */
function CrisisStage({ view }: { view: HostView }) {
  const crisis = view.crisis;
  if (!crisis) return null;
  return (
    <article className="crisis-card">
      <div className="crisis-words">
        {view.pemilu && view.stats && (
          <p className="election">Tahun pemilu. Survei Kepercayaan: <strong>{view.stats.kepercayaan}</strong> dari 10.</p>
        )}
        <h1 className={`crisis-title${crisis.title.length > (view.pemilu ? 20 : 36) ? ' long' : ''}`}>{crisis.title}</h1>
        <p className="crisis-narrative"><Glossed text={crisis.narrative} /></p>
        <div className="crisis-chips">
          {crisis.opening.map(o => <EffectChip key={o.stat} stat={o.stat as Indicator} amount={o.amount} />)}
        </div>
      </div>
      <div className="crisis-side">
        <div className="crisis-frame">
          <CrisisArt id={crisis.id} />
          <Portrait role="pemerintah" expression="panik" />
        </div>
        <div className="crisis-rule paper">
          <p className="kicker">{view.practice ? 'Tahun latihan' : 'Aturan tahun ini'}</p>
          <p>{view.practice ? hintFor(view) : crisis.ruleText}</p>
          {view.year >= 3 && <p className="crisis-rule-note">Mulai tahun 3, krisis menghantam dua kali lebih keras.</p>}
        </div>
      </div>
    </article>
  );
}

/** One team as a card with its face: what it is doing now stands in the foot, black once it is done. */
export function TeamTile({ role, label, expression, done = false, status, note, stamp, children }: {
  role: Role;
  label: string;
  expression?: Expression;
  done?: boolean;
  /** Left out, the card has no foot. */
  status?: string;
  note?: string;
  stamp?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`team-tile role-card${done ? ' done' : ''}`} {...roleProps(role)}>
      <div className="team-tile-face"><Portrait role={role} expression={expression} fallback={<RoleMark role={role} />} /></div>
      <h2 className="team-tile-name">{label}</h2>
      {children}
      {status && <p className="status">{status}{note && <span>{note}</span>}</p>}
      {stamp && <Stamp small>{stamp}</Stamp>}
    </div>
  );
}

/** The five teams while they talk: Siap, or how many have chosen so far. */
export function TalkingTeams({ view, votes = false }: { view: HostView; votes?: boolean }) {
  return (
    <section className="team-row" aria-label="Tim">
      {view.teams.map(team => {
        const done = team.locked || team.ready;
        return (
          <TeamTile
            key={team.role} role={team.role} label={team.label} done={done} expression={done ? 'senang' : 'tenang'}
            status={team.offline ? 'Lewat fasilitator' : done ? 'Siap' : 'Masih diskusi'}
            note={votes && !done && !team.offline ? `${team.proposers} dari ${team.members} sudah memilih` : undefined}
          />
        );
      })}
    </section>
  );
}

export const readyText = (view: HostView) => {
  const done = view.teams.filter(t => t.ready).length;
  return done === view.teams.length ? 'Semua tim siap.' : `${done} dari ${view.teams.length} tim siap.`;
};

function RapatStage({ view, now }: { view: HostView; now: () => number }) {
  const question = view.crisis?.question ?? STEP_LABEL.rapat;
  return (
    <>
      <Hero view={view} now={now} title={question} long={question.length > 76}>{hintFor(view)}</Hero>
      <p className="sr-only" role="status">{readyText(view)}</p>
      <TalkingTeams view={view} votes />
    </>
  );
}

/** Agreed deals as tickets on the table; until the first one, the teams themselves. */
function LobiStage({ view, now }: { view: HostView; now: () => number }) {
  return (
    <>
      <Hero view={view} now={now} title={view.pacts.length ? 'Meja kesepakatan' : 'Siapa butuh bantuanmu?'}>
        {view.practice || !view.pacts.length ? hintFor(view) : readyText(view)}
      </Hero>
      {view.pacts.length ? <Deals pacts={view.pacts} /> : <TalkingTeams view={view} />}
    </>
  );
}

export function PengesahanStage({ view, now, hint = true }: { view: HostView; now: () => number; hint?: boolean }) {
  const signed = view.teams.filter(t => t.locked).length;
  return (
    <>
      <Hero view={view} now={now} title={signed === view.teams.length ? 'Semua tim sudah sah!' : `${signed} dari ${view.teams.length} tim sudah sah`}>{hint && hintFor(view)}</Hero>
      <section className="team-row" aria-label="Tim">
        {view.teams.map(team => (
          <TeamTile
            key={team.role} role={team.role} label={team.label} done={team.locked} stamp={team.locked ? 'SAH' : undefined}
            expression={team.locked ? 'senang' : team.offline ? 'tenang' : 'panik'}
            status={team.locked ? 'Sudah sah' : team.offline ? 'Lewat fasilitator' : 'Menunggu Jubir'}
          />
        ))}
      </section>
    </>
  );
}

/** "Pemerintah menurunkan pajak" under the label Pemerintah reads "Menurunkan pajak". */
function withoutName(role: Role, text: string): string {
  const name = `${ROLE_LABEL[role]} `;
  return text.startsWith(name) ? text.charAt(name.length).toUpperCase() + text.slice(name.length + 1) : text;
}

/** Deals between teams, large with faces while there are one or two, then a compact grid. */
export function Deals({ pacts, plain = false }: { pacts: PactView[]; plain?: boolean }) {
  const few = pacts.length <= 2;
  const size = few ? `few n${pacts.length}` : pacts.length > 4 ? 'many' : '';
  const half = (role: Role, text: string, kept: boolean | undefined) => ({
    role, label: plain ? `Janji ${ROLE_LABEL[role]}` : ROLE_LABEL[role], text: plain ? promisedChoice(text) : withoutName(role, text),
    expression: (kept === false ? 'marah' : 'senang') as Expression,
    note: kept === undefined ? undefined : kept ? 'Ditepati +1' : plain ? 'Ingkar −1' : 'Dilanggar −1',
  });
  return (
    <ul className={`deals ${size}`}>
      {pacts.map(p => (
        <m.li key={p.id} className="pact-card" initial={{ opacity: 0, scale: 0.9, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: DUR.base, ease: EASE.slam }}>
          <Ticket wide compact={!few} torn={!!p.result && !(p.result.keptFrom && p.result.keptTo)}
            halves={[half(p.from, p.fromText, p.result?.keptFrom), half(p.to, p.toText, p.result?.keptTo)]} />
        </m.li>
      ))}
    </ul>
  );
}

/** Counts down whole seconds from `from` to 0, restarting when `key` changes. */
function useCountdown(from: number, key: unknown): number {
  const [left, setLeft] = useState(from);
  useEffect(() => {
    setLeft(from);
    const id = setInterval(() => setLeft(n => (n <= 1 ? (clearInterval(id), 0) : n - 1)), 1000);
    return () => clearInterval(id);
  }, [from, key]);
  return left;
}

type RevealPart = 'tim' | 'sebab' | 'janji' | 'kolaps';

/**
 * Where the reveal is: 3-2-1, then teams one by one (biggest impact last), then every change with its
 * cause, then the pacts. Phones keep the same count (reveal.ts), so both modes must step alike.
 */
export function useRevealRun(reveal: RevealView) {
  const total = reveal.teams.length + reveal.groups.length + reveal.pacts.length + 1;
  const countdown = useCountdown(REVEAL_LEAD_SECONDS, reveal.year);
  const sequence = useSequence(total, REVEAL_STEP_MS, `${reveal.year}-${countdown === 0}`);
  const shown = countdown > 0 ? 0 : sequence;
  const teamsShown = Math.min(shown, reveal.teams.length);
  const groupsShown = Math.max(0, Math.min(shown - reveal.teams.length, reveal.groups.length));
  const pactsShown = Math.max(0, Math.min(shown - reveal.teams.length - reveal.groups.length, reveal.pacts.length));
  const done = shown >= total;
  // Keyed on the count only: a fresh broadcast of the same reveal must not replay its last sound.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { cueBus.emit(revealCue(reveal, shown)); }, [reveal.year, shown]);

  // The meters move one cause at a time; once everything is shown they settle on the engine's numbers.
  const running = { ...reveal.statsBefore };
  for (const group of reveal.groups.slice(0, groupsShown)) {
    for (const c of group.changes) {
      const stat = c.stat as Indicator;
      running[stat] = Math.max(0, Math.min(10, running[stat] + c.amount));
    }
  }
  const allCauses = groupsShown >= reveal.groups.length;
  const stats = allCauses && shown >= reveal.teams.length ? reveal.statsAfter : running;
  return { countdown, teamsShown, groupsShown, pactsShown, done, stats };
}

/** The dark 3-2-1 over the whole screen. */
export function RevealCountdown({ value }: { value: number }) {
  if (value <= 0) return null;
  return (
    <div className="countdown" role="status" aria-live="assertive">
      <m.span key={value} initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.45, ease: EASE.slam }}>{value}</m.span>
      <p>Keputusan semua tim dibuka…</p>
    </div>
  );
}

function RevealStage({ reveal }: { reveal: RevealView }) {
  const { countdown, teamsShown, groupsShown, pactsShown, done, stats } = useRevealRun(reveal);
  const [picked, setPicked] = useState<RevealPart | null>(null);
  const lastChanges = Object.fromEntries((reveal.groups[groupsShown - 1]?.changes ?? []).map(c => [c.stat, c.amount])) as Partial<Record<Indicator, number>>;
  // While one cause is on stage the meters say what it moved; at the end, what the whole year's decisions did.
  const changes = done ? changesBetween(reveal.statsBefore, reveal.statsAfter) : groupsShown > 0 ? lastChanges : undefined;

  const collapsed = done && reveal.collapses.length > 0;
  // One thing on stage at a time, following the sequence; afterwards the pills go back to any of them.
  const auto: RevealPart = collapsed ? 'kolaps' : pactsShown > 0 ? 'janji' : groupsShown > 0 ? 'sebab' : 'tim';
  const at = (done && picked) || auto;
  const views = [
    { id: 'tim' as const, label: 'Keputusan tim' },
    ...(reveal.groups.length ? [{ id: 'sebab' as const, label: 'Penyebab', open: groupsShown > 0 }] : []),
    ...(reveal.pacts.length ? [{ id: 'janji' as const, label: 'Kesepakatan', open: pactsShown > 0 }] : []),
    ...(collapsed ? [{ id: 'kolaps' as const, label: 'Kolaps' }] : []),
  ];
  return (
    <>
      <RevealCountdown value={countdown} />
      {collapsed && <div className="red-flash" aria-hidden="true" />}
      <div className={`chapter chapter-pengungkapan reveal${collapsed ? ' shake' : ''}`}>
        <h1 className="sr-only">Hasil tahun ini</h1>
        <ViewPills label="Bagian hasil" views={views} value={at} onPick={id => { if (done) setPicked(id); }} />
        <div key={at} className="reveal-stage" tabIndex={0} role="region" aria-label={views.find(v => v.id === at)?.label}>
          {at === 'tim' && (
            <div className="team-row">
              {reveal.teams.map((team, i) => <RevealTile key={team.role} team={team} open={i < teamsShown} />)}
            </div>
          )}
          {at === 'sebab' && (
            <ol className={`causes${reveal.groups.length <= 6 ? ' few' : ''}`}>
              {reveal.groups.slice(0, groupsShown).map(group => (
                <li key={group.cause}>
                  <span>{group.label}</span>
                  <span className="chips-row">{group.changes.map(c => <EffectChip key={c.stat} stat={c.stat as Indicator} amount={c.amount} />)}</span>
                </li>
              ))}
            </ol>
          )}
          {at === 'janji' && <Deals pacts={reveal.pacts.slice(0, pactsShown)} />}
          {at === 'kolaps' && (
            <div className="collapse-banner" role="alert">
              <p>{reveal.collapses.length > 1 ? 'Krisis berlapis' : 'Negara kolaps'}</p>
              {reveal.collapses.map(c => <p key={c} className="collapse-line">{COLLAPSE_LABEL[c]}</p>)}
            </div>
          )}
        </div>
      </div>
      <div className="country-meters"><Meters wide stats={stats} changes={changes} /></div>
    </>
  );
}

/** A team's sealed card, then what it decided. The first line is its Kebijakan; the rest is smaller. */
function RevealTile({ team, open }: { team: RevealView['teams'][number]; open: boolean }) {
  const label = ROLE_LABEL[team.role];
  if (!open) return <TeamTile role={team.role} label={label} status="Tertutup" />;
  const [card, ...rest] = team.lines;
  return (
    <div className="reveal-card">
      <TeamTile role={team.role} label={label} done expression={team.cancelled || rest.includes('Mogok') ? 'marah' : 'senang'}
        status={team.source === 'suara' ? 'Suara terbanyak' : 'Dibuka'}>
        <div className="tile-lines">
          <p>{cardLine(card!)}</p>
          {(team.cancelled || rest.length > 0) && (
            <ul>
              {team.cancelled && <li className="text-danger font-bold">Kartu dibatalkan</li>}
              {rest.map(line => <li key={line} className={line === 'Mogok' ? 'text-danger font-bold' : ''}>{line}</li>)}
            </ul>
          )}
        </div>
      </TeamTile>
    </div>
  );
}

export function GuessScreen({ view, send }: { view: HostView; send: Send }) {
  const done = view.teams.filter(t => t.finalDone).length;
  return (
    <>
      <TopBar view={view} send={send} />
      <div className="chapter chapter-tebak">
        <Hero view={view} title="Siapa mengejar apa?">
          Jubir menebak agenda rahasia tim lain{view.options.oknum ? ' dan menunjuk Oknum' : ''} di HP. Setiap tebakan benar +1 poin.{view.options.oknum ? ' Oknum terbongkar kalau ditunjuk paling sedikit 3 dari 5 tim.' : ''}
        </Hero>
        <p className="chapter-count" role="status">{done === view.teams.length ? 'Semua tebakan masuk.' : `${done} dari ${view.teams.length} tim sudah menebak`}</p>
        <section className="team-row" aria-label="Tim">
          {view.teams.map(team => (
            <TeamTile key={team.role} role={team.role} label={team.label} done={team.finalDone} expression={team.finalDone ? 'senang' : 'tenang'}
              status={team.finalDone ? 'Tebakan terkirim' : team.offline ? 'Lewat fasilitator' : 'Sedang menebak'} />
          ))}
        </section>
      </div>
    </>
  );
}

/**
 * Ending, Oknum, scores and titles: the first section of the debrief, and the first page of the Edisi
 * Khusus (`print`). On the projector the score details stay folded, because they name every agenda and
 * the debrief opens those one by one later.
 */
export function ResultsBody({ view, print = false }: { view: HostView; print?: boolean }) {
  if (view.options.mode === 'pemula') return <PemulaResults view={view} print={print} />;
  const results = view.results!;
  const ranked = [...results.teams].sort((a, b) => b.score - a.score);
  const top = ranked[0]?.score ?? 0;
  const face = (t: typeof ranked[number]) => endExpression(t, results.ending === 'kolaps', top);
  const details = <ScoreTable ranked={ranked} face={face} />;
  return (
    <section className="results">
      {results.ending === 'sejahtera' && !print && <Confetti />}
      <div className={`ending ${results.ending}`}>
        <h1>{ENDING_LABEL[results.ending]}</h1>
        {results.collapses.length ? results.collapses.map(c => <p key={c}>{COLLAPSE_LABEL[c]}</p>)
          : <p>Indeks Negara {results.index} dari 10</p>}
        {results.oknum && (
          <p className="ending-oknum">
            Oknum: {ROLE_LABEL[results.oknum.role]}. Ditunjuk {results.oknum.votes} tim, {results.oknum.identified ? 'terbongkar!' : 'lolos tanpa ketahuan.'}
          </p>
        )}
      </div>
      <ol className="score-race" aria-label="Peringkat akhir">
        {ranked.map((t, i) => (
          <li key={t.role} {...roleProps(t.role)}>
            <Portrait role={t.role} expression={face(t)} fallback={<RoleMark role={t.role} />} />
            <span className="race-name">{ROLE_LABEL[t.role]}</span>
            <span className="race-track">
              <m.span className="race-bar" initial={print ? false : { width: 0 }} animate={{ width: `${top > 0 ? Math.max(4, (t.score / top) * 100) : 4}%` }} transition={print ? { duration: 0 } : { delay: 0.4 + (ranked.length - i) * 0.35, duration: DUR.slow, ease: EASE.paper }} />
            </span>
            <span className="race-score">{print ? t.score : <AnimatedNumber value={t.score} />}</span>
          </li>
        ))}
      </ol>
      {view.debrief && view.debrief.titles.length > 0 && (
        <ul className="titles">
          {view.debrief.titles.map(t => (
            <li key={t.title} className="card" {...roleProps(t.role)}>
              <h2 className="card-title">{t.title}</h2>
              <RoleName role={t.role} />
              <p className="text-xs text-muted">{t.reason}</p>
            </li>
          ))}
        </ul>
      )}
      {print ? details : <details className="results-details"><summary>Rincian skor dan agenda</summary>{details}</details>}
    </section>
  );
}

function ScoreTable({ ranked, face }: { ranked: NonNullable<HostView['results']>['teams']; face: (team: NonNullable<HostView['results']>['teams'][number]) => Expression }) {
  return (
    <table className="score-table">
      <thead>
        <tr><th scope="col">Tim</th><th scope="col">Agenda rahasia</th><th scope="col">Tebakan</th><th scope="col">Kesepakatan</th><th scope="col">Skor</th></tr>
      </thead>
      <tbody>
        {ranked.map(t => (
          <tr key={t.role}>
            <th scope="row"><Portrait role={t.role} expression={face(t)} className="small" /><RoleName role={t.role} /></th>
            <td><strong>{t.agendaName}</strong> {t.achieved ? '✓' : '✗'}<br /><span className="text-xs text-muted">{t.agendaDescription}</span></td>
            <td>{t.correctGuesses} benar</td>
            <td>{t.pactsKept} ditepati, {t.pactsBroken} dilanggar</td>
            <td className="score">{t.score}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Indicators year by year: the starting point for the debrief's "what happened?" round. */
export function TimelineTable({ timeline }: { timeline: { year: number; stats: PublicStats }[] }) {
  return (
    <section>
      <table className="data-table">
        <thead>
          <tr><th scope="col">Indikator</th>{timeline.map(t => <th key={t.year} scope="col">{t.year === 0 ? 'Awal' : `Th ${t.year}`}</th>)}</tr>
        </thead>
        <tbody>
          {INDICATOR_ORDER.map(stat => (
            <tr key={stat}>
              <th scope="row">{INDICATOR_LABEL[stat]}</th>
              {timeline.map(t => <td key={t.year}>{t.stats[stat]}</td>)}
            </tr>
          ))}
          <tr><th scope="row">Suku bunga</th>{timeline.map(t => <td key={t.year}>{t.stats.bunga}</td>)}</tr>
        </tbody>
      </table>
    </section>
  );
}

