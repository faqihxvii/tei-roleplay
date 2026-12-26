import { getAgenda } from './agendas';
import type { AgendaId, GameMode, GameState, PolicyCard, Stats, Tag } from '../types';

// Mode Pemula's reading of the secret agendas: the mission in everyday words, and its progress number
// by number, so a phone can say "modalmu 5, target 9" and "misimu mundur". Whether a mission counts is
// always agendas.ts; test/missions.test.ts keeps the two in step.

type Counters = GameState['counters'];

export interface MissionGoal {
  /** Mid-sentence, as the team itself says it: "modalmu". */
  name: string;
  value: number;
  /** For a progress bar; null for a limit or a range, which has no "how far along". */
  target: number | null;
  /** On its own: "Modalmu 5, target 9". */
  text: string;
  /** How far the value is from counting; 0 when it does now. */
  gap: number;
  /** Can no longer be reached. */
  lost: boolean;
  /** Checked at every year's end: one year on the wrong side of it and it is lost for good. */
  everyYear?: true;
}

export interface Mission {
  plain: string;
  goals: (stats: Stats, counters: Counters) => MissionGoal[];
}

const upperFirst = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const atLeast = (name: string, value: number, target: number): MissionGoal =>
  ({ name, value, target, text: `${upperFirst(name)} ${value}, target ${target}`, gap: Math.max(0, target - value), lost: false });
/** Something to do a number of times; more than enough still reads as enough. */
const times = (name: string, count: number, target: number) => atLeast(name, Math.min(count, target), target);
const limit = (name: string, value: number, words: string, gap: number): MissionGoal =>
  ({ name, value, target: null, text: `${upperFirst(name)} ${value}, ${words}`, gap: Math.max(0, gap), lost: false });
/** A limit at every year's end. `pernah` is said once it has been crossed, `lost`. */
const everyYear = (name: string, value: number, words: string, gap: number, lost: boolean, pernah: string): MissionGoal => {
  const goal = limit(name, value, gap > 0 ? `tahun ini ${words.replace('minimal', 'harus')}` : words, gap);
  return { ...goal, text: lost ? `Gagal: ${name} pernah ${pernah}` : goal.text, lost, everyYear: true };
};

/** Only the agendas Pemula can deal (agendas.ts, NOT_IN_PEMULA). */
export const MISSIONS: Partial<Record<AgendaId, Mission>> = {
  pemilu: { plain: 'Kepercayaan warga sampai 9 dari 10 di akhir.', goals: s => [atLeast('kepercayaan', s.kepercayaan, 9)] },
  mercusuar: { plain: 'Bangun proyek 2 kali.', goals: (_s, c) => [times('proyek', c.infrastruktur, 2)] },
  jangkarHarga: {
    plain: 'Harga di bawah 7 tiap akhir tahun. Sekali lewat, gagal.',
    goals: (s, c) => [everyYear('harga', s.harga, 'harus di bawah 7', s.harga - 6, c.hargaPernahBahaya, 'sampai 7')],
  },
  inflasiSasaran: { plain: 'Harga 3 sampai 5 di akhir.', goals: s => [limit('harga', s.harga, 'target 3 sampai 5', Math.max(3 - s.harga, s.harga - 5))] },
  kredibel: { plain: 'Nama baik sampai 5 dan lapangan kerja sampai 7 di akhir.', goals: s => [atLeast('nama baikmu', s.kredibilitas, 5), atLeast('lapangan kerja', s.kerja, 7)] },
  konglomerat: { plain: 'Modalmu sampai 9 di akhir.', goals: s => [atLeast('modalmu', s.modal, 9)] },
  rajaLobi: { plain: 'Suap 1 kali tanpa ketahuan.', goals: (_s, c) => [times('suap berhasil', c.lobiAman, 1)] },
  upahLayak: { plain: 'Tuntut upah 3 kali, dan lapangan kerja sampai 6 di akhir.', goals: (s, c) => [times('tuntut upah', c.upahNaikTahun, 3), atLeast('lapangan kerja', s.kerja, 6)] },
  barisanSolid: { plain: 'Kekompakan sampai 5 dan lapangan kerja sampai 6 di akhir.', goals: s => [atLeast('kekompakan timmu', s.solidaritas, 5), atLeast('lapangan kerja', s.kerja, 6)] },
  kerjaAman: {
    plain: 'Lapangan kerja minimal 6 tiap akhir tahun. Sekali kurang, gagal.',
    goals: (s, c) => [everyYear('lapangan kerja', s.kerja, 'minimal 6', 6 - s.kerja, c.kerjaPernahRendah, 'di bawah 6')],
  },
  dapurNgebul: { plain: 'Harga 4 atau kurang di akhir.', goals: s => [limit('harga', s.harga, 'paling tinggi 4', s.harga - 4)] },
  kerjaSemua: { plain: 'Lapangan kerja sampai 7 dan harga paling tinggi 7 di akhir.', goals: s => [atLeast('lapangan kerja', s.kerja, 7), limit('harga', s.harga, 'paling tinggi 7', s.harga - 7)] },
  oknum: { plain: 'Diam-diam buat negara runtuh.', goals: () => [] },
};

/** What a team was after, in the words its phone used all game. */
export const missionText = (agenda: AgendaId, mode: GameMode | undefined) =>
  (mode === 'pemula' ? MISSIONS[agenda]?.plain : undefined) ?? getAgenda(agenda).description;

/** Which counter one play of a card moves, for the missions that count plays. */
const COUNTED: [Tag, 'infrastruktur' | 'upahNaikTahun' | 'lobiAman'][] = [['infrastruktur', 'infrastruktur'], ['upah', 'upahNaikTahun'], ['lobi', 'lobiAman']];

/** The counters after playing a card (`by` 1), or before it was played (`by` −1). */
export function countCard(counters: Counters, card: PolicyCard, by: 1 | -1): Counters {
  const out = { ...counters };
  for (const [tag, counter] of COUNTED) if (card.tags.includes(tag)) out[counter] = Math.max(0, out[counter] + by);
  return out;
}

export interface MissionMove {
  /** Closer, further, moved while it already counts, or lost for good if the year ends here. */
  way: 'maju' | 'mundur' | 'aman' | 'gagal';
  /** "modalmu 5 jadi 4"; "lapangan kerja tetap 5" when standing still is what loses it. */
  text: string;
  /** Set on a bribe: the move only happens if it goes this way. */
  kalau?: 'berhasil' | 'ketahuan';
}

export function missionMoves(before: MissionGoal[], after: MissionGoal[]): MissionMove[] {
  return before.flatMap((goal, i): MissionMove[] => {
    const next = after[i]!;
    const loses = !!next.everyYear && next.gap > 0;
    const still = goal.value === next.value;
    if (goal.lost || (still && !loses)) return [];
    return [{ way: loses ? 'gagal' : next.gap < goal.gap ? 'maju' : next.gap > goal.gap ? 'mundur' : 'aman', text: still ? `${goal.name} tetap ${goal.value}` : `${goal.name} ${goal.value} jadi ${next.value}` }];
  });
}
