import type { YearStep } from '../../../../room/src/room';

/**
 * Year 0 coaching: what each step is for, in a sentence or two (main screen: hostText.ts).
 * The GDD wants no walls of tutorial text, so each line explains only the step on screen.
 */
const PRACTICE_COACH: Record<YearStep, { phone: string; spokesperson?: string }> = {
  krisis: {
    phone: 'Baca krisisnya. Rahasia timmu ada di tombol kanan atas.',
  },
  rapat: {
    phone: 'Lihat kartu satu per satu, pilih satu, lalu jawab pertanyaan timmu.',
  },
  lobi: {
    phone: 'Bantu Jubir menawar. Tawaran dikirim dan dijawab lewat HP Jubir.',
    spokesperson: 'Kamu Jubir. Pilih satu tim, lalu kirim satu tawaran.',
  },
  pengesahan: {
    phone: 'Tunggu Jubir mengesahkan. Pilihanmu tetap dihitung.',
    spokesperson: 'Tahan tombol SAH sampai penuh. Kalau dilepas di tengah, tidak terjadi apa-apa.',
  },
  pengungkapan: {
    phone: 'Lihat layar depan. Hasil timmu muncul di sini juga.',
  },
  koran: {
    phone: 'Hampir selesai. Tahun 1 nanti mulai dari awal lagi.',
  },
};

/** Pemula's own words where the rules differ: three responses instead of cards and levers. */
const PEMULA_COACH: Partial<Record<YearStep, { phone: string; spokesperson?: string }>> = {
  rapat: {
    phone: 'Lihat tiga kartu satu per satu, lalu tekan Pilih ini.',
  },
};

export function coachFor(step: YearStep, pemula: boolean) {
  return (pemula && PEMULA_COACH[step]) || PRACTICE_COACH[step];
}
