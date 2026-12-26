import type { Pilihan } from '../../../engine/src/sederhana/aturan';

// Small parts shared by the phone and the projector of Mode Sederhana.

export const TUJUAN = 'Kumpulkan 2 koin sebelum nyawa negara habis.';
export const NAMA_PILIHAN: Record<Pilihan, string> = { bantu: 'Bantu negara', untung: 'Ambil untung' };

/** The reveal on the projector: one team at a time, then the scene. Phones wait this long before they tell. */
export const BUKA_MS = 900;
export const JEDA_AWAL_MS = 600;

/** The country's lives; a lost one stays as an outline. */
export function Nyawa({ sisa, dari }: { sisa: number; dari: number }) {
  return (
    <span className="nyawa-row" role="img" aria-label={`Nyawa negara ${sisa} dari ${dari}`}>
      {Array.from({ length: dari }, (_, i) => (
        <svg key={i} viewBox="0 0 24 22" className={i < sisa ? 'on' : ''} aria-hidden="true"><path d="M12 20C4 14 2 10.5 2 7.2 2 1.6 9 .8 12 5.5 15 .8 22 1.6 22 7.2c0 3.3-2 6.800-10 12.8Z" /></svg>
      ))}
    </span>
  );
}

/** A team's coins against the target; coins past it still show. */
export function Koin({ punya, target }: { punya: number; target: number }) {
  return (
    <span className="koin-row" role="img" aria-label={`${punya} dari ${target} koin`}>
      {Array.from({ length: Math.max(target, punya) }, (_, i) => <span key={i} className={`koin${i < punya ? ' on' : ''}`} aria-hidden="true">{i < punya ? 'Rp' : ''}</span>)}
    </span>
  );
}
