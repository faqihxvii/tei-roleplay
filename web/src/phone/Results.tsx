import type { ReactNode } from 'react';
import type { DebriefView } from '../../../room/src/debrief';
import type { PlayerView } from '../../../room/src/views';
import { endExpression, type Expression } from '../art';
import { AnimatedNumber, SlideIn } from '../motion';
import { QuizForm, QuizMine } from '../Quiz';
import { FaceCard, RoleMark, RoleName } from '../shared';
import { SurveyForm, SurveyThanks } from '../Survey';
import { changeWord, COLLAPSE_LABEL, ENDING_LABEL, INDICATOR_LABEL, signed } from '../text';
import { Screen } from './Screen';
import type { Send } from './types';
import { useTitleFocus } from './year/useTitleFocus';

/** The debrief, following the section the facilitator has on the main screen. */
export function ResultsScreen({ view, send }: { view: PlayerView; send: Send }) {
  const d = view.debrief;
  // Sending the quiz or the survey brings up the next screen inside the same section.
  useTitleFocus(`${view.myQuiz?.open}:${view.mySurvey?.open}`);
  if (!view.results) return null;
  const draftKey = `${view.code}:${view.me.id}`;
  const quiz = view.myQuiz?.open === 'pasca' && <QuizForm key="pasca" quiz={view.myQuiz} send={send} draftKey={draftKey} />;

  switch (d?.section) {
    case 'garisWaktu':
    case 'sebab':
      return <ChainScreen view={view} d={d} />;
    case 'agenda':
      return <AgendaScreen view={view} d={d} />;
    case 'diskusi':
      return <DiscussionScreen view={view} d={d} />;
    case 'duniaNyata':
      return d.realWorld ? <RealWorldScreen note={d.realWorld} /> : <LookUp view={view}>Bandingkan permainan tadi dengan dunia nyata.</LookUp>;
    case 'kuis':
      if (view.myQuiz) return quiz || <QuizMine quiz={view.myQuiz} role={view.team!.role} />;
      break;
    case 'penutup':
      // A post quiz still open comes first; the survey follows.
      if (quiz) return quiz;
      if (view.mySurvey?.open) return <SurveyForm survey={view.mySurvey} send={send} draftKey={draftKey} />;
      if (view.mySurvey?.done) return <SurveyThanks role={view.team!.role} />;
  }
  return view.options.mode === 'pemula' ? <PlainScore view={view} /> : <ScoreScreen view={view} />;
}

/** Nothing to do here but watch the projector together. */
function LookUp({ view, expression, children }: { view: PlayerView; expression?: Expression; children: ReactNode }) {
  return (
    <Screen title="Lihat layar depan">
      <FaceCard role={view.team!.role} expression={expression}><p>{children}</p></FaceCard>
    </Screen>
  );
}

/** Pemula: the place, then the sum the goal bar has been keeping all game, line by line. */
function PlainScore({ view }: { view: PlayerView }) {
  const results = view.results!;
  const { points } = view;
  const role = view.team!.role;
  const mine = results.teams.find(t => t.role === role)!;
  const agenda = view.team!.agenda;
  const top = Math.max(...results.teams.map(t => t.score));
  const place = 1 + results.teams.filter(t => t.score > mine.score).length;
  const shared = results.teams.some(t => t.role !== role && t.score === mine.score);
  const collapsed = results.collapses.length > 0;
  const lines: [string, number, string?][] = [
    [mine.achieved ? 'Misi tercapai' : 'Misi belum tercapai', mine.achieved ? points.agenda : 0, agenda?.mission?.goals.map(g => g.text).join('. ')],
    [ENDING_LABEL[results.ending], points.bonus[results.ending]],
    ...(mine.pactsKept ? [[`Janji ditepati ${mine.pactsKept} kali`, mine.pactsKept * points.pactKept] as [string, number]] : []),
    ...(mine.pactsBroken ? [[`Janji diingkari ${mine.pactsBroken} kali`, mine.pactsBroken * points.pactBroken] as [string, number]] : []),
  ];
  return (
    <Screen
      title={collapsed ? 'Negara runtuh' : place > 1 ? `Timmu peringkat ${place} dari ${results.teams.length}` : shared ? 'Seri, timmu juara bersama!' : 'Timmu menang!'}
      action={<p className="dock-note">Pembahasannya ada di layar depan.</p>}
    >
      <FaceCard role={role} expression={endExpression(mine, collapsed, top)} tint="peran">
        {collapsed ? (
          <>
            {results.collapses.map(c => <p key={c} className="font-bold">{COLLAPSE_LABEL[c]}.</p>)}
            {/* A hidden Oknum is the only team that scores in a collapse. */}
            <p>{mine.score ? 'Misi Oknum berhasil. Tim lain 0 poin.' : 'Poin hangus. Semua tim 0 poin.'}</p>
          </>
        ) : (
          <dl className="score-sum">
            {lines.map(([label, value, note]) => (
              <div key={label}><dt>{label}{note && <small>{note}</small>}</dt><dd className={value > 0 ? 'text-success' : value < 0 ? 'text-danger' : ''}>{value ? signed(value) : '0'}</dd></div>
            ))}
          </dl>
        )}
        <p className="score-total"><span>Total</span><strong><AnimatedNumber value={mine.score} /></strong></p>
      </FaceCard>
      {view.debrief?.titles.filter(t => t.role === role).map(t => (
        <p key={t.title} className="callout"><strong>{t.title}</strong><br />{t.reason}</p>
      ))}
    </Screen>
  );
}

function ScoreScreen({ view }: { view: PlayerView }) {
  const results = view.results!;
  const role = view.team!.role;
  const mine = results.teams.find(t => t.role === role)!;
  const ranked = [...results.teams].sort((a, b) => b.score - a.score);
  const rank = ranked.findIndex(t => t.role === role) + 1;
  return (
    <Screen title={ENDING_LABEL[results.ending]} action={<p className="dock-note">Pembahasannya ada di layar depan.</p>}>
      {results.collapses.map(c => <p key={c} className="verdict bad">{COLLAPSE_LABEL[c]}</p>)}
      <FaceCard role={role} expression={endExpression(mine, results.collapses.length > 0, ranked[0]!.score)} tint="peran">
        <p className="big-score"><AnimatedNumber value={mine.score} /> <small>poin, peringkat {rank} dari 5</small></p>
        <dl className="facts">
          <div><dt>Agenda {mine.agendaName}</dt><dd className={mine.achieved ? 'text-success' : 'text-danger'}>{mine.achieved ? '✓ Tercapai' : '✗ Gagal'}</dd></div>
          <div><dt>Janji ditepati</dt><dd>{mine.pactsKept}</dd></div>
          <div><dt>Janji dilanggar</dt><dd>{mine.pactsBroken}</dd></div>
          <div><dt>Tebakan benar</dt><dd>{mine.correctGuesses}</dd></div>
        </dl>
      </FaceCard>
      {view.debrief?.titles.filter(t => t.role === role).map(t => (
        <p key={t.title} className="callout"><strong>{t.title}</strong><br />{t.reason}</p>
      ))}
    </Screen>
  );
}

function ChainScreen({ view, d }: { view: PlayerView; d: DebriefView }) {
  if (!d.chain) return <LookUp view={view} expression="panik">Cari tahun saat keadaan negara berubah paling besar. Apa penyebabnya?</LookUp>;
  const { stat, year, from, to, links } = d.chain;
  const role = view.team!.role;
  return (
    <Screen title={`${INDICATOR_LABEL[stat]}, tahun ${year}`} action={<p className="dock-note">Pembahasannya ada di layar depan.</p>}>
      <SlideIn key={`${stat}${year}`} className="flex flex-col gap-4">
        <p className="big-score"><span className="sr-only">Dari {from} ke {to}</span><span aria-hidden="true">{from} → {to}</span></p>
        <p>{links.length ? 'Yang menggerakkannya:' : 'Tidak ada yang menggerakkannya tahun itu.'}</p>
        <ul className="chain-mini">
          {links.map((l, i) => (
            <li key={i} className={l.role === role ? 'mine' : ''}>
              {l.role && <RoleMark role={l.role} small />}
              <p className="flex-1"><strong>{l.label}</strong>{l.origin && <span className="text-xs text-muted"> dari tahun {l.origin.year}</span>}{l.role === role && <><br /><span className="tag">Keputusan timmu</span></>}</p>
              <strong className="num">{changeWord(l.amount)}</strong>
            </li>
          ))}
        </ul>
      </SlideIn>
    </Screen>
  );
}

/** The team just uncovered on the projector as a card; the ones before it stay as a short list. */
function AgendaScreen({ view, d }: { view: PlayerView; d: DebriefView }) {
  const role = view.team!.role;
  const shown = d.agendas.slice(0, d.agendaShown);
  const latest = shown.at(-1);
  // Pemula has no guessing phase.
  const guessed = view.options.mode !== 'pemula';
  if (!latest) return <LookUp view={view}>Agenda rahasia dibuka satu per satu.{guessed && ' Tebakan timmu benar?'}</LookUp>;
  const verdict = (a: DebriefView['agendas'][number]) => {
    if (a.role === role) return 'Agenda timmu';
    if (!guessed) return null;
    const mine = a.guesses.find(g => g.by === role);
    return mine?.guess ? (mine.correct ? 'Tebakan timmu benar' : 'Tebakan timmu salah') : 'Timmu tidak menebak';
  };
  return (
    <Screen title={latest.agendaName}>
      <SlideIn key={latest.role} className="screen-fill">
        <FaceCard role={latest.role} expression={latest.achieved ? 'senang' : 'marah'} tint="peran">
          <RoleName role={latest.role} />
          <p>{latest.agendaDescription}</p>
          <p><strong className={latest.achieved ? 'text-success' : 'text-danger'}>{latest.achieved ? '✓ Tercapai' : '✗ Gagal'}</strong></p>
          {verdict(latest) && <p className="callout">{verdict(latest)}</p>}
        </FaceCard>
      </SlideIn>
      {shown.length > 1 && (
        <ul className="card">
          {shown.slice(0, -1).reverse().map(a => (
            <li key={a.role} className="flex flex-col gap-1"><RoleName role={a.role} /><span>{a.agendaName}. <span className="text-xs text-muted">{verdict(a)}</span></span></li>
          ))}
        </ul>
      )}
    </Screen>
  );
}

function DiscussionScreen({ view, d }: { view: PlayerView; d: DebriefView }) {
  const round = d.rounds[d.round]!;
  const role = view.team!.role;
  return (
    <Screen title={round.title} action={<p className="dock-note">Diskusi, putaran {d.round + 1} dari {d.rounds.length}</p>}>
      <SlideIn key={d.round} className="screen-fill">
        <FaceCard role={role} tint="peran">
          <h2 className="kicker">Pertanyaan untuk timmu</h2>
          <p className="card-title">{d.teamPrompts[role]}</p>
        </FaceCard>
        <section className="card">
          <h2 className="kicker">Untuk sekelas</h2>
          <ul className="list flex flex-col gap-2">{round.prompts.map(p => <li key={p}>{p}</li>)}</ul>
        </section>
      </SlideIn>
    </Screen>
  );
}

function RealWorldScreen({ note }: { note: NonNullable<DebriefView['realWorld']> }) {
  return (
    <Screen title="Ini pernah terjadi">
      <article className="card">
        <p className="kicker">Mirip krisis tahun {note.year}: {note.crisisTitle}</p>
        <h2 className="card-title">{note.title}</h2>
        <p>{note.text}</p>
        <p className="text-xs text-muted">Sumber: {note.source}</p>
        {note.url && <a className="btn small" href={note.url} target="_blank" rel="noopener noreferrer">Buka sumber</a>}
      </article>
    </Screen>
  );
}
