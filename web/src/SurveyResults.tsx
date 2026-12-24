import { ROLES } from '../../engine/src/types';
import type { HostView } from '../../room/src/views';
import { Portrait } from './art';

// The survey on the main screen and in the console (phones: Survey.tsx).

/** Main screen: a thank-you and the count. Scores stay in the console so the room is not swayed. */
export function ClosingSection({ view }: { view: HostView }) {
  const survey = view.survey;
  return (
    <section className="closing">
      <div className="cast-row" aria-hidden="true">{ROLES.map(role => <Portrait key={role} role={role} expression="senang" className="cast-face" />)}</div>
      <h1>Terima kasih sudah memerintah negara ini!</h1>
      <p className="chapter-hint">Isi survei singkat di HP: tiga pertanyaan, tanpa nama.</p>
      {survey && <p className="count"><strong>{survey.n}</strong> dari {survey.eligible} pemain sudah mengisi</p>}
    </section>
  );
}

/** Console: means, the spread per question, and the comments. */
export function SurveyResults({ view }: { view: HostView }) {
  const survey = view.survey;
  if (!survey) return <p className="text-muted text-xs">Survei terbuka ketika debrief sampai di bagian Penutup.</p>;
  const labels: Record<string, string> = { seru: 'Keseruan', jelas: 'Kejelasan aturan', belajar: 'Membantu memahami' };
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted text-xs">{survey.n} dari {survey.eligible} pemain menjawab. Target GDD: keseruan rata-rata minimal 4.</p>
      <table className="data-table small survey-table">
        <thead><tr><th scope="col">Pertanyaan</th><th scope="col">Rata-rata</th><th scope="col">1</th><th scope="col">2</th><th scope="col">3</th><th scope="col">4</th><th scope="col">5</th></tr></thead>
        <tbody>
          {(Object.keys(survey.means) as (keyof typeof survey.means)[]).map(id => (
            <tr key={id}>
              <th scope="row">{labels[id]}</th>
              <td className={id === 'seru' && survey.means[id] !== null ? (survey.means[id]! >= 4 ? 'text-success' : 'text-danger') : ''}>{survey.means[id] ?? '–'}</td>
              {survey.dist[id].map((count, i) => <td key={i}>{count}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {survey.comments.length > 0 && (
        <details>
          <summary>{survey.comments.length} komentar</summary>
          <ul className="list mt-2 flex flex-col gap-1.5">{survey.comments.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </details>
      )}
    </div>
  );
}
