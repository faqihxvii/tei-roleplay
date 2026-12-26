import { Rng } from '../../../engine/src/rng';
import { jumlahIngkar, komputer, mainkanTahun, mulai, pemenang, perTim, runtuh, type Permainan, type PerTim, type Pilihan } from '../../../engine/src/sederhana/aturan';
import { DILEMA_IDS } from '../../../engine/src/sederhana/krisis';
import { ROLES, type Role } from '../../../engine/src/types';
import { ADD_TIME_MS, cleanNickname, MAX_PLAYERS, RoomError, type AssignMode, type Player } from '../room';

// The authoritative room of Mode Sederhana. Same players, tokens and clock as Room, but a year is only
// three steps: talk and promise in the open, choose in secret, reveal together.

export type FaseSederhana = 'gabung' | 'aturan' | 'tahun' | 'selesai';
export type LangkahSederhana = 'janji' | 'pilih' | 'hasil';

export const LANGKAH_MS: Partial<Record<LangkahSederhana, number>> = { janji: 120_000, pilih: 45_000 };

export interface SnapshotSederhana {
  /** Tells the two kinds of saved room apart; rooms of the full game have none. */
  jenis: 'sederhana';
  code: string;
  hostToken: string;
  createdAt: number;
  updatedAt: number;
  phase: FaseSederhana;
  step: LangkahSederhana | null;
  seed: number;
  players: Player[];
  phaseEndsAt: number | null;
  pausedMs: number | null;
  game: Permainan | null;
  /** This year's public promises, one per team; the last tap in the team counts. */
  janji: Partial<PerTim<Pilihan>>;
  /** This year's secret votes per player id, with the order they came in (it breaks ties). */
  suara: Record<string, { pilihan: Pilihan; seq: number }>;
  seq: number;
  /** What the teams without players do this year. */
  komputer: PerTim<Pilihan> | null;
}

export class RuangSederhana {
  private constructor(private s: SnapshotSederhana) {}

  static create(init: { code: string; hostToken: string; seed: number; now: number }): RuangSederhana {
    return new RuangSederhana({
      jenis: 'sederhana', code: init.code, hostToken: init.hostToken, createdAt: init.now, updatedAt: init.now, phase: 'gabung', step: null, seed: init.seed,
      players: [], phaseEndsAt: null, pausedMs: null, game: null, janji: {}, suara: {}, seq: 0, komputer: null,
    });
  }

  /** Nobody is connected until their socket comes back. */
  static restore(snapshot: SnapshotSederhana): RuangSederhana {
    const s = structuredClone(snapshot);
    for (const player of s.players) player.connections = 0;
    return new RuangSederhana(s);
  }

  snapshot(): SnapshotSederhana { return structuredClone(this.s); }
  get state(): Readonly<SnapshotSederhana> { return this.s; }
  get code() { return this.s.code; }
  get phase() { return this.s.phase; }
  get step() { return this.s.step; }
  get updatedAt() { return this.s.updatedAt; }

  isHost(token: string): boolean { return token === this.s.hostToken; }
  playerByToken(token: string): Player | undefined { return this.s.players.find(p => p.token === token); }

  player(id: string): Player {
    const player = this.s.players.find(p => p.id === id);
    if (!player) throw new RoomError('pemain-tidak-ada');
    return player;
  }

  // ---------- joining and teams ----------

  join(rawNickname: string, ids: { id: string; token: string }, now: number): Player {
    const nickname = cleanNickname(rawNickname);
    if (!nickname) throw new RoomError('nama-kosong');
    if (this.s.players.length >= MAX_PLAYERS) throw new RoomError('ruangan-penuh');
    if (this.s.players.some(p => p.nickname.toLocaleLowerCase('id') === nickname.toLocaleLowerCase('id'))) throw new RoomError('nama-dipakai');
    const player: Player = { id: ids.id, nickname, role: null, token: ids.token, joinedAt: now, connections: 0 };
    this.s.players.push(player);
    // Everyone has a team from the first second; the facilitator can still move them.
    this.placeInSmallestTeam(player);
    this.touch(now);
    return player;
  }

  connect(id: string): void { this.player(id).connections++; }

  disconnect(id: string): void {
    const player = this.s.players.find(p => p.id === id);
    if (player) player.connections = Math.max(0, player.connections - 1);
  }

  kick(id: string, now: number): void {
    this.player(id);
    this.s.players = this.s.players.filter(p => p.id !== id);
    delete this.s.suara[id];
    this.touch(now);
  }

  leave(id: string, now: number): void {
    this.require('gabung');
    this.kick(id, now);
  }

  assign(mode: AssignMode, seed: number, now: number): void {
    this.require('gabung');
    const rng = new Rng(seed >>> 0);
    const order = mode === 'acak' ? rng.shuffle(this.s.players) : this.s.players;
    for (const player of order) player.role = null;
    for (const player of order) this.placeInSmallestTeam(player);
    this.touch(now);
  }

  move(id: string, role: Role | null, now: number): void {
    const player = this.player(id);
    if (player.role !== role) delete this.s.suara[id];
    player.role = role;
    this.touch(now);
  }

  members(role: Role): Player[] {
    return this.s.players.filter(p => p.role === role).sort((a, b) => a.joinedAt - b.joinedAt);
  }

  /** A team without players is played by the computer. */
  isKomputer(role: Role): boolean { return !this.s.players.some(p => p.role === role); }

  // ---------- the game ----------

  mulaiAturan(now: number): void {
    this.require('gabung');
    if (!this.s.players.length) throw new RoomError('belum-ada-pemain');
    for (const player of this.s.players) if (!player.role) this.placeInSmallestTeam(player);
    this.s.phase = 'aturan';
    this.touch(now);
  }

  /** The same class again, with new crises. */
  mainLagi(now: number): void {
    this.require('selesai');
    this.s.seed = (this.s.seed * 31 + 17) >>> 0;
    this.s.game = null;
    this.s.phase = 'aturan';
    this.s.step = null;
    this.touch(now);
  }

  next(now: number): void {
    const s = this.s;
    if (s.phase === 'aturan') {
      s.game = mulai(s.seed, DILEMA_IDS);
      s.phase = 'tahun';
      this.bukaTahun(now);
    } else if (s.phase === 'tahun') {
      if (s.step === 'janji') this.enter('pilih', now);
      else if (s.step === 'pilih') this.bukaHasil(now);
      else if (s.game!.selesai) {
        s.phase = 'selesai';
        s.step = null;
        this.touch(now);
      } else this.bukaTahun(now);
    } else throw new RoomError('fase-salah');
  }

  janji(id: string, pilihan: Pilihan, now: number): void {
    const role = this.timDi(id, 'janji');
    this.s.janji[role] = pilihan;
    this.touch(now);
  }

  /** A vote can still change until the step ends; it ends by itself once every connected player has voted. */
  pilih(id: string, pilihan: Pilihan, now: number): void {
    this.timDi(id, 'pilih');
    this.s.suara[id] = { pilihan, seq: ++this.s.seq };
    this.touch(now);
    if (this.semuaMemilih()) this.bukaHasil(now);
  }

  /** The team's choice: most votes, a tie goes to the side voted for first, and no vote at all means helping. */
  pilihanTim(role: Role): Pilihan {
    if (this.isKomputer(role)) return this.s.komputer?.[role] ?? 'bantu';
    const suara = this.members(role).flatMap(p => this.s.suara[p.id] ?? []).sort((a, b) => a.seq - b.seq);
    const untung = suara.filter(v => v.pilihan === 'untung').length;
    const bantu = suara.length - untung;
    return untung === bantu ? suara[0]?.pilihan ?? 'bantu' : untung > bantu ? 'untung' : 'bantu';
  }

  sudahMemilih(role: Role): boolean {
    return this.isKomputer(role) || this.members(role).some(p => this.s.suara[p.id]);
  }

  hasilAkhir() {
    const game = this.s.game!;
    return { runtuh: runtuh(game), pemenang: pemenang(game), ingkar: jumlahIngkar(game) };
  }

  // ---------- clock ----------

  pause(now: number): void {
    if (this.s.phaseEndsAt === null) throw new RoomError('fase-salah');
    this.s.pausedMs = Math.max(0, this.s.phaseEndsAt - now);
    this.s.phaseEndsAt = null;
    this.touch(now);
  }

  resume(now: number): void {
    if (this.s.pausedMs === null) throw new RoomError('fase-salah');
    this.s.phaseEndsAt = now + this.s.pausedMs;
    this.s.pausedMs = null;
    this.touch(now);
  }

  addTime(now: number): void {
    if (this.s.pausedMs !== null) this.s.pausedMs += ADD_TIME_MS;
    else if (this.s.phaseEndsAt !== null) this.s.phaseEndsAt = Math.max(this.s.phaseEndsAt, now) + ADD_TIME_MS;
    else throw new RoomError('fase-salah');
    this.touch(now);
  }

  tick(now: number): boolean {
    if (this.s.phaseEndsAt === null || this.s.phaseEndsAt > now) return false;
    this.next(now);
    return true;
  }

  // ---------- inside ----------

  private bukaTahun(now: number): void {
    const s = this.s;
    s.suara = {};
    const { janji, pilihan } = komputer(s.game!, new Rng((s.seed + s.game!.tahun * 7919) >>> 0));
    s.komputer = pilihan;
    s.janji = {};
    for (const role of ROLES) if (this.isKomputer(role)) s.janji[role] = janji[role];
    this.enter('janji', now);
  }

  private bukaHasil(now: number): void {
    this.s.game = mainkanTahun(this.s.game!, perTim(r => this.pilihanTim(r)), this.s.janji);
    this.enter('hasil', now);
  }

  private semuaMemilih(): boolean {
    const hadir = this.s.players.filter(p => p.role && p.connections > 0);
    return hadir.length > 0 && hadir.every(p => this.s.suara[p.id]);
  }

  private enter(step: LangkahSederhana, now: number): void {
    this.s.step = step;
    const ms = LANGKAH_MS[step];
    this.s.phaseEndsAt = ms ? now + ms : null;
    this.s.pausedMs = null;
    this.touch(now);
  }

  private timDi(id: string, step: LangkahSederhana): Role {
    const { role } = this.player(id);
    if (!role) throw new RoomError('tanpa-tim');
    if (this.s.step !== step) throw new RoomError('fase-salah');
    return role;
  }

  private placeInSmallestTeam(player: Player): void {
    const size = (r: Role) => this.s.players.filter(p => p.role === r).length;
    player.role = [...ROLES].sort((a, b) => size(a) - size(b))[0]!;
  }

  private require(phase: FaseSederhana): void {
    if (this.s.phase !== phase) throw new RoomError('fase-salah');
  }

  private touch(now: number): void { this.s.updatedAt = now; }
}
