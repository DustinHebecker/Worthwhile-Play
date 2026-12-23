import type { Look } from '../gfx/textures';
import type { SurfaceId, TrackDef } from '../track';

/** Basic shapes, and things made of several (their size is the footprint `w` × `d` and the height `h` like everywhere). */
export const PROP_SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'tree', 'bush', 'flower', 'maize', 'wheel', 'window', 'books', 'duck', 'gear', 'pylon', 'barrel', 'bale', 'heap', 'brick'] as const;

/** A render-only prop. Position = centre of its footprint (x, y) in metres; `z` = base height. */
export interface Prop {
  readonly shape: (typeof PROP_SHAPES)[number];
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  /** Footprint size along x and y (standing cylinder, cone, sphere: diameter in `w`), height. */
  readonly w: number;
  readonly d: number;
  readonly h: number;
  readonly colour: number;
  /** What it is made of (default: smooth plastic). */
  readonly look?: Look;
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
  /** Materials of the big areas; surface patches have a natural default each (`SURFACE_LOOK`). */
  readonly looks: {
    readonly ground: Look;
    readonly road: Look;
    readonly wall?: Look;
    readonly barrier: Look;
    readonly block?: Look;
    readonly surfaces?: Readonly<Partial<Record<SurfaceId, Look>>>;
    /** Second colour of the barrier's segments. */
    readonly stripe: number;
  };
  /** Small things strewn over the ground beside the road (drawn only, same places every time). */
  readonly scatter?: readonly { readonly kind: 'grass' | 'stone' | 'leaf' | 'straw' | 'daisy'; readonly count: number; readonly colour: number }[];
  /** What stands around an open-air area. */
  readonly backdrop?: 'trees' | 'houses' | 'fields' | 'site';
  readonly props: readonly Prop[];
}
