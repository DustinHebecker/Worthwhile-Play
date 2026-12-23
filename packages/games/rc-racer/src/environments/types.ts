import type { SurfaceId, TrackDef } from '../track';

/** A render-only prop (low-poly primitive). Position = centre of its footprint (x, y) in metres; `z` = base height. */
export interface Prop {
  readonly shape: 'box' | 'cylinder' | 'sphere' | 'cone';
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  /** Footprint size along x and y (standing cylinder, cone, sphere: diameter in `w`), height. */
  readonly w: number;
  readonly d: number;
  readonly h: number;
  readonly colour: number;
  /** A lying cylinder along the x or y axis (wheels, pipes, rolls): its diameter is `h`. */
  readonly axis?: 'x' | 'y';
  /** Rotation about the vertical axis, radians. */
  readonly rot?: number;
}

/** An environment: one or more tracks plus everything around them (data; no code per environment). */
export interface Environment {
  readonly id: string;
  readonly tracks: readonly TrackDef[];
  /** Room or area extent: [0, w] × [0, d] metres, wall height h (0 = open air). */
  readonly area: { readonly w: number; readonly d: number; readonly h: number };
  readonly colours: {
    readonly sky: number;
    readonly ground: number;
    readonly wall: number;
    readonly barrier: number;
    readonly road: number;
    /** Narrowings and ramps. */
    readonly block?: number;
    readonly surfaces: Readonly<Partial<Record<SurfaceId, number>>>;
  };
  readonly props: readonly Prop[];
}
