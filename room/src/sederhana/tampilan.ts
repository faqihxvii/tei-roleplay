import { BUTUH, jumlahIngkar, KOMPUTER_LICIN, nasibKoin, NYAWA_AWAL, TAHUN_AKHIR, TARGET_KOIN, type HasilTahun, type Pilihan } from '../../../engine/src/sederhana/aturan';
import { dilema } from '../../../engine/src/sederhana/krisis';
import { ROLES, type Role } from '../../../engine/src/types';
import type { FaseSederhana, LangkahSederhana, RuangSederhana } from './ruang';

// What each screen may see. Votes stay secret: the projector learns only that a team has voted, and a
// phone sees its own team's votes, until the reveal.

export interface TimView {
  role: Role;
  komputer: boolean;
  /** A computer team that sometimes breaks its promise. */
  licin: boolean;
  koin: number;
  ingkar: number;
  janji: Pilihan | null;
  sudahMemilih: boolean;
}

interface Umum {
  jenis: 'sederhana';
  code: string;
  phase: FaseSederhana;
  step: LangkahSederhana | null;
  tahun: number;
  tahunAkhir: number;
  target: number;
  nyawa: number;
  nyawaAwal: number;
  butuh: number;
  phaseEndsAt: number | null;
  pausedMs: number | null;
  tim: TimView[];
  krisis: { id: string; judul: string; cerita: string } | null;
  /** The year just revealed. */
  hasil: (HasilTahun & { kalimat: string; cuitan: { nama: string; isi: string }; aksi: Record<Role, string> }) | null;
  akhir: { runtuh: boolean; pemenang: Role[]; nasib: ReturnType<typeof nasibKoin>; tahun: { tahun: number; judul: string; teratasi: boolean; pilihan: Record<Role, Pilihan> }[] } | null;
}

export interface HostSederhana extends Umum {
  players: { id: string; nickname: string; role: Role | null; connected: boolean }[];
}

export interface PemainSederhana extends Umum {
  aku: { id: string; nickname: string };
  timku: {
    role: Role;
    anggota: { nickname: string; aku: boolean; suara: Pilihan | null }[];
    suaraku: Pilihan | null;
    opsi: { bantu: string; untung: string } | null;
  } | null;
}

function umum(room: RuangSederhana): Umum {
  const s = room.state;
  const game = s.game;
  const terbuka = s.step === 'hasil' || s.phase === 'selesai';
  const last = terbuka ? game?.riwayat.at(-1) ?? null : null;
  const tahun = last?.tahun ?? game?.tahun ?? 1;
  const kartu = game ? dilema(game.dek[tahun - 1]!) : null;
  const ingkar = game ? jumlahIngkar(game) : null;
  return {
    jenis: 'sederhana', code: s.code, phase: s.phase, step: s.step, tahun, tahunAkhir: TAHUN_AKHIR, target: TARGET_KOIN,
    nyawa: game?.nyawa ?? NYAWA_AWAL, nyawaAwal: NYAWA_AWAL, butuh: BUTUH[tahun - 1]!, phaseEndsAt: s.phaseEndsAt, pausedMs: s.pausedMs,
    tim: ROLES.map(role => ({
      role, komputer: room.isKomputer(role), licin: room.isKomputer(role) && KOMPUTER_LICIN.includes(role), koin: game?.koin[role] ?? 0, ingkar: ingkar?.[role] ?? 0,
      janji: s.janji[role] ?? null, sudahMemilih: s.step === 'pilih' && room.sudahMemilih(role),
    })),
    krisis: kartu && { id: kartu.id, judul: kartu.judul, cerita: kartu.cerita },
    hasil: last && kartu && {
      ...last,
      kalimat: last.teratasi ? kartu.teratasi : kartu.gagal,
      cuitan: last.teratasi ? kartu.cuitan.teratasi : kartu.cuitan.gagal,
      aksi: Object.fromEntries(ROLES.map(r => [r, kartu.opsi[r][last.pilihan[r]]])) as Record<Role, string>,
    },
    akhir: s.phase === 'selesai' && game ? {
      runtuh: room.hasilAkhir().runtuh, pemenang: room.hasilAkhir().pemenang, nasib: nasibKoin(game),
      tahun: game.riwayat.map(h => ({ tahun: h.tahun, judul: dilema(h.krisisId).judul, teratasi: h.teratasi, pilihan: h.pilihan })),
    } : null,
  };
}

export function tampilanHost(room: RuangSederhana): HostSederhana {
  return { ...umum(room), players: room.state.players.map(p => ({ id: p.id, nickname: p.nickname, role: p.role, connected: p.connections > 0 })) };
}

export function tampilanPemain(room: RuangSederhana, playerId: string): PemainSederhana {
  const me = room.player(playerId);
  const { suara, game, phase } = room.state;
  const view = umum(room);
  return {
    ...view,
    aku: { id: me.id, nickname: me.nickname },
    timku: me.role && {
      role: me.role,
      anggota: room.members(me.role).map(p => ({ nickname: p.nickname, aku: p.id === me.id, suara: suara[p.id]?.pilihan ?? null })),
      suaraku: suara[me.id]?.pilihan ?? null,
      opsi: game && phase === 'tahun' ? dilema(view.krisis!.id).opsi[me.role] : null,
    },
  };
}
