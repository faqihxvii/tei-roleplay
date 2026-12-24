import { useState } from 'react';
import type { Role } from '../../engine/src/types';
import type { ClientMessage } from '../../room/src/protocol';
import type { PlayerView } from '../../room/src/views';
import { Glossed } from './Glossary';
import { useDraft } from './phone/draft';
import { Screen } from './phone/Screen';
import { Stepper } from './phone/Stepper';
import { useTitleFocus } from './phone/year/useTitleFocus';
import { FaceCard, OptionTile } from './shared';

// Pre/post quiz on the phone: five questions, one per screen (the class result is in QuizResults.tsx).

type Send = (message: ClientMessage) => void;
type Quiz = NonNullable<PlayerView['myQuiz']>;
const DONT_KNOW = -1;

export function QuizForm({ quiz, send, draftKey, onExit }: { quiz: Quiz; send: Send; draftKey: string; onExit?: () => void }) {
  const stage = quiz.open!;
  const [answers, setAnswers] = useDraft<(number | null)[]>(`${draftKey}:kuis-${stage}`, quiz.questions.map(() => null));
  const pick = (i: number, value: number) => setAnswers(answers.map((a, j) => (j === i ? value : a)));
  // Coming back to a half-finished quiz opens the first question still empty.
  const [start] = useState(() => { const empty = answers.indexOf(null); return empty < 0 ? answers.length - 1 : empty; });

  return (
    <Stepper
      start={start}
      onExit={onExit}
      doneLabel="Kirim jawaban"
      onDone={() => send({ t: 'quiz', stage, answers: answers as number[] })}
      steps={quiz.questions.map((q, i) => ({
        id: q.id,
        title: q.text,
        long: true,
        ready: answers[i] !== null,
        content: (
          <>
            <fieldset className="tiles answers">
              <legend className="sr-only">{q.text}</legend>
              {q.options.map((text, value) => (
                <OptionTile key={value} name={`q-${q.id}`} letter={'ABCD'[value]} checked={answers[i] === value} onChange={() => pick(i, value)} title={text} />
              ))}
              <OptionTile name={`q-${q.id}`} checked={answers[i] === DONT_KNOW} onChange={() => pick(i, DONT_KNOW)} title="Tidak tahu" />
            </fieldset>
            {i === 0 && <p className="dock-note">{stage === 'pasca' ? 'Soalnya sama dengan kuis awal. ' : ''}Tidak dinilai. Belum yakin? Pilih Tidak tahu.</p>}
          </>
        ),
      }))}
    />
  );
}

/** The phone after the post quiz: own scores, then the key once the facilitator reveals it. */
export function QuizMine({ quiz, role }: { quiz: Quiz; role: Role }) {
  const [reading, setReading] = useState(false);
  useTitleFocus(reading ? 'pembahasan' : 'nilai');
  if (!quiz.scores) return <Screen title="Kuis akhir"><p>Tunggu fasilitator membuka kuisnya.</p></Screen>;
  const { pra, pasca } = quiz.scores;
  const better = pra !== null && pasca !== null && pasca > pra;

  if (reading && quiz.review) {
    const close = () => setReading(false);
    return (
      <Stepper
        doneLabel="Selesai"
        onDone={close}
        onExit={close}
        steps={quiz.review.map((r, i) => {
          const right = r.pasca === r.right;
          return {
            id: String(i),
            title: r.text,
            long: true,
            ready: true,
            content: (
              <>
                <p className={`verdict${right ? '' : ' bad'}`}>{right ? '✓ Jawabanmu benar' : r.pasca === DONT_KNOW ? 'Kamu memilih Tidak tahu' : '✗ Jawabanmu belum benar'}</p>
                <section className="card">
                  <p className="kicker">Jawaban yang benar</p>
                  <p className="card-title">{r.correct}</p>
                  <p><Glossed text={r.explanation} /></p>
                </section>
              </>
            ),
          };
        })}
      />
    );
  }

  return (
    <Screen
      title="Hasil kuismu"
      action={quiz.review
        ? <button type="button" className="btn primary" onClick={() => setReading(true)}>Lihat pembahasan</button>
        : <p className="dock-note" role="status">Jawaban yang benar dibuka di layar depan.</p>}
    >
      <FaceCard role={role} expression={better ? 'senang' : 'tenang'} tint="peran">
        <dl className="score-pair">
          <div><dt>Sebelum main</dt><dd className="big-score">{pra ?? '–'}</dd></div>
          <div><dt>Sesudah main</dt><dd className="big-score">{pasca ?? '–'}</dd></div>
        </dl>
        <p>{pra === null ? 'Kamu tidak ikut kuis awal. ' : ''}Jumlah jawaban benar dari 5 soal.</p>
      </FaceCard>
      {better && <p className="verdict">Naik {pasca! - pra!}. Kamu belajar dari permainan ini.</p>}
    </Screen>
  );
}
