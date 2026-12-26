import type { ReactNode } from 'react';
import type { DebriefView } from '../../../room/src/debrief';
import { ROLE_LABEL } from '../../../engine/src/content/roles';
import type { PlayerView, ResultsView } from '../../../room/src/views';
import { endExpression, type Expression } from '../art';
import { AnimatedNumber, SlideIn } from '../motion';
import { QuizForm, QuizMine } from '../Quiz';
import { scoreParts } from '../score';
import { FaceCard, RoleMark, RoleName } from '../shared';
import { SurveyForm, SurveyThanks } from '../Survey';
import { changeWord, COLLAPSE_LABEL, ENDING_LABEL, INDICATOR_LABEL, signed } from '../text';
import { upperFirst } from '../plain/words';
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
      // The projector asks the class to pick a point; the phone would only show the next section early.
      if (view.options.mode === 'pemula') return <LookUp view={view} expression="panik">Tahun mana yang paling banyak berubah?</LookUp>;
      return <ChainScreen view={view} d={d} />;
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

/** The projector's sum (scoreParts) in words, with only the lines that count for this team. */
export function scoreLines(team: ResultsView['teams'][number], results: ResultsView, points: PlayerView['points'], missionNote?: string): [string, number, string?][] {
  const { misi, negara } = scoreParts(team, results, points);
  const mission: [string, number, string?] = [team.achieved ? 'Misi tercapai' : 'Misi belum tercapai', misi, missionNote];
  if (results.oknum?.role === team.role) return [mission];
  return [
    mission,
    [ENDING_LABEL[results.ending], negara],
    ...(team.pactsKept ? [[`Janji ditepati ${team.pactsKept} kali`, team.pactsKept * points.pactKept] as [string, number]] : []),
    ...(team.pactsBroken ? [[`Janji diingkari ${team.pactsBroken} kali`, team.pactsBroken * points.pactBroken] as [string, number]] : []),
  ];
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
  const lines = scoreLines(mine, results, points, agenda?.mission?.goals.map(g => g.text).join('. '));
  // A hidden Oknum is the only team that scores in a collapse.
  const scoringOknum = results.oknum && results.teams.some(t => t.role === results.oknum!.role && t.score > 0) ? results.oknum.role : null;
  return (
    <Screen
      title={collapsed ? 'Negara runtuh' : place > 1 ? `Timmu peringkat ${place} dari ${results.teams.length}` : shared ? 'Seri, timmu juara bersama!' : 'Timmu menang!'}
      action={<p className="dock-note">Pembahasannya ada di layar depan.</p>}
    >
      <FaceCard role={role} expression={endExpression(mine, collapsed, top)} tint="peran">
        {collapsed ? (
          <>
            {results.collapses.map(c => <p key={c} className="font-bold">{COLLAPSE_LABEL[c]}.</p>)}
            <p>{mine.score ? 'Misi Oknum berhasil. Tim lain 0 poin.' : scoringOknum ? `Timmu 0 poin. ${ROLE_LABEL[scoringOknum]} ternyata Oknum, dan misinya berhasil.` : 'Tidak ada yang menang. Semua tim 0 poin.'}</p>
            {mine.achieved && !mine.score && <p>Misimu tercapai, tetapi {signed(points.agenda)} poinnya hangus karena negara runtuh.</p>}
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
        <p key={t.title} className="callout"><strong>{t.title}</strong>{collapsed && !mine.score && ', tanpa poin'}<br />{t.reason}</p>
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
  const word = guessed ? 'agenda' : 'misi';
  if (!latest) return <LookUp view={view}>{upperFirst(word)} rahasia dibuka satu per satu.{guessed && ' Tebakan timmu benar?'}</LookUp>;
  const verdict = (a: DebriefView['agendas'][number]) => {
    if (a.role === role) return `${upperFirst(word)} timmu`;
    if (!guessed) return null;
    const mine = a.guesses.find(g => g.by === role);
    return mine?.guess ? (mine.correct ? 'Tebakan timmu benar' : 'Tebakan timmu salah') : 'Timmu tidak menebak';
  };
  return (
    <Screen title={latest.agendaName}>
      <SlideIn key={latest.role} className={guessed ? 'screen-fill' : 'mission-reveal'}>
        <FaceCard role={latest.role} expression={latest.achieved ? 'senang' : 'marah'} tint="peran">
          <RoleName role={latest.role} />
          <p className={guessed ? '' : 'mission-words'}>{latest.agendaDescription}</p>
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
