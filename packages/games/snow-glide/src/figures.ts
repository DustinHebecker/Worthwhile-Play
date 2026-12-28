/** The figures as data: small round snow folk, told apart by their outline from behind, not by colour alone. */
export const FIGURE_IDS = ['pomm', 'zipf', 'lapp', 'zott'] as const;
export type FigureId = (typeof FIGURE_IDS)[number];
export interface FigureSpec {
  readonly id: FigureId;
  /** Body: half width and height in m; always wider than high above the hips. */
  readonly wide: number;
  readonly high: number;
  readonly fur: number;
  readonly scarf: number;
  readonly wing: number;
  readonly top: 'bobble' | 'tip' | 'flaps' | 'tufts';
}
export const FIGURES: Readonly<Record<FigureId, FigureSpec>> = {
  pomm: { id: 'pomm', wide: 0.56, high: 0.98, fur: 0xe8743b, scarf: 0x2b4a7a, wing: 0xe8743b, top: 'bobble' },
  zipf: { id: 'zipf', wide: 0.5, high: 1.02, fur: 0x3fa39a, scarf: 0xf2c14e, wing: 0x3fa39a, top: 'tip' },
  lapp: { id: 'lapp', wide: 0.6, high: 0.9, fur: 0x7e6bb8, scarf: 0xf3ead8, wing: 0x7e6bb8, top: 'flaps' },
  zott: { id: 'zott', wide: 0.62, high: 0.94, fur: 0xd9b36a, scarf: 0xb8433a, wing: 0xd9b36a, top: 'tufts' }
};
