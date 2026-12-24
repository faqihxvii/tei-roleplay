import type { YearStep } from '../../room/src/room';

// What the main screen tells the class to do in each step.

/** One sentence on what teams should do now, always on the main screen (GDD, "Onboarding"). */
export const STEP_HINT: Record<YearStep, string> = {
  krisis: 'Baca krisis tahun ini. Apa akibatnya bagi timmu?',
  rapat: 'Pilih satu kartu di HP. Kalau sepakat, Jubir menekan Tim kami selesai.',
  lobi: 'Datangi tim lain dan tawar-menawar: "kami lakukan ini, kalian lakukan itu". Jubir mengajukan lewat HP.',
  pengesahan: 'Jubir menahan tombol SAH untuk mengunci keputusan tim.',
  pengungkapan: 'Semua keputusan dibuka. Lihat siapa menyebabkan apa.',
  koran: 'Harian TEI terbit. Baca juga kata warga tentang tahun ini.',
};

/**
 * Year 0 coaching: what each step is for, in a sentence or two (phones: phone/year/coach.ts).
 * The GDD wants no walls of tutorial text, so each line explains only the step on screen.
 */
const PRACTICE_COACH: Record<YearStep, string> = {
  krisis: 'Setiap tahun dibuka dengan krisis. Angkanya langsung mengubah Papan Negara, dan aturan tahun ini berlaku untuk semua tim.',
  rapat: 'Rapat tim: setiap orang memilih satu kartu dan satu pilihan kebijakan untuk timnya. Panah menunjukkan arah dampak, bukan angka pasti.',
  lobi: 'Negosiasi: berdiri, datangi tim lain, tawar-menawar. Kesepakatan yang disetujui muncul di layar ini.',
  pengesahan: 'Pengesahan: Jubir menahan tombol SAH. Kalau tidak sempat, pilihan suara terbanyak yang dipakai.',
  pengungkapan: 'Semua keputusan dibuka. Setiap perubahan angka punya penyebab dan nama timnya. Tiket kesepakatan yang dilanggar robek.',
  koran: 'Setiap tahun ditutup Harian TEI. Setelah ini permainan sungguhan dimulai dari awal, dan hasil latihan dibuang.',
};

/** Pemula's own words where the rules differ: three responses instead of cards and levers. */
const PEMULA_COACH: Partial<Record<YearStep, string>> = {
  rapat: 'Rapat tim: setiap tim punya tiga pilihan respons untuk krisis ini. Setiap orang memilih satu di HP; akibatnya tertulis di kartunya.',
};

export function coachFor(step: YearStep, pemula: boolean): string {
  return (pemula && PEMULA_COACH[step]) || PRACTICE_COACH[step];
}

export const STEP_HINT_PEMULA: Partial<Record<YearStep, string>> = {
  rapat: 'Pilih A, B, atau C di HP. Kalau sepakat, Jubir menekan Tim kami selesai.',
};
