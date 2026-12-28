/** Skis and snowboard as numbers (pure). They run on the same snow; what differs is how they hold, turn and sink in. */
export const GEAR_IDS = ['ski', 'board'] as const;
export type GearId = (typeof GEAR_IDS)[number];

export interface Gear {
  readonly id: GearId;
  /** How quickly the edge follows the stick, 1/s: skis change at once, a board swings over. */
  readonly edge: number;
  /** Tightest bend at low speed, rad/s. */
  readonly turn: number;
  /** Sideways hold on piste, powder and ice: the greatest cornering, in g. */
  readonly grip: { readonly piste: number; readonly powder: number; readonly ice: number };
  /** Extra braking in powder, 1/s: narrow skis sink in, a board floats. */
  readonly sink: number;
  /** Air drag standing and crouching, 1/m. */
  readonly drag: number;
  readonly tuck: number;
  /** Speed up to which it pushes itself along on flat snow, m/s: skating on skis, one foot off the board. */
  readonly push: number;
  /** Take-off speed of a jump, m/s. */
  readonly pop: number;
}
export const GEAR: Readonly<Record<GearId, Gear>> = {
  ski: { id: 'ski', edge: 11, turn: 2.5, grip: { piste: 1.35, powder: 0.95, ice: 0.62 }, sink: 0.085, drag: 0.0046, tuck: 0.003, push: 10, pop: 3.4 },
  board: { id: 'board', edge: 5.5, turn: 2, grip: { piste: 1.2, powder: 1.25, ice: 0.4 }, sink: 0.022, drag: 0.0047, tuck: 0.0034, push: 8, pop: 4.7 }
};
