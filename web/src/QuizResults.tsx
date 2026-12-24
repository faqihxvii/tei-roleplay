import type { ClientMessage } from '../../room/src/protocol';
import type { HostView } from '../../room/src/views';
import { Glossed } from './Glossary';

// The quiz on the main screen: how many have answered, then the class result (phones: Quiz.tsx).

type Send = (message: ClientMessage) => void;

export function QuizCount({ view, stage }: { view: HostView; stage: 'pra' | 'pasca' }) {
  if (!view.quiz) return null;
  const done = stage === 'pra' ? view.quiz.praDone : view.quiz.pascaDone;
  return <p className="text-muted">{stage === 'pra' ? 'Kuis awal' : 'Kuis akhir'}: <strong>{done}</strong> dari {view.quiz.eligible} pemain selesai</p>;
}

/**
 * One row per question: share answering right before (ring) and after (dot), on 0–100%.
 * Two marks told apart by shape as well as fill, each value printed beside the row.
 */
export function QuizSection({ view, send }: { view: HostView; send: Send }) {
  const results = view.quiz?.results;
  if (!results) return null;
  const reveal = results.questions.every(q => q.answer);
  return (
    <section className="quiz-results flex flex-col gap-3">
      <div className="quiz-head flex flex-wrap items-center justify-between gap-2">
        <QuizCount view={view} stage="pasca" />
        <p className="legend flex items-center gap-2 text-muted" aria-hidden="true"><span className="mk pre" /> Sebelum bermain <span className="mk post" /> Sesudah bermain</p>
      </div>
      {results.praMean !== null && results.pascaMean !== null && (
        <p className="text-display-sm">
          Rata-rata jawaban benar: <strong>{results.praMean}%</strong> → <strong>{results.pascaMean}%</strong>
          {results.gain !== null && <span className="text-md text-muted"> ({results.paired} pemain mengisi keduanya)</span>}
        </p>
      )}
      <ol className="dumbbells flex flex-col gap-2">
        {results.questions.map((q, i) => (
          <li key={q.id} className="dumbbell">
            <div className="flex items-start gap-3">
              <span className="db-num">{i + 1}</span>
              <div>
                <p className="text-md font-bold">{q.concept}</p>
                {reveal && <p className="text-muted text-xs">{q.text}</p>}
              </div>
            </div>
            <div className="db-track" role="img" aria-label={`${q.concept}: sebelum ${q.praPct ?? 'belum ada'} persen, sesudah ${q.pascaPct ?? 'belum ada'} persen benar`}>
              {q.praPct !== null && q.pascaPct !== null && (
                <span className="db-bar" style={{ left: `${Math.min(q.praPct, q.pascaPct)}%`, width: `${Math.abs(q.pascaPct - q.praPct)}%` }} />
              )}
              {q.praPct !== null && <span className="mk pre" style={{ left: `${q.praPct}%` }} title={`Sebelum: ${q.praPct}%`} />}
              {q.pascaPct !== null && <span className="mk post" style={{ left: `${q.pascaPct}%` }} title={`Sesudah: ${q.pascaPct}%`} />}
            </div>
            <p className="db-values">{q.praPct ?? '–'}% → <strong>{q.pascaPct ?? '–'}%</strong></p>
            {q.answer && (
              <p className="db-answer"><strong>Jawaban: {q.answer.option}.</strong> <Glossed text={q.answer.explanation} /></p>
            )}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn primary" onClick={() => send({ t: 'debrief', patch: { quizReveal: !reveal } })}>{reveal ? 'Sembunyikan jawaban' : 'Tampilkan jawaban benar'}</button>
      </div>
    </section>
  );
}
