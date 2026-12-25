import { useEffect, useRef } from 'react';
import { ROLE_LABEL } from '../../engine/src/content/roles';
import { ROLES } from '../../engine/src/types';
import type { DebriefSection } from '../../room/src/debrief';
import type { ClientMessage } from '../../room/src/protocol';
import type { HostView } from '../../room/src/views';
import { exportDecisions, exportPacts, exportQuiz, exportReport, exportSurvey, exportTimeline } from './exports';
import { QuizSection } from './QuizResults';
import { ClosingSection } from './SurveyResults';
import { CrisisPhoto } from './art';
import { ResultsBody, TeamTile, TimelineTable, TopBar } from './MainScreens';
import { RoleMark, RoleName } from './shared';
import { INDICATOR_LABEL, INDICATOR_ORDER, isGood, signed } from './text';
import { TimelineChart } from './TimelineChart';

// Guided debrief on the main screen (GDD, "Mode debrief di layar utama"). The facilitator steps
// through six sections; phones follow along with their own prompts.

type Send = (message: ClientMessage) => void;

export const SECTION_LABEL: Record<DebriefSection, string> = {
  hasil: 'Hasil',
  garisWaktu: 'Garis waktu',
  sebab: 'Sebab-akibat',
  agenda: 'Buka agenda',
  diskusi: 'Diskusi',
  duniaNyata: 'Di Dunia Nyata',
  kuis: 'Kuis akhir',
  penutup: 'Penutup',
};
const ALL: DebriefSection[] = ['hasil', 'garisWaktu', 'sebab', 'agenda', 'diskusi', 'duniaNyata', 'kuis', 'penutup'];

export function DebriefScreen({ view, send, consoleOpen }: { view: HostView; send: Send; consoleOpen: boolean }) {
  const d = view.debrief!;
  // Arrow keys step from the section last asked for, not the one on screen: two quick presses
  // before the server answers must move two sections, not one.
  const requested = useRef<DebriefSection | null>(null);
  useEffect(() => { requested.current = null; }, [d.section]);
  const go = (section: DebriefSection) => {
    requested.current = section;
    send({ t: 'debrief', patch: { section } });
  };
  const ORDER = view.quiz ? ALL : ALL.filter(s => s !== 'kuis');
  const index = ORDER.indexOf(d.section);
  // Pemula calls a team's secret goal its mission, everywhere.
  const label = (section: DebriefSection) => (section === 'agenda' && view.options.mode === 'pemula' ? 'Buka misi' : SECTION_LABEL[section]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (consoleOpen || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
      const from = ORDER.indexOf(requested.current ?? d.section);
      if (e.key === 'ArrowRight' && from < ORDER.length - 1) go(ORDER[from + 1]!);
      if (e.key === 'ArrowLeft' && from > 0) go(ORDER[from - 1]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      <TopBar view={view} title={label(d.section)} />
      <div className="debrief-body">
        {HEAD[d.section] && (
          <header className="debrief-head">
            <h1>{HEAD[d.section]!.title}</h1>
            <p>{HEAD[d.section]!.hint}</p>
          </header>
        )}
        {d.section === 'hasil' && <ResultsBody view={view} />}
        {d.section === 'garisWaktu' && <TimelineSection view={view} send={send} />}
        {d.section === 'sebab' && <ChainSection view={view} send={send} />}
        {d.section === 'agenda' && <AgendaSection view={view} send={send} />}
        {d.section === 'diskusi' && <DiscussionSection view={view} send={send} />}
        {d.section === 'duniaNyata' && <RealWorldSection view={view} />}
        {d.section === 'kuis' && <QuizSection view={view} send={send} />}
        {d.section === 'penutup' && <ClosingSection view={view} />}
      </div>
      <nav className="debrief-nav" aria-label="Bagian debrief">
        <button className="btn" disabled={index === 0} onClick={() => go(ORDER[index - 1]!)} aria-label="Bagian sebelumnya">←</button>
        {ORDER.map(section => (
          <button key={section} className={`step-pill${section === d.section ? ' on' : ''}`} aria-current={section === d.section ? 'step' : undefined} onClick={() => go(section)}>
            {label(section)}
          </button>
        ))}
        <button className="btn" disabled={index === ORDER.length - 1} onClick={() => go(ORDER[index + 1]!)} aria-label="Bagian berikutnya">→</button>
      </nav>
    </>
  );
}

/** The headline of each section that does not write its own (Hasil, Sebab-akibat, Buka agenda, Diskusi, Dunia Nyata and Penutup do). */
const HEAD: Partial<Record<DebriefSection, { title: string; hint: string }>> = {
  garisWaktu: { title: 'Apa yang terjadi pada negara ini?', hint: 'Ketuk satu titik untuk mencari penyebabnya.' },
  kuis: { title: 'Apakah kelas ini makin paham?', hint: 'Lima soal yang sama seperti sebelum bermain. Jawab di HP.' },
};

/** One team can break several deals in a year: say it once, with how often. */
function counted(texts: string[]): string {
  return [...new Set(texts)].map(text => {
    const times = texts.filter(t => t === text).length;
    return times > 1 ? `${text} (${times} kali)` : text;
  }).join(', ');
}

function TimelineSection({ view, send }: { view: HostView; send: Send }) {
  const d = view.debrief!;
  const timeline = view.results!.timeline;
  const years = [...new Set(d.markers.map(m => m.year))];
  return (
    <section className="timeline-section">
      <TimelineChart
        timeline={timeline}
        focus={d.focus}
        onPick={(stat, year) => send({ t: 'debrief', patch: { section: 'sebab', focus: { stat, year } } })}
      >
        <div className="markers">
          {years.length > 0 && (
            <>
              <h2 className="card-title">Yang terjadi</h2>
              <ol>
                {years.map(year => (
                  <li key={year}><strong>Tahun {year}.</strong> {counted(d.markers.filter(m => m.year === year).map(m => m.text))}</li>
                ))}
              </ol>
            </>
          )}
          <p className="text-xs text-muted">Bagian bergaris merah adalah zona bahaya. Semua garis memakai skala 0 sampai 10.</p>
        </div>
      </TimelineChart>
      <details>
        <summary>Lihat sebagai tabel</summary>
        <TimelineTable timeline={timeline} />
      </details>
    </section>
  );
}

function ChainSection({ view, send }: { view: HostView; send: Send }) {
  const d = view.debrief!;
  const chain = d.chain;
  const years = view.results!.timeline.filter(t => t.year > 0).map(t => t.year);
  const pick = (stat: typeof INDICATOR_ORDER[number], year: number) => send({ t: 'debrief', patch: { focus: { stat, year } } });
  return (
    <div className="chain-grid">
      <aside className="flex flex-col gap-4">
        <h2 className="card-title">Titik balik</h2>
        <ul className="flex flex-col gap-2">
          {d.turningPoints.map(p => (
            <li key={`${p.stat}-${p.year}`}>
              <button className={`turn${chain?.stat === p.stat && chain.year === p.year ? ' on' : ''}`} onClick={() => pick(p.stat, p.year)}>{p.label}</button>
            </li>
          ))}
        </ul>
        {chain && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="field compact">
              <span>Indikator</span>
              <select value={chain.stat} onChange={e => pick(e.target.value as typeof chain.stat, chain.year)}>
                {INDICATOR_ORDER.map(s => <option key={s} value={s}>{INDICATOR_LABEL[s]}</option>)}
              </select>
            </label>
            <label className="field compact">
              <span>Tahun</span>
              <select value={chain.year} onChange={e => pick(chain.stat, Number(e.target.value))}>
                {years.map(y => <option key={y} value={y}>Tahun {y}</option>)}
              </select>
            </label>
          </div>
        )}
      </aside>
      {chain ? (
        <section className="chain">
          <h1 className="chain-title">{INDICATOR_LABEL[chain.stat]} tahun {chain.year}: {chain.from} → {chain.to}</h1>
          {!chain.links.length && <p className="lead text-muted">Tidak ada yang menggerakkan indikator ini tahun itu.</p>}
          <ol className="flex flex-col gap-3">
            {chain.links.map((link, i) => (
              <li key={i} className="link">
                <span className={`chip-effect ${isGood(chain.stat, link.amount) ? 'good' : 'bad'}`}>{signed(link.amount)}</span>
                <div>
                  <p className="text-md font-bold">{link.role && (link.label.includes(ROLE_LABEL[link.role]) ? <RoleMark role={link.role} small /> : <RoleName role={link.role} />)} {link.label}</p>
                  {link.origin && <p className="text-muted">Berasal dari tahun {link.origin.year}: {link.origin.label}</p>}
                  {link.note && <p className="text-muted text-xs">{link.note}</p>}
                </div>
              </li>
            ))}
          </ol>
          {chain.clamped && <p className="text-muted text-xs">Sebagian perubahan tertahan batas 0–10, jadi jumlahnya tidak sama persis dengan selisih angka.</p>}
        </section>
      ) : <h1 className="chain-title">Keputusan siapa yang menggerakkan angka ini? Pilih satu titik balik.</h1>}
    </div>
  );
}

function AgendaSection({ view, send }: { view: HostView; send: Send }) {
  const d = view.debrief!;
  // Pemula has no guessing phase.
  const guessed = view.options.mode !== 'pemula';
  const word = guessed ? 'agenda' : 'misi';
  return (
    <section className="flex flex-col gap-4">
      <header className="debrief-head">
        <div>
          <h1>{guessed ? 'Agenda' : 'Misi'} rahasia dibuka</h1>
          <p>{guessed ? 'Tepatkah tebakan tim lain?' : 'Apa yang sebenarnya dikejar tiap tim?'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn primary" disabled={d.agendaShown >= ROLES.length} onClick={() => send({ t: 'debrief', patch: { agendaShown: d.agendaShown + 1 } })}>Buka {word} berikutnya</button>
          <button className="btn" disabled={d.agendaShown >= ROLES.length} onClick={() => send({ t: 'debrief', patch: { agendaShown: ROLES.length } })}>Buka semua</button>
        </div>
      </header>
      <div className="team-row">
        {d.agendas.map((a, i) => {
          const open = i < d.agendaShown;
          return (
            <div key={a.role} className={`agenda-card${open ? ' open' : ''}`}>
              <TeamTile role={a.role} label={ROLE_LABEL[a.role]} done={open} expression={open ? (a.achieved ? 'senang' : 'marah') : 'tenang'}
                status={open ? (a.achieved ? '✓ Tercapai' : '✗ Gagal') : 'Tertutup'}>
                {open && (
                  <div className="tile-lines">
                    <p>{a.agendaName}</p>
                    <p className="agenda-what">{a.agendaDescription}</p>
                    {guessed && (
                      <ul aria-label="Tebakan tim lain">
                        {a.guesses.map(g => (
                          <li key={g.by} className={g.correct ? 'text-success font-bold' : ''}>
                            {g.guess ? (g.correct ? '✓ ' : '✗ ') : ''}{ROLE_LABEL[g.by]}: {g.guess ?? 'tidak menebak'}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </TeamTile>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DiscussionSection({ view, send }: { view: HostView; send: Send }) {
  const d = view.debrief!;
  const round = d.rounds[d.round]!;
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2" role="tablist">
        {d.rounds.map((r, i) => (
          <button key={r.title} role="tab" aria-selected={i === d.round} className={`step-pill${i === d.round ? ' on' : ''}`} onClick={() => send({ t: 'debrief', patch: { round: i } })}>
            {i + 1}. {r.title}
          </button>
        ))}
      </div>
      <h1 className="question">{round.title}</h1>
      <ol className="prompts">{round.prompts.map((p, i) => <li key={p} className="card"><span className="slot" aria-hidden="true">{i + 1}</span>{p}</li>)}</ol>
      <p className="lead">Setiap tim juga mendapat satu pertanyaan di HP-nya.</p>
    </section>
  );
}

/** Where to look, short enough to read from the back: "bps.go.id". The phones have the link itself. */
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

function RealWorldSection({ view }: { view: HostView }) {
  const note = view.debrief!.realWorld;
  // The note names its crisis by year; the session's record has the card, and so the photo.
  const crisisId = view.history?.find(y => y.year === note?.year)?.crisisId;
  if (!note) return <p className="lead">Belum ada kartu Di Dunia Nyata untuk krisis sesi ini.</p>;
  return (
    <article className="card real-world">
      {crisisId && <CrisisPhoto id={crisisId} year={note.year} />}
      <div className="real-world-words">
        <p className="kicker">Di permainan: tahun {note.year}, “{note.crisisTitle}”</p>
        <h1>{note.title}</h1>
        <p className="real-world-text">{note.text}</p>
        <p className="text-xs text-muted">Sumber: {note.source}{note.when ? `, ${note.when}` : ''}{note.url && <><br />{hostOf(note.url)}</>}</p>
      </div>
    </article>
  );
}

export function ExportPanel({ view }: { view: HostView }) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="kicker">Ekspor sesi</h3>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn" onClick={() => exportTimeline(view)}>Garis waktu (CSV)</button>
        <button className="btn" onClick={() => exportDecisions(view)}>Keputusan per tim (CSV)</button>
        <button className="btn" onClick={() => exportPacts(view)}>Log kesepakatan (CSV)</button>
        {view.quizRows && <button className="btn" onClick={() => exportQuiz(view)}>Kuis pra/pasca (CSV)</button>}
        {view.survey && <button className="btn" onClick={() => exportSurvey(view)}>Survei (CSV)</button>}
        {view.report && <button className="btn" onClick={() => exportReport(view)}>Laporan sesi (JSON)</button>}
      </div>
      <p className="text-muted text-xs">Laporan sesi berisi waktu tiap fase, keputusan per tim, kesepakatan, kuis, dan survei, tanpa nama pemain. Kirimkan ke tim TEI setelah playtest.</p>
      <a className="btn primary" href={`/host?r=${view.code}&cetak=edisi`} target="_blank" rel="noopener">Edisi Khusus (cetak atau simpan PDF)</a>
    </section>
  );
}
