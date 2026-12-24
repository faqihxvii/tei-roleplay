import { useState } from 'react';
import type { Role } from '../../engine/src/types';
import type { ClientMessage } from '../../room/src/protocol';
import type { PlayerView } from '../../room/src/views';
import { useDraft } from './phone/draft';
import { Screen } from './phone/Screen';
import { Stepper } from './phone/Stepper';
import { FaceCard } from './shared';

// End-of-session survey (GDD, "Ukuran keberhasilan"): three 1–5 questions and an optional comment,
// one per screen (the count and the scores are in SurveyResults.tsx).

type Send = (message: ClientMessage) => void;
const COMMENT_MAX = 200;

export function SurveyForm({ survey, send, draftKey }: { survey: NonNullable<PlayerView['mySurvey']>; send: Send; draftKey: string }) {
  const [{ answers, comment }, setDraft] = useDraft<{ answers: Record<string, number>; comment: string }>(`${draftKey}:survei`, { answers: {}, comment: '' });
  const [start] = useState(() => { const empty = survey.questions.findIndex(q => !answers[q.id]); return empty < 0 ? survey.questions.length : empty; });

  return (
    <Stepper
      start={start}
      noun="Pertanyaan"
      doneLabel="Kirim"
      onDone={() => send({ t: 'survey', answers: { seru: answers.seru!, jelas: answers.jelas!, belajar: answers.belajar! }, comment: comment.trim() || null })}
      steps={[
        ...survey.questions.map((q, i) => ({
          id: q.id,
          title: q.text,
          ready: !!answers[q.id],
          content: (
            <>
              <fieldset>
                <legend className="sr-only">{q.text}</legend>
                <div className="scale-row">
                  {[1, 2, 3, 4, 5].map(n => (
                    <label key={n} className={`scale-pick${answers[q.id] === n ? ' on' : ''}`}>
                      <input type="radio" name={`s-${q.id}`} value={n} checked={answers[q.id] === n} onChange={() => setDraft({ comment, answers: { ...answers, [q.id]: n } })} />
                      <span aria-hidden="true">{n}</span>
                      <span className="sr-only">{n} dari 5{n === 1 ? `, ${q.low}` : n === 5 ? `, ${q.high}` : ''}</span>
                    </label>
                  ))}
                </div>
                <div className="scale-ends" aria-hidden="true"><span>1 = {q.low}</span><span>5 = {q.high}</span></div>
              </fieldset>
              {i === 0 && <p className="text-muted">Tanpa nama. Jawabanmu tidak disimpan bersama nama panggilanmu.</p>}
            </>
          ),
        })),
        {
          id: 'komentar',
          title: 'Apa yang paling berkesan atau membingungkan?',
          ready: true,
          content: (
            <label className="field">
              <span>Tulis satu hal (boleh dikosongkan)</span>
              <textarea rows={4} maxLength={COMMENT_MAX} value={comment} onChange={e => setDraft({ answers, comment: e.target.value })} aria-describedby="comment-hint" />
              <small id="comment-hint">Jangan tulis nama orang. {comment.length}/{COMMENT_MAX}</small>
            </label>
          ),
        },
      ]}
    />
  );
}

export function SurveyThanks({ role }: { role: Role }) {
  return (
    <Screen title="Terima kasih!">
      <FaceCard role={role} expression="senang" tint="peran">
        <p className="card-title">Jawabanmu terkirim.</p>
        <p>Sampai jumpa di Harian TEI edisi berikutnya.</p>
      </FaceCard>
    </Screen>
  );
}
