import { ROLE_BRIEF } from '../../engine/src/content/briefs';
import { ROLE_LABEL } from '../../engine/src/content/roles';
import type { Decision, Lever, Role } from '../../engine/src/types';
import type { DecisionContext } from '../../room/src/views';

// Lanjutan's choices beside the card, one entry per lever or power: the console draws them on one
// form (DecisionForm), the phone asks them one screen at a time.

export interface LeverOption {
  value: string | number | boolean | null;
  label: string;
  /** What it does, in the role card's own words. */
  fx?: string;
  /** Why it cannot be chosen now. */
  blocked?: string;
}

export interface LeverQuestion {
  /** The Decision field it sets, also the key of its votes in the tally. */
  field: string;
  /** Short name for a summary line ("Pajak: Naik"). */
  name: string;
  question: string;
  kind: 'pilihan' | 'kekuatan';
  /** Set when this year's crisis freezes the lever: explain it, do not ask. */
  frozen: boolean;
  options: LeverOption[];
}

const fxOf = (role: Role, name: string) => ROLE_BRIEF[role].lever.options.find(([n]) => n === name)?.[1];

export function leverQuestions(ctx: DecisionContext): LeverQuestion[] {
  if (ctx.mode === 'pemula') return [];
  const lever = (id: Lever, field: string, name: string, question: string, options: LeverOption[]): LeverQuestion =>
    ({ field, name, question, kind: 'pilihan', frozen: ctx.frozen.includes(id), options });
  const power = (field: string, name: string, question: string, options: LeverOption[]): LeverQuestion =>
    ({ field, name, question, kind: 'kekuatan', frozen: false, options });
  switch (ctx.role) {
    case 'pemerintah':
      return [lever('pajak', 'pajak', 'Pajak', 'Pajak tahun ini?', [
        { value: -1, label: 'Turun', fx: fxOf('pemerintah', 'Turun') },
        { value: 0, label: 'Tetap', fx: fxOf('pemerintah', 'Tetap') },
        { value: 1, label: 'Naik', fx: fxOf('pemerintah', 'Naik') },
      ])];
    case 'bankSentral':
      return [
        lever('bunga', 'bunga', 'Suku bunga', `Suku bunga? Sekarang level ${ctx.bunga} dari 5.`, [
          { value: -1, label: 'Turun', fx: fxOf('bankSentral', 'Turun 1'), blocked: ctx.bunga <= 1 ? 'Sudah di level terendah' : undefined },
          { value: 0, label: 'Tahan', fx: fxOf('bankSentral', 'Tahan') },
          { value: 1, label: 'Naik', fx: fxOf('bankSentral', 'Naik 1'), blocked: ctx.bunga >= 5 ? 'Sudah di level tertinggi' : undefined },
        ]),
        power('tolakCetakUang', 'Cetak Uang', 'Kalau Pemerintah mencetak uang?', [
          { value: false, label: 'Ikuti Pemerintah' },
          { value: true, label: 'Tolak Cetak Uang', fx: 'Kalau Pemerintah memainkan Cetak Uang, kartunya batal. Kredibilitas ▲' },
        ]),
      ];
    case 'pengusaha':
      return [lever('harga', 'hargaNaik', 'Harga jual', 'Harga jual tahun ini?', [
        { value: false, label: 'Tahan', fx: fxOf('pengusaha', 'Tahan') },
        { value: true, label: 'Naik', fx: fxOf('pengusaha', 'Naikkan') },
      ])];
    case 'buruh':
      return [
        lever('upah', 'upah', 'Tuntutan upah', 'Tuntutan upah tahun ini?', [
          { value: 0, label: 'Tidak ada', fx: fxOf('buruh', 'Tidak menuntut') },
          { value: 1, label: 'Moderat', fx: fxOf('buruh', 'Moderat') },
          { value: 2, label: 'Tinggi', fx: fxOf('buruh', 'Tinggi') },
        ]),
        power('mogok', 'Mogok', 'Mogok tahun ini?', [
          { value: false, label: 'Tidak mogok' },
          { value: true, label: 'Mogok', fx: 'Kartu Pengusaha tahun ini batal. Kas ▼, Keresahan ▲, Modal Pengusaha ▼▼, Solidaritas −2', blocked: ctx.canMogok ? undefined : 'Butuh Solidaritas minimal 2' },
        ]),
      ];
    case 'masyarakat':
      return [
        lever('konsumsi', 'konsumsi', 'Konsumsi', 'Belanja warga tahun ini?', [
          { value: 'hemat', label: 'Hemat', fx: fxOf('masyarakat', 'Hemat') },
          { value: 'biasa', label: 'Biasa', fx: fxOf('masyarakat', 'Biasa') },
          { value: 'belanja', label: 'Belanja', fx: fxOf('masyarakat', 'Belanja'), blocked: ctx.canBelanja ? undefined : 'Butuh Tabungan minimal 1' },
        ]),
        power('viral', 'Suara Publik', 'Viralkan tim mana?', [
          { value: null, label: 'Tidak memviralkan siapa pun' },
          ...ctx.viralTargets.map(role => ({ value: role, label: `Viralkan ${ROLE_LABEL[role]}`, fx: 'Efek Kepercayaan kartu tim ini jadi dua kali lipat, naik maupun turun.' })),
        ]),
      ];
  }
}

export const leverValue = (decision: Decision, field: string) => (decision as unknown as Record<string, LeverOption['value']>)[field];
export const withLever = (decision: Decision, field: string, value: LeverOption['value']) => ({ ...decision, [field]: value }) as Decision;

/** The chosen option of each lever, for a summary: "Pajak" and "Naik". */
export const leverSummary = (ctx: DecisionContext, decision: Decision) =>
  leverQuestions(ctx).map(q => ({ field: q.field, name: q.name, frozen: q.frozen, label: q.options.find(o => o.value === leverValue(decision, q.field))?.label ?? '' }));

/** How many of the team picked a value: `field` is 'cardId' or a lever's field. */
export const votesFor = (ctx: DecisionContext, field: string, value: unknown) =>
  ctx.tally[field]?.find(v => v.value === value)?.count ?? 0;
