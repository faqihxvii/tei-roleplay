import type { Indicator } from '../../engine/src/types';
import type { RoomPhase, YearStep } from '../../room/src/room';

export const INDICATOR_LABEL: Record<Indicator, string> = {
  harga: 'Harga',
  kerja: 'Lapangan Kerja',
  kas: 'Kas Negara',
  kepercayaan: 'Kepercayaan',
  keresahan: 'Keresahan',
};

/** One word each, for the narrow columns of the phone's meters. */
export const INDICATOR_SHORT: Record<Indicator, string> = {
  harga: 'Harga',
  kerja: 'Kerja',
  kas: 'Kas',
  kepercayaan: 'Percaya',
  keresahan: 'Resah',
};

export const INDICATOR_ORDER: Indicator[] = ['harga', 'kerja', 'kas', 'kepercayaan', 'keresahan'];

/** Danger zones and collapse points (GDD, "Indikator publik"). Higher is worse for Harga and Keresahan. */
export const ZONES: Record<Indicator, { worseWhen: 'tinggi' | 'rendah'; danger: number; collapse: number | null }> = {
  harga: { worseWhen: 'tinggi', danger: 6, collapse: 10 },
  kerja: { worseWhen: 'rendah', danger: 4, collapse: null },
  kas: { worseWhen: 'rendah', danger: 2, collapse: 0 },
  kepercayaan: { worseWhen: 'rendah', danger: 4, collapse: 0 },
  keresahan: { worseWhen: 'tinggi', danger: 7, collapse: 10 },
};

export function zoneOf(stat: Indicator, value: number): 'aman' | 'bahaya' | 'kolaps' {
  const z = ZONES[stat];
  if (z.collapse !== null && (z.worseWhen === 'tinggi' ? value >= z.collapse : value <= z.collapse)) return 'kolaps';
  return (z.worseWhen === 'tinggi' ? value >= z.danger : value <= z.danger) ? 'bahaya' : 'aman';
}

/** What each indicator measures, in one line a twelve-year-old can read. */
export const INDICATOR_MEANING: Record<Indicator, string> = {
  harga: 'Harga barang kebutuhan',
  kerja: 'Warga yang punya pekerjaan',
  kas: 'Uang yang dimiliki negara',
  kepercayaan: 'Kepercayaan warga pada pemerintah',
  keresahan: 'Kemarahan warga',
};

/** Which end of the bar is good. */
export const goodWhen = (stat: Indicator): 'rendah' | 'tinggi' => (ZONES[stat].worseWhen === 'tinggi' ? 'rendah' : 'tinggi');

export type IndicatorLevel = 'aman' | 'waspada' | 'bahaya' | 'kolaps';

/** The status in one word, for the narrow strip under the projector. */
export const STATUS_WORD: Record<IndicatorLevel, string> = { aman: 'Aman', waspada: 'Waspada', bahaya: 'Bahaya', kolaps: 'KOLAPS' };

/**
 * A bar's status in words: safe, one step from danger, in danger (with the steps left to collapse),
 * or collapsed. The word carries the meaning, so the bar reads without its colours.
 */
export function statusOf(stat: Indicator, value: number): { level: IndicatorLevel; label: string; stepsToDanger: number } {
  const z = ZONES[stat];
  const zone = zoneOf(stat, value);
  const worse = z.worseWhen === 'tinggi' ? 1 : -1;
  const stepsToDanger = Math.max(0, (z.danger - value) * worse);
  if (zone === 'kolaps') return { level: 'kolaps', label: 'KOLAPS', stepsToDanger: 0 };
  if (zone === 'bahaya') {
    const toCollapse = z.collapse === null ? null : (z.collapse - value) * worse;
    return { level: 'bahaya', label: toCollapse === null ? 'Bahaya' : `Bahaya · ${toCollapse} lagi kolaps`, stepsToDanger: 0 };
  }
  if (stepsToDanger === 1) return { level: 'waspada', label: 'Waspada · 1 lagi bahaya', stepsToDanger };
  return { level: 'aman', label: 'Aman', stepsToDanger };
}

/** Whether a change of `amount` in this indicator is good news. */
export const isGood = (stat: Indicator, amount: number) => (ZONES[stat].worseWhen === 'tinggi' ? amount < 0 : amount > 0);

/** A change in words: "naik 1", "turun 2", "tetap". */
export const changeWord = (amount: number) => (amount === 0 ? 'tetap' : `${amount > 0 ? 'naik' : 'turun'} ${Math.abs(amount)}`);

/** Each indicator's change between two boards, for Meters and Board; unmoved ones are 0. */
export const changesBetween = (before: Record<Indicator, number>, after: Record<Indicator, number>) =>
  Object.fromEntries(INDICATOR_ORDER.map(stat => [stat, after[stat] - before[stat]])) as Record<Indicator, number>;

/** The three lines that teach the board (projector briefing and the phone's team sheet). */
export const BOARD_LEGEND = [
  'Panah "baik" menunjuk ujung yang bagus untuk negara.',
  'Kotak bergaris merah (bergaris bawah merah) adalah zona bahaya.',
  'Sampai ujung merah, negara kolaps dan semua tim kalah.',
];

/** The server's first decision line without its "Kartu:" label, for places that show only the choice. */
export const cardLine = (line: string) => line.replace(/^Kartu: /, '');

export const STEP_LABEL: Record<YearStep, string> = {
  krisis: 'Krisis',
  rapat: 'Rapat tim',
  lobi: 'Negosiasi',
  pengesahan: 'Pengesahan',
  pengungkapan: 'Hasil',
  koran: 'Linimasa',
};

/**
 * The colour field a screen stands on (data-phase; values in styles/tokens.css), the same on the phone
 * and the projector. 'muda' is the pink around the year, 'kanvas' the plain page.
 */
export type Phase = 'krisis' | 'rapat' | 'lobi' | 'pengesahan' | 'hasil' | 'muda' | 'kanvas';

export function phaseOf(v: { phase: RoomPhase; step: YearStep | null }): Phase {
  if (v.phase === 'tahun' && v.step) return v.step === 'pengungkapan' || v.step === 'koran' ? 'hasil' : v.step;
  return v.phase === 'gabung' || v.phase === 'tebak' ? 'muda' : 'kanvas';
}

/** The year as players count it: five segments, with the reveal and the Linimasa both "Hasil". */
export const YEAR_RAIL = ['Krisis', 'Rapat tim', 'Negosiasi', 'Pengesahan', 'Hasil'] as const;
const RAIL_INDEX: Record<YearStep, number> = { krisis: 0, rapat: 1, lobi: 2, pengesahan: 3, pengungkapan: 4, koran: 4 };
export const railIndex = (step: YearStep) => RAIL_INDEX[step];

/** A screen's first line: "Rapat tim, tahun 2", or "Rapat tim, latihan" in year 0. */
export const stepTitle = (v: { step: YearStep; year: number; practice: boolean }) =>
  `${YEAR_RAIL[RAIL_INDEX[v.step]]}, ${v.practice ? 'latihan' : `tahun ${v.year}`}`;

/** Where the class is, in a few words: the page title and what a screen reader announces on each change. */
export function whereLabel(v: { phase: RoomPhase; step: YearStep | null; year: number; practice: boolean }): string {
  if (v.phase === 'tahun' && v.step) return `${v.practice ? 'Tahun 0 (latihan)' : `Tahun ${v.year}`} · ${STEP_LABEL[v.step]}`;
  return PHASE_LABEL[v.phase];
}

export const PHASE_LABEL: Record<RoomPhase, string> = {
  gabung: 'Bergabung',
  briefing: 'Briefing peran',
  tahun: 'Tahun',
  tebak: 'Tebak agenda',
  selesai: 'Hasil akhir',
};

export const ENDING_LABEL = {
  kolaps: 'Negara kolaps',
  sejahtera: 'Negara sejahtera',
  bertahan: 'Negara bertahan',
  tertatih: 'Negara tertatih',
} as const;

export const COLLAPSE_LABEL = {
  bangkrut: 'Bangkrut: Kas Negara habis',
  lengser: 'Lengser: Kepercayaan Publik habis',
  anarki: 'Anarki: Keresahan memuncak',
  hiperinflasi: 'Hiperinflasi: Harga tak terkendali',
} as const;

export const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);
