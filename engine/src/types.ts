export const ROLES = ['pemerintah', 'bankSentral', 'pengusaha', 'buruh', 'masyarakat'] as const;
export type Role = typeof ROLES[number];

/** Public indicators, all on a 0–10 scale. */
export const INDICATORS = ['harga', 'kerja', 'kas', 'kepercayaan', 'keresahan'] as const;
export type Indicator = typeof INDICATORS[number];

/** Private resources, each visible only to the team that owns it. */
export const PRIVATE_RESOURCES = ['modal', 'solidaritas', 'kredibilitas', 'tabungan'] as const;
export type PrivateResource = typeof PRIVATE_RESOURCES[number];

export type Stat = Indicator | PrivateResource;
export type Stats = Record<Stat, number>;
export type Effects = Partial<Record<Stat, number>>;

export type Tag =
  | 'belanja' | 'bansos' | 'subsidi' | 'infrastruktur' | 'cetakUang'
  | 'investasi' | 'phk' | 'lobi' | 'investigasi' | 'dialog' | 'edukasi'
  | 'rupiah' | 'ekspor'
  /** A wage demand (Mode Pemula's stand-in for the upah lever). */
  | 'upah';

/**
 * Pemula: each crisis offers every team three responses written for it, and nothing else.
 * Lanjutan: a hand of policy cards plus each role's lever and power (the full rules).
 */
export type GameMode = 'pemula' | 'lanjutan';

export interface DelayedEffect {
  inYears: 1 | 2;
  effects: Effects;
}

export interface PolicyCard {
  id: string;
  role: Role;
  name: string;
  description: string;
  effects: Effects;
  delayed?: DelayedEffect[];
  /** Minimum resource levels needed to play the card. */
  requires?: Effects;
  tags: Tag[];
}

export type Lever = 'pajak' | 'bunga' | 'harga' | 'upah' | 'konsumsi';

export type CrisisModifier =
  | { kind: 'scaleTag'; tag: Tag; factor: number }
  | { kind: 'endOfYear'; effects: Effects }
  | { kind: 'freezeLever'; lever: Lever };

export type CrisisCategory = 'pangan' | 'energi' | 'keuangan' | 'ketenagakerjaan' | 'digital' | 'global';

export interface CrisisCard {
  id: string;
  category: CrisisCategory;
  title: string;
  effects: Effects;
  modifier: CrisisModifier;
  ruleText: string;
  /** The situation the country faces, read out when the card opens (GDD, "Anatomi kartu krisis": ≤ 60 words). */
  narrative: string;
  /** One question that starts the Rapat Tim discussion. */
  question: string;
  /** Economic concepts the card exercises, 1–3. */
  concepts: string[];
}

export type Step = -1 | 0 | 1;
export type Konsumsi = 'hemat' | 'biasa' | 'belanja';
export type Upah = 0 | 1 | 2;

export type Decision =
  | { role: 'pemerintah'; cardId: string | null; pajak: Step }
  | { role: 'bankSentral'; cardId: string | null; bunga: Step; tolakCetakUang: boolean }
  | { role: 'pengusaha'; cardId: string | null; hargaNaik: boolean }
  | { role: 'buruh'; cardId: string | null; upah: Upah; mogok: boolean }
  | { role: 'masyarakat'; cardId: string | null; konsumsi: Konsumsi; viral: Role | null };

export type DecisionFor<R extends Role> = Extract<Decision, { role: R }>;
export type YearDecisions = { [R in Role]: DecisionFor<R> };

export type AgendaId =
  | 'pemilu' | 'mercusuar' | 'apbnSehat'
  | 'jangkarHarga' | 'inflasiSasaran' | 'kredibel'
  | 'konglomerat' | 'ekspansi' | 'rajaLobi'
  | 'upahLayak' | 'barisanSolid' | 'kerjaAman'
  | 'dapurNgebul' | 'kerjaSemua' | 'pengawas'
  | 'oknum';

export interface Counters {
  infrastruktur: number;
  investasi: number;
  phk: number;
  cetakUangLolos: number;
  lobiDimainkan: number;
  lobiAman: number;
  lobiDibongkarWarga: number;
  investigasi: number;
  upahNaikTahun: number;
  hargaPernahBahaya: boolean;
  kerjaPernahRendah: boolean;
}

export interface PipelineEntry {
  dueYear: number;
  effects: Effects;
  cause: string;
}

/** One change to one stat, with the reason it happened, for the debrief's causal chain. */
export interface Delta {
  stat: Stat;
  amount: number;
  cause: string;
}

export interface YearLog {
  year: number;
  crisisId: string;
  openingDeltas: Delta[];
  decisions: YearDecisions;
  cancelled: string[];
  deltas: Delta[];
  statsAfter: Stats;
  bungaAfter: number;
  events: string[];
}

export type Collapse = 'bangkrut' | 'lengser' | 'anarki' | 'hiperinflasi';

export interface GameState {
  seed: number;
  rng: number;
  year: number;
  maxYears: number;
  /** Missing on games saved before modes existed: those are Lanjutan. */
  mode?: GameMode;
  stats: Stats;
  bunga: number;
  crisisId: string;
  /** Crises for the remaining years, in order. */
  crisisDeck: string[];
  /** What this year's crisis did when it was revealed. */
  openingDeltas: Delta[];
  hands: Record<Role, string[]>;
  pipeline: PipelineEntry[];
  /** Lanjutan: set when Kas ended a year at 2 or below; Pemerintah spending cards are halved this year. */
  austerity: boolean;
  /** Year of the last lobby that went unnoticed; Masyarakat can still expose it the following year. */
  lobiTersembunyi: number | null;
  counters: Counters;
  agendas: Record<Role, AgendaId>;
  log: YearLog[];
  ended: boolean;
  collapses: Collapse[];
}
