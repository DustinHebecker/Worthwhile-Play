import type { Look } from '../gfx/textures';
import type { SurfaceId, TrackDef } from '../track';

/** Basic shapes, and things made of several (their size is the footprint `w` × `d` and the height `h` like everywhere). */
export const PROP_SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'tree', 'bush', 'flower', 'maize', 'wheel', 'window', 'books', 'duck', 'gear', 'pylon', 'barrel', 'bale', 'heap', 'brick', 'pile', 'carton', 'teddy', 'pencil', 'bottle', 'roll', 'towel', 'pot', 'sack', 'case', 'pumpkin'] as const;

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

/** One kind of thing that stands in rows along the road; many of them mixed make its border. `w` runs along the road. */
export interface BorderItem extends Omit<Prop, 'x' | 'y' | 'z' | 'rot' | 'colour'> {
  readonly colours: readonly number[];
  /** How often it is taken, relative to the others. */
  readonly often: number;
}

/** What carries the road where it leaves the ground: piles of books, a board on supports, or a prop of its own (a table top). */
export type Carrier = 'books' | 'board' | 'none';

/** A track laid out with what lies around in the place, instead of a race track with barriers (drawn only; the driving data is in the track). */
export interface Makeshift {
  readonly border: readonly BorderItem[];
  /** Carriers between two centreline samples; a road above the ground without an entry is carried by a board. */
  readonly raised?: readonly { readonly from: number; readonly to: number; readonly by: Carrier }[];
  /** What the jump ramps are made of. */
  readonly ramp?: Exclude<Carrier, 'none'>;
  readonly board?: { readonly look: Look; readonly colour: number };
  /** What stands on each of the track's obstacles, in their order; positions relative to the obstacle's centre. */
  readonly obstacles?: readonly (readonly Prop[])[];
  /** Things the road runs under: they turn into glass while they hide the car. `clearance` is the height of their underside, m. */
  readonly covers?: readonly { readonly rect: readonly [number, number, number, number]; readonly clearance: number; readonly props: readonly Prop[] }[];
  /** The two posts that hold the string of pennants over the start. */
  readonly post: Omit<Prop, 'x' | 'y'>;
  readonly pennants: readonly number[];
  /** Is the way worn into the ground (drawn in the road's look)? Otherwise it runs over the bare floor of the place. */
  readonly worn?: boolean;
  /** Tape or chalk on the ground: arrows and the start line. */
  readonly mark: number;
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
  readonly makeshift?: Makeshift;
}
