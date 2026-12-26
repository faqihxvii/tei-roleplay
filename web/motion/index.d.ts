export type AdeganId = 'krisis' | 'pilih' | 'cukup' | 'kurang' | 'tujuan' | 'teratasi' | 'gagal' | 'runtuh' | 'selamat';

/** The part of Claude Motion's kit that the scenes use. */
export interface Kit {
  stage: HTMLElement;
  W: number;
  H: number;
  h(html: string): Element;
  assets: { url(name: string): string };
  seg(t: number, a: number, b: number): number;
  lerp(a: number, b: number, p: number): number;
  eo(p: number): number;
  ei(p: number): number;
  eio(p: number): number;
}

export function buat(id: AdeganId, kit: Kit): { init(): void; render(t: number): void };
export const DAFTAR: { id: AdeganId; name: string; dur: number; desc: string }[];
export const CARA_MAIN: AdeganId[];
