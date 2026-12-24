import { useState } from 'react';
import { ROLE_LABEL } from '../../../../engine/src/content/roles';
import type { Decision } from '../../../../engine/src/types';
import type { CardView, PlayerView } from '../../../../room/src/views';
import { leverQuestions, votesFor, type LeverQuestion } from '../../levers';
import { SlideIn } from '../../motion';
import type { OwnPromise } from '../../promises';
import { EffectChip, FaceCard, Meters, OptionTile, otherEffects } from '../../shared';
import { Screen } from '../Screen';
import { Stepper } from '../Stepper';
import { answered, CARD, cardChoices, completeDecision, preview, promisesOn, type Answers } from './draft';
import { useTitleFocus } from './useTitleFocus';

interface PickerProps {
  view: PlayerView;
  answers: Answers;
  onAnswers: (answers: Answers) => void;
  /** Change this one field and come straight back; without it, every question is asked in turn. */
  only?: string;
  /** Gets the whole decision; nothing is sent before that. */
  onDone: (decision: Decision) => void;
  onCancel?: () => void;
}

/** Making a decision: one card at a time, then (Lanjutan) one question per lever or power. */
export function Picker({ view, answers, onAnswers, only, onDone, onCancel }: PickerProps) {
  const ctx = view.decision!;
  const questions = leverQuestions(ctx);
  const [stage, setStage] = useState<'kartu' | 'pilihan'>('kartu');
  useTitleFocus(stage);
  const single = questions.find(q => q.field === only);
  const finish = (next: Answers) => {
    const decision = completeDecision(ctx, next);
    if (decision) onDone(decision);
    else setStage(next[CARD] === undefined ? 'kartu' : 'pilihan');
  };

  if (single) {
    const ready = answered(single, answers);
    return (
      <Screen
        title={single.question}
        action={(
          <div className={onCancel ? 'dock-pair' : 'contents'}>
            {onCancel && <button type="button" className="btn" onClick={onCancel}>Batal</button>}
            <button type="button" className="btn primary" disabled={!ready} onClick={() => finish(answers)}>Simpan</button>
          </div>
        )}
      >
        <Options view={view} question={single} answers={answers} onAnswers={onAnswers} />
      </Screen>
    );
  }
  if (stage === 'pilihan') {
    return (
      <Stepper
        noun="Pilihan"
        doneLabel="Kirim pilihan"
        onDone={() => finish(answers)}
        onExit={() => setStage('kartu')}
        steps={questions.map(q => ({
          id: q.field,
          title: q.frozen ? `${q.name} dikunci tahun ini` : q.question,
          ready: answered(q, answers),
          content: <Options view={view} question={q} answers={answers} onAnswers={onAnswers} />,
        }))}
      />
    );
  }
  const pick = (cardId: string | null) => {
    const next = { ...answers, [CARD]: cardId };
    onAnswers(next);
    if (only || !questions.length) finish(next);
    else setStage('pilihan');
  };
  return <CardBrowser view={view} answers={answers} onPick={pick} onCancel={onCancel} />;
}

/** "Kartu 1 dari 3": the meters preview the card on show. Browsing sends nothing. */
function CardBrowser({ view, answers, onPick, onCancel }: { view: PlayerView; answers: Answers; onPick: (cardId: string | null) => void; onCancel?: () => void }) {
  const ctx = view.decision!;
  const cards = cardChoices(ctx);
  const [index, setIndex] = useState(() => Math.max(0, cards.findIndex(c => (c?.id ?? null) === answers[CARD])));
  const at = Math.min(index, cards.length - 1);
  const card = cards[at] ?? null;
  const pemula = ctx.mode === 'pemula';
  const values = cards.map(c => c?.id ?? null);
  const promises = promisesOn(view.pacts, preview(ctx, { ...answers, [CARD]: card?.id ?? null }), CARD, values);
  const blocked = !!card && !card.playable;
  const others = () => { setIndex((at + 1) % cards.length); window.scrollTo({ top: 0 }); };
  return (
    <Screen action={(
      <>
        <p className="dock-note" role="status">
          {cards.length > 1 ? `Kartu ${at + 1} dari ${cards.length}. ` : ''}<span className="sr-only">{card?.name ?? 'Tidak memainkan kartu'}. </span>
          {card ? 'Di atas: perkiraan dampak.' : 'Tidak ada dampak dari kartu.'}
        </p>
        <div className={cards.length > 1 ? 'dock-pair' : 'contents'}>
          {cards.length > 1 && <button type="button" className="btn" onClick={others}>Kartu lain</button>}
          <button type="button" className="btn primary" disabled={blocked} onClick={() => onPick(card?.id ?? null)}>Pilih ini</button>
        </div>
        {onCancel && <button type="button" className="btn small" onClick={onCancel}>Batal</button>}
      </>
    )}>
      {view.stats && <Meters stats={view.stats} effects={card?.effects} />}
      <SlideIn key={card?.id ?? 'tanpa'} from="kanan" className="flex grow flex-col">
        <FaceCard role={ctx.role} expression={!card ? 'tenang' : blocked ? 'panik' : 'senang'} stacked={cards.length > 1}>
          <CardWords card={card} slot={pemula ? 'ABC'[at] : undefined} votes={votesFor(ctx, CARD, card?.id ?? null)} promises={promises} />
        </FaceCard>
      </SlideIn>
    </Screen>
  );
}

function CardWords({ card, slot, votes, promises }: { card: CardView | null; slot?: string; votes: number; promises: OwnPromise[] }) {
  const other = card ? otherEffects(card.effects) : [];
  return (
    <>
      <h1 className="screen-title card-name" tabIndex={-1}>
        {slot && <span className="slot"><span className="sr-only">Respons </span>{slot}</span>}
        <span>{card?.name ?? 'Tidak memainkan kartu'}</span>
      </h1>
      {card && !card.playable && <p className="card-warning">Belum bisa dipilih. {card.requires ?? 'Syaratnya belum terpenuhi'}.</p>}
      <p className="year-copy">{card?.description ?? 'Timmu tidak memakai kartu tahun ini.'}</p>
      {other.length > 0 && <p className="chips-row">{other.map(e => <EffectChip key={e.stat} effect={e} />)}</p>}
      {!!card?.delayed.length && (
        <p className="chips-row items-center text-xs"><strong>Tahun depan:</strong>{card.delayed.map(e => <EffectChip key={e.stat} effect={e} />)}</p>
      )}
      {card?.note && <p className="year-copy"><strong>{card.note}.</strong></p>}
      {votes > 0 && <p><span className="tag">{votes} suara timmu</span></p>}
      <PromiseNotes promises={promises} />
    </>
  );
}

/** Whether this choice keeps the team's word, in plain words. */
function PromiseNotes({ promises }: { promises: OwnPromise[] }) {
  return promises.map(p => (
    <p key={p.pact.id} className={p.holds ? 'card-promise' : 'card-warning'}>
      {p.holds ? 'Menepati' : 'Mengingkari'} janji ke {ROLE_LABEL[p.partner]}.
    </p>
  ));
}

/** One lever or power as big tiles; a frozen one is explained, not asked. */
function Options({ view, question, answers, onAnswers }: { view: PlayerView; question: LeverQuestion; answers: Answers; onAnswers: (answers: Answers) => void }) {
  const ctx = view.decision!;
  if (question.frozen) {
    return <p className="card">Aturan krisis tahun ini mengunci {question.name.toLowerCase()}. Timmu tidak perlu memilih apa-apa di sini.</p>;
  }
  const values = question.options.map(o => o.value);
  return (
    <fieldset className="tiles">
      <legend className="sr-only">{question.name}</legend>
      {question.options.map(o => {
        const promises = o.blocked ? [] : promisesOn(view.pacts, preview(ctx, { ...answers, [question.field]: o.value }), question.field, values);
        return (
          <OptionTile
            key={String(o.value)}
            name={question.field}
            checked={answers[question.field] === o.value}
            onChange={() => onAnswers({ ...answers, [question.field]: o.value })}
            title={o.label}
            note={<>{o.blocked ? `${o.blocked}.` : o.fx}{promises.map(p => <strong key={p.pact.id} className="block">{p.holds ? 'Menepati' : 'Mengingkari'} janji ke {ROLE_LABEL[p.partner]}.</strong>)}</>}
            disabled={!!o.blocked}
            votes={votesFor(ctx, question.field, o.value)}
          />
        );
      })}
    </fieldset>
  );
}
