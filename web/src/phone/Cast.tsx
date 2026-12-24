import { ROLES } from '../../../engine/src/types';
import { Portrait } from '../art';

/** The five roles shoulder to shoulder: who is in this country. */
export function Cast() {
  return (
    <figure className="cast" aria-label="Lima peran: Pemerintah, Bank Sentral, Pengusaha, Serikat Buruh, Masyarakat">
      <div className="cast-faces">{ROLES.map(role => <Portrait key={role} role={role} expression="senang" />)}</div>
      <figcaption>Lima peran, satu negara, lima tahun.</figcaption>
    </figure>
  );
}
