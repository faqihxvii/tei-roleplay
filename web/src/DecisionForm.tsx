import type { Decision } from '../../engine/src/types';
import type { CardView, DecisionContext } from '../../room/src/views';
import { signed } from './text';
import { leverQuestions, leverValue, votesFor, withLever, type LeverQuestion } from './levers';

// One form for a team's yearly decision: a policy card plus the role's levers and power. The
// facilitator console fills it in for teams without phones.

function VoteBadge({ count }: { count: number }) {
  if (!count) return null;
  return <span className="votes" aria-label={`${count} suara`}>{count}</span>;
}

function Choice({ ctx, question, value, onChange }: { ctx: DecisionContext; question: LeverQuestion; value: Decision; onChange: (decision: Decision) => void }) {
  const chosen = question.options.find(o => o.value === leverValue(value, question.field));
  return (
    <fieldset className="lever" disabled={question.frozen}>
      <legend>{question.kind === 'kekuatan' ? 'Kekuatan' : 'Pilihan kebijakan'}: {question.name}{question.frozen && <span className="frozen"> · dibekukan krisis tahun ini</span>}</legend>
      <div className="segmented">
        {question.options.map(option => (
          <label key={String(option.value)} className={`seg${option === chosen ? ' on' : ''}${option.blocked ? ' off' : ''}`}>
            <input type="radio" name={question.field} checked={option === chosen} disabled={!!option.blocked} onChange={() => onChange(withLever(value, question.field, option.value))} />
            <span>{option.label}</span>
            <VoteBadge count={votesFor(ctx, question.field, option.value)} />
          </label>
        ))}
      </div>
      {chosen?.fx && <p className="choice-effect" aria-live="polite"><strong>{chosen.label}:</strong> {chosen.fx}</p>}
      {question.options.filter(o => o.blocked).map(o => <p key={o.label} className="choice-effect text-copy">{o.label}: {o.blocked}.</p>)}
    </fieldset>
  );
}

function CardOption({ card, checked, onChange, count, slot, exact = false }: { exact?: boolean; card: CardView | null; checked: boolean; onChange: () => void; count: number; slot?: string }) {
  const unplayable = !!card && !card.playable;
  return (
    <label className={`policy${checked ? ' on' : ''}${unplayable ? ' off' : ''}`}>
      <input type="radio" name="cardId" checked={checked} onChange={onChange} disabled={unplayable} />
      <span className="policy-body">
        <span className="policy-name">{slot && <span className="slot" aria-hidden="true">{slot}</span>}{card ? card.name : 'Tidak memainkan kartu'}<VoteBadge count={count} /></span>
        {card?.description && <span className="policy-desc">{card.description}</span>}
        {card?.gamble && ([['Kalau berhasil', card.gamble.berhasil], ['Kalau ketahuan', card.gamble.ketahuan]] as const).map(([when, effects]) => (
          <span key={when} className="effects">
            <span className="font-semibold">{when}:</span>
            {effects.map(e => <span key={e.stat} className={`effect ${e.good ? 'up' : 'down'}`}>{e.label} {signed(e.amount)}</span>)}
          </span>
        ))}
        {card && !card.gamble && (
          <span className="effects">
            {card.effects.map(e => <span key={e.stat} className={`effect ${e.good ? 'up' : 'down'}`}>{e.label} {exact ? signed(e.amount) : e.arrows}</span>)}
          </span>
        )}
        {card && card.delayed.length > 0 && (
          <span className="effects">
            <span className="font-semibold">Tahun depan:</span>
            {card.delayed.map(e => <span key={e.stat} className={`effect ${e.good ? 'up' : 'down'}`}>{e.label} {exact ? signed(e.amount) : e.arrows}</span>)}
          </span>
        )}
        {card?.note && <span className="policy-note">{card.note}</span>}
        {unplayable && <span className="policy-note warn">{card!.requires ?? 'Belum bisa dimainkan'}</span>}
      </span>
    </label>
  );
}

export function DecisionForm({ ctx, value, onChange }: { ctx: DecisionContext; value: Decision; onChange: (decision: Decision) => void }) {
  // Pemula: the three responses to this crisis are the whole decision.
  const pemula = ctx.mode === 'pemula';
  const pick = (cardId: string | null) => onChange({ ...value, cardId } as Decision);
  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-3">
        <legend>{pemula ? 'Pilih respons timmu' : 'Kartu kebijakan'} <small className="text-muted">(satu)</small></legend>
        {ctx.hand.map((card, i) => (
          <CardOption key={card.id} card={card} exact={pemula} slot={pemula ? 'ABC'[i] : undefined} checked={value.cardId === card.id} onChange={() => pick(card.id)} count={votesFor(ctx, 'cardId', card.id)} />
        ))}
        {!pemula && <CardOption card={null} checked={value.cardId === null} onChange={() => pick(null)} count={votesFor(ctx, 'cardId', null)} />}
      </fieldset>
      {leverQuestions(ctx).map(q => <Choice key={q.field} ctx={ctx} question={q} value={value} onChange={onChange} />)}
    </div>
  );
}
