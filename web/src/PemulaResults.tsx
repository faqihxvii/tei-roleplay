import { ROLE_LABEL } from '../../engine/src/content/roles';
import type { HostView } from '../../room/src/views';
import { endExpression, Portrait } from './art';
import { Confetti } from './Celebrate';
import { lessonText, promiseText, ruinText, winnerLine } from './hostText';
import { m } from './motion';
import { EffectIcon } from './plain/Effects';
import { PlainMeters } from './plain/PlainMeter';
import { upperFirst } from './plain/words';
import { indexFor, scoreParts } from './score';
import { RoleMark, RoleName, roleProps } from './shared';
import { ENDING_LABEL, signed } from './text';

/** Points as a part of a sum: "+4", "0", "−1". */
const part = (n: number) => (n === 0 ? '0' : signed(n));

/**
 * Pemula's final screen: how the country ended, who won, and every team's points added up from left to
 * right (mission, country, promises), so the class sees why. The missions themselves stay secret here;
 * the debrief opens them one by one. On paper (`print`) they are named.
 */
export function PemulaResults({ view, print }: { view: HostView; print: boolean }) {
  const results = view.results!;
  const ranked = [...results.teams].sort((a, b) => b.score - a.score);
  const top = ranked[0]?.score ?? 0;
  const fell = results.ending === 'kolaps';
  // Nobody has points after a collapse, unless an Oknum got what it wanted.
  const anyPoints = ranked.some(t => t.score !== 0);
  return (
    <section className={`results plain${fell && !anyPoints ? ' fallen' : ''}`}>
      {results.ending === 'sejahtera' && !print && <Confetti />}
      <div className={`ending ${results.ending}`}>
        <h1>{fell ? 'Negara runtuh' : ENDING_LABEL[results.ending]}</h1>
        {fell
          ? <p>{upperFirst(ruinText(results.collapses))} di tahun {results.timeline.at(-1)!.year}. {anyPoints ? 'Tim lain dapat 0 poin.' : 'Semua tim dapat 0 poin, juga yang misinya tercapai.'}</p>
          : <p>Angka negara {results.index}/10: {results.oknum ? 'tim selain Oknum' : 'semua tim'} {part(view.points.bonus[results.ending])}.{results.ending !== 'sejahtera' && ` Sejahtera mulai ${indexFor('sejahtera')}.`}</p>}
        <p className="ending-winner">{winnerLine(ranked, fell)}</p>
        {fell && <p>{lessonText(results.collapses)}</p>}
        {results.oknum && <p className="ending-oknum">Oknum: {ROLE_LABEL[results.oknum.role]}. Tugasnya meruntuhkan negara.</p>}
      </div>
      {anyPoints && (
        <table className="points-table">
          <caption className="sr-only">Poin tiap tim: misi ditambah negara ditambah janji</caption>
          <thead>
            <tr><th scope="col">Tim</th><th scope="col">Misi</th><th scope="col">Negara</th><th scope="col">Janji</th><th scope="col">Poin</th></tr>
          </thead>
          <tbody>
            {ranked.map((t, i) => {
              const parts = scoreParts(t, results, view.points);
              return (
                <m.tr key={t.role} className={t.score === top ? 'top' : ''} {...roleProps(t.role)}
                  initial={print ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: print ? 0 : (ranked.length - 1 - i) * 0.12, duration: print ? 0 : 0.2 }}>
                  <th scope="row">
                    <span className="points-team">
                      <Portrait role={t.role} expression={endExpression(t, fell, top)} fallback={<RoleMark role={t.role} small />} />
                      {ROLE_LABEL[t.role]}
                    </span>
                  </th>
                  <td>
                    <span className="points-part"><EffectIcon kind={parts.misi ? 'baik' : 'buruk'} />{part(parts.misi)}</span>
                    <small>{print ? `${t.agendaName}: ` : ''}{parts.misi ? 'tercapai' : t.achieved ? 'hangus' : 'gagal'}</small>
                  </td>
                  <td>{part(parts.negara)}</td>
                  <td>{part(parts.janji)}<small>{promiseText(t)}</small></td>
                  <td className="points-total">{t.score < 0 ? signed(t.score) : t.score}</td>
                </m.tr>
              );
            })}
          </tbody>
        </table>
      )}
      {fell && !anyPoints && <div className="card fallen-meters"><PlainMeters wide stats={results.timeline.at(-1)!.stats} from={results.timeline.at(-2)?.stats} /></div>}
      {view.debrief && view.debrief.titles.length > 0 && (
        <ul className="titles">
          {view.debrief.titles.map(t => (
            <li key={t.title} className="card" {...roleProps(t.role)}>
              <h2 className="card-title">{t.title}</h2>
              <span className="titles-who"><RoleName role={t.role} />{fell && !results.teams.some(team => team.role === t.role && team.score > 0) && <small>tanpa poin</small>}</span>
              {(print || !fell) && <p className="titles-why">{t.reason}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
