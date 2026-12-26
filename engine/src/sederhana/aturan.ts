import { Rng } from '../rng';
import { ROLES, type Role } from '../types';

// Mode Sederhana: one dilemma, five times. Each year a crisis needs a number of teams to help. Every
// team secretly either helps (no coin) or takes a profit (one coin, but only if enough others helped).
// Too few helpers: nobody gets a coin and the country loses a life. The goal is absolute, two coins
// before the lives run out, so every team can win together and no choice is always the right one.

export type Pilihan = 'bantu' | 'untung';
export const PILIHAN: readonly Pilihan[] = ['bantu', 'untung'];

export const TARGET_KOIN = 2;
export const NYAWA_AWAL = 3;
/** Teams that must help, per year. The places left over add up to exactly two coins for each of five teams. */
export const BUTUH = [2, 3, 3, 3, 4] as const;
export const TAHUN_AKHIR = BUTUH.length;

export type PerTim<T> = Record<Role, T>;
export const perTim = <T>(value: (role: Role) => T): PerTim<T> => Object.fromEntries(ROLES.map(r => [r, value(r)])) as PerTim<T>;

export interface HasilTahun {
  tahun: number;
  krisisId: string;
  butuh: number;
  janji: Partial<PerTim<Pilihan>>;
  pilihan: PerTim<Pilihan>;
  pembantu: number;
  teratasi: boolean;
  /** Teams that earned a coin this year. */
  dapatKoin: Role[];
  /** Teams that promised to help and took a profit instead. */
  ingkar: Role[];
  /** After this year. */
  koin: PerTim<number>;
  nyawa: number;
}

export interface Permainan {
  /** Crisis ids, one per year. */
  dek: string[];
  tahun: number;
  nyawa: number;
  koin: PerTim<number>;
  riwayat: HasilTahun[];
  selesai: boolean;
}

export function mulai(seed: number, krisisIds: readonly string[]): Permainan {
  return {
    dek: new Rng(seed >>> 0).shuffle(krisisIds).slice(0, TAHUN_AKHIR),
    tahun: 1,
    nyawa: NYAWA_AWAL,
    koin: perTim(() => 0),
    riwayat: [],
    selesai: false,
  };
}

/** Plays the current year. The game moves to the next year, or ends after the last one or the last life. */
export function mainkanTahun(p: Permainan, pilihan: PerTim<Pilihan>, janji: Partial<PerTim<Pilihan>>): Permainan {
  if (p.selesai) throw new Error('Permainan sudah selesai');
  const butuh = BUTUH[p.tahun - 1]!;
  const pembantu = ROLES.filter(r => pilihan[r] === 'bantu').length;
  const teratasi = pembantu >= butuh;
  const dapatKoin = teratasi ? ROLES.filter(r => pilihan[r] === 'untung') : [];
  const koin = perTim(r => p.koin[r] + (dapatKoin.includes(r) ? 1 : 0));
  const nyawa = p.nyawa - (teratasi ? 0 : 1);
  const hasil: HasilTahun = {
    tahun: p.tahun, krisisId: p.dek[p.tahun - 1]!, butuh, janji: { ...janji }, pilihan: { ...pilihan }, pembantu, teratasi, dapatKoin,
    ingkar: ROLES.filter(r => janji[r] === 'bantu' && pilihan[r] === 'untung'), koin, nyawa,
  };
  const selesai = nyawa === 0 || p.tahun === TAHUN_AKHIR;
  return { ...p, koin, nyawa, riwayat: [...p.riwayat, hasil], selesai, tahun: selesai ? p.tahun : p.tahun + 1 };
}

export const runtuh = (p: Permainan) => p.nyawa === 0;

/** Teams that reached the target in a country that still stands. */
export const pemenang = (p: Permainan): Role[] => (p.selesai && !runtuh(p) ? ROLES.filter(r => p.koin[r] >= TARGET_KOIN) : []);

/** Broken promises to help, per team, over the game so far. */
export const jumlahIngkar = (p: Permainan): PerTim<number> => perTim(r => p.riwayat.filter(h => h.ingkar.includes(r)).length);

/** What became of the coins the years offered: taken, lost with a failed crisis, left lying, or never reached. */
export function nasibKoin(p: Permainan) {
  const jatah = BUTUH.map(k => ROLES.length - k);
  const n = { total: 0, diambil: 0, gagal: 0, sisa: 0, takSempat: 0 };
  jatah.forEach((k, i) => {
    const h = p.riwayat[i];
    n.total += k;
    if (!h) n.takSempat += k;
    else if (!h.teratasi) n.gagal += k;
    else { n.diambil += h.dapatKoin.length; n.sisa += k - h.dapatKoin.length; }
  });
  return n;
}

/** Computer teams that sometimes break a promise to help; the other three never do. Every screen says which is which. */
export const KOMPUTER_LICIN: readonly Role[] = ['pemerintah', 'pengusaha'];
export const PELUANG_INGKAR = 0.2;

/**
 * What the teams nobody plays promise and do. The free places go to the teams that broke the fewest
 * promises, then to those with the fewest coins, so a player who lies waits longer for a turn. A sly
 * team that still needs a coin may take one after promising to help: without that, a player among
 * computers could trust every word and never lose.
 */
export function komputer(p: Permainan, rng: Rng): { janji: PerTim<Pilihan>; pilihan: PerTim<Pilihan> } {
  const ingkar = jumlahIngkar(p);
  const urut = rng.shuffle(ROLES).sort((a, b) => ingkar[a] - ingkar[b] || p.koin[a] - p.koin[b]).filter(r => p.koin[r] < TARGET_KOIN);
  const bebas = urut.slice(0, ROLES.length - BUTUH[p.tahun - 1]!);
  const janji = perTim<Pilihan>(r => (bebas.includes(r) ? 'untung' : 'bantu'));
  const pilihan = perTim<Pilihan>(r => {
    const tergoda = rng.next() < PELUANG_INGKAR;
    return tergoda && KOMPUTER_LICIN.includes(r) && p.koin[r] < TARGET_KOIN ? 'untung' : janji[r];
  });
  return { janji, pilihan };
}
