import type { AgendaId, GameMode, GameState, Role } from '../types';

export interface Agenda {
  id: AgendaId;
  role: Role | null;
  name: string;
  description: string;
  /** Where the team stands now, in words a player reads at a glance. */
  status: (state: GameState) => string;
  /** Checked when the game ends. */
  achieved: (state: GameState) => boolean;
  /** Higher is closer to achieving it; used by bots to rank options. */
  progress: (state: GameState) => number;
}

// Left out of Mode Pemula's draw: out of reach without the tax lever (APBN Sehat), or met almost
// automatically by its crisis responses (Ekspansi, Pengawas) — measured with `npm run sim -- --pemula`.
const NOT_IN_PEMULA = new Set<AgendaId>(['apbnSehat', 'ekspansi', 'pengawas']);

// Rewards distance to a "≥ target" threshold, capped once reached.
const atLeast = (value: number, target: number) => Math.min(value, target) - target;
const atMost = (value: number, target: number) => target - Math.max(value, target);

export const AGENDAS: Agenda[] = [
  { id: 'pemilu', role: 'pemerintah', name: 'Tahun Pemilu', description: 'Kepercayaan 9 atau lebih di akhir tahun 5.', status: s => `Kepercayaan sekarang ${s.stats.kepercayaan}, target 9`, achieved: s => s.stats.kepercayaan >= 9, progress: s => atLeast(s.stats.kepercayaan, 9) },
  { id: 'mercusuar', role: 'pemerintah', name: 'Proyek Mercusuar', description: 'Pilih kebijakan membangun (Infrastruktur) 2 kali.', status: s => `Sudah membangun ${s.counters.infrastruktur} dari 2 kali`, achieved: s => s.counters.infrastruktur >= 2, progress: s => 3 * atLeast(s.counters.infrastruktur, 2) },
  { id: 'apbnSehat', role: 'pemerintah', name: 'APBN Sehat', description: 'Kas Negara 8 atau lebih di akhir tahun 5.', status: s => `Kas Negara sekarang ${s.stats.kas}, target 8`, achieved: s => s.stats.kas >= 8, progress: s => atLeast(s.stats.kas, 8) },

  { id: 'jangkarHarga', role: 'bankSentral', name: 'Jangkar Harga', description: 'Harga tidak pernah berakhir di 7 atau lebih.', status: s => s.counters.hargaPernahBahaya ? 'Gagal: Harga pernah berakhir di 7 atau lebih' : `Aman sejauh ini. Harga sekarang ${s.stats.harga}, batasnya 6`, achieved: s => !s.counters.hargaPernahBahaya, progress: s => (s.counters.hargaPernahBahaya ? -10 : 0) + atMost(s.stats.harga, 5) },
  { id: 'inflasiSasaran', role: 'bankSentral', name: 'Inflasi Sesuai Sasaran', description: 'Harga di antara 3 dan 5 di akhir tahun 5.', status: s => `Harga sekarang ${s.stats.harga}, target 3 sampai 5`, achieved: s => s.stats.harga >= 3 && s.stats.harga <= 5, progress: s => -Math.max(0, 3 - s.stats.harga) - Math.max(0, s.stats.harga - 5) },
  { id: 'kredibel', role: 'bankSentral', name: 'Kredibel', description: 'Kredibilitas 5 dan Lapangan Kerja 7 atau lebih di akhir tahun 5.', status: s => `Kredibilitas ${s.stats.kredibilitas}, target 5. Lapangan Kerja ${s.stats.kerja}, target 7`, achieved: s => s.stats.kredibilitas >= 5 && s.stats.kerja >= 7, progress: s => atLeast(s.stats.kredibilitas, 5) + atLeast(s.stats.kerja, 7) },

  { id: 'konglomerat', role: 'pengusaha', name: 'Konglomerat', description: 'Modal 9 atau lebih di akhir tahun 5.', status: s => `Modal sekarang ${s.stats.modal}, target 9`, achieved: s => s.stats.modal >= 9, progress: s => atLeast(s.stats.modal, 9) },
  { id: 'ekspansi', role: 'pengusaha', name: 'Ekspansi', description: 'Mainkan Investasi 2 kali.', status: s => `Sudah investasi ${s.counters.investasi} dari 2 kali`, achieved: s => s.counters.investasi >= 2, progress: s => 3 * atLeast(s.counters.investasi, 2) },
  { id: 'rajaLobi', role: 'pengusaha', name: 'Raja Lobi', description: 'Minimal 1 Lobi berhasil dan tidak pernah terbongkar.', status: s => `Lobi berhasil ${s.counters.lobiAman}, target 1`, achieved: s => s.counters.lobiAman >= 1, progress: s => 3 * atLeast(s.counters.lobiAman, 1) },

  { id: 'upahLayak', role: 'buruh', name: 'Upah Layak', description: 'Upah naik di 3 tahun dan Lapangan Kerja 6 atau lebih di akhir.', status: s => `Upah naik ${s.counters.upahNaikTahun} dari 3 tahun. Lapangan Kerja ${s.stats.kerja}, target 6`, achieved: s => s.counters.upahNaikTahun >= 3 && s.stats.kerja >= 6, progress: s => 2 * atLeast(s.counters.upahNaikTahun, 3) + atLeast(s.stats.kerja, 6) },
  { id: 'barisanSolid', role: 'buruh', name: 'Barisan Solid', description: 'Solidaritas 5 dan Lapangan Kerja 6 atau lebih di akhir tahun 5.', status: s => `Solidaritas ${s.stats.solidaritas}, target 5. Lapangan Kerja ${s.stats.kerja}, target 6`, achieved: s => s.stats.solidaritas >= 5 && s.stats.kerja >= 6, progress: s => atLeast(s.stats.solidaritas, 5) + atLeast(s.stats.kerja, 6) },
  { id: 'kerjaAman', role: 'buruh', name: 'Kerja Aman', description: 'Lapangan Kerja tidak pernah berakhir di 5 atau lebih rendah.', status: s => s.counters.kerjaPernahRendah ? 'Gagal: Lapangan Kerja pernah berakhir di 5 atau lebih rendah' : `Aman sejauh ini. Lapangan Kerja sekarang ${s.stats.kerja}, batasnya 6`, achieved: s => !s.counters.kerjaPernahRendah, progress: s => (s.counters.kerjaPernahRendah ? -10 : 0) + atLeast(s.stats.kerja, 6) },

  { id: 'dapurNgebul', role: 'masyarakat', name: 'Dapur Ngebul', description: 'Harga 4 atau lebih rendah di akhir tahun 5.', status: s => `Harga sekarang ${s.stats.harga}, target 4 atau lebih rendah`, achieved: s => s.stats.harga <= 4, progress: s => atMost(s.stats.harga, 4) },
  { id: 'kerjaSemua', role: 'masyarakat', name: 'Kerja untuk Semua', description: 'Lapangan Kerja 7 atau lebih dan Harga 7 atau lebih rendah di akhir tahun 5.', status: s => `Lapangan Kerja ${s.stats.kerja}, target 7. Harga ${s.stats.harga}, batasnya 7`, achieved: s => s.stats.kerja >= 7 && s.stats.harga <= 7, progress: s => atLeast(s.stats.kerja, 7) + atMost(s.stats.harga, 7) },
  { id: 'pengawas', role: 'masyarakat', name: 'Pengawas', description: 'Mainkan Investigasi Warga 2 kali, atau bongkar 1 Lobi.', status: s => `Investigasi ${s.counters.investigasi} dari 2 kali. Lobi terbongkar ${s.counters.lobiDibongkarWarga}`, achieved: s => s.counters.investigasi >= 2 || s.counters.lobiDibongkarWarga >= 1, progress: s => 10 * Math.min(s.counters.lobiDibongkarWarga, 1) + 3 * Math.min(s.counters.investigasi, 2) },

  { id: 'oknum', role: null, name: 'Oknum', description: 'Negara kolaps sebelum permainan berakhir, tanpa ketahuan.', status: () => 'Berhasil kalau negara kolaps dan timmu tidak ketahuan', achieved: s => s.collapses.length > 0, progress: () => 0 },
];

export const AGENDAS_BY_ID: ReadonlyMap<AgendaId, Agenda> = new Map(AGENDAS.map(agenda => [agenda.id, agenda]));

export function agendasForRole(role: Role, mode: GameMode = 'lanjutan'): Agenda[] {
  return AGENDAS.filter(agenda => agenda.role === role && (mode === 'lanjutan' || !NOT_IN_PEMULA.has(agenda.id)));
}

export function getAgenda(id: AgendaId): Agenda {
  const agenda = AGENDAS_BY_ID.get(id);
  if (!agenda) throw new Error(`Unknown agenda: ${id}`);
  return agenda;
}
