import type { Look } from '@wp/scene3d/textures';
import type { Pos } from '../plan';
import type { SurfaceId, TrackDef, Vec2 } from '../track';

/** Basic shapes, and things made of several (their size is the footprint `w` × `d` and the height `h` like everywhere). */
export const PROP_SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'tree', 'bush', 'flower', 'maize', 'wheel', 'window', 'books', 'duck', 'gear', 'pylon', 'barrel', 'bale', 'heap', 'brick', 'pile', 'carton', 'teddy', 'pencil', 'bottle', 'roll', 'towel', 'pot', 'sack', 'case', 'pumpkin', 'jersey', 'crawler', 'bucket', 'toilet', 'basin', 'trunk', 'hollow', 'mushroom', 'bin', 'pipe', 'fir', 'rock', 'reeds', 'corn', 'palm', 'fern', 'cow', 'hen', 'fox', 'burrow', 'stubble', 'person', 'sitter', 'worker', 'hammock', 'parrot', 'tub', 'curtain', 'cat'] as const;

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
  /** Its +x end raised by this angle, radians (arms, planks, things that lean); turned about the middle of its underside. */
  readonly pitch?: number;
}

/** One kind of thing that stands in rows along the road; many of them mixed make its border. `w` runs along the road. */
export interface BorderItem extends Omit<Prop, 'x' | 'y' | 'z' | 'rot' | 'colour'> {
  readonly colours: readonly number[];
  /** How often it is taken, relative to the others. */
  readonly often: number;
}

/** What carries the road where it leaves the ground: piles of books, a board on supports, or a prop of its own (a table top). */
export type Carrier = 'books' | 'board' | 'none';

/** What the road runs over on a stretch, drawn from its height: a slab with what is under it. */
export interface Deck {
  readonly from: Pos;
  readonly to: Pos;
  readonly look: Look;
  readonly colour: number;
  /** Posts, piles of books, solid down to the ground, nothing, or a prop that already is the road's surface. */
  readonly under: 'posts' | 'books' | 'solid' | 'none' | 'prop';
  /** How far it reaches beyond the road on each side, m. */
  readonly ledge?: number;
  readonly thick?: number;
  /** Seams every so many samples. */
  readonly panel?: number;
  readonly post?: number;
  readonly postLook?: Look;
  /** A rail in this colour along the sides that are not open, instead of a row of things. */
  readonly rail?: number;
  readonly railLook?: Look;
  readonly railHeight?: number;
  /** Ropes on posts along both sides (a rope bridge). */
  readonly rope?: number;
  /** No things along it. */
  readonly bare?: boolean;
  /** Another part of the road runs under it: it turns to glass while it hides the car. */
  readonly glass?: boolean;
}

/** Something that burns: the middle of its flames' foot, and how wide they are, m. */
export interface Fire {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly size: number;
}

export interface MoverLook {
  readonly parts: readonly (readonly Prop[])[];
  /** A rope (or an arm) from the first part up to this point (x, y, height). */
  readonly hang?: { readonly from: readonly [number, number, number]; readonly at: number; readonly size: number; readonly colour: number };
  /** Turns about the upright axis with its direction (default) or keeps its position. */
  readonly still?: boolean;
  /** Leans with the bend it swings along (a board in a half-pipe) instead of staying level. */
  readonly tips?: boolean;
}

/** Something that goes to and fro between two points (x, y, height), in `period` ticks there and back, with a rest at each end. */
export interface Ride {
  readonly from: readonly [number, number, number];
  readonly to: readonly [number, number, number];
  readonly period: number;
  /** Where in its round it starts, 0 … 1. */
  readonly phase?: number;
  /** Relative to the point that travels. */
  readonly parts: readonly Prop[];
  /** A rope from this height above it straight up to a fixed height (a hoist). */
  readonly rope?: { readonly at: number; readonly top: number; readonly colour: number };
}

/** A track laid out with what lies around in the place, instead of a race track with barriers (drawn only; the driving data is in the track). */
export interface Makeshift {
  readonly border: readonly BorderItem[];
  /** Carriers between two centreline samples; a road above the ground without an entry is carried by a board. */
  readonly raised?: readonly { readonly from: number; readonly to: number; readonly by: Carrier }[];
  /** Stretches with a surface of their own. */
  readonly decks?: readonly Deck[];
  /** Stretches without things along the road (`side` 1 left, −1 right, 0 both): something else stands there. */
  readonly bare?: readonly { readonly from: Pos; readonly to: Pos; readonly side: 1 | -1 | 0 }[];
  /** What the jump ramps are made of. */
  readonly ramp?: Exclude<Carrier, 'none'>;
  readonly board?: { readonly look: Look; readonly colour: number };
  /** What each of the track's movers looks like: things per part, relative to its middle, x pointing where it goes. */
  readonly movers?: readonly MoverLook[];
  /** The same decks and bare stretches for the track's other ways, in their order. */
  readonly ways?: readonly Pick<Makeshift, 'decks' | 'bare' | 'border' | 'worn'>[];
  /** What stands on each of the track's obstacles, in their order; positions relative to the obstacle's centre. */
  readonly obstacles?: readonly (readonly Prop[])[];
  /** Things the road runs under: they turn into glass while they hide the car. `clearance` is the height of their underside, m. */
  readonly covers?: readonly { readonly rect: readonly [number, number, number, number]; readonly clearance: number; readonly props: readonly Prop[] }[];
  /** Things high above the land whose `z` is their true height (huts in the trees), drawn only: no car gets there. */
  readonly high?: readonly Prop[];
  /** A crop too dense to look into, as squares of its top (their lower left corners) `size` wide and `high` above the ground. */
  readonly crop?: { readonly at: readonly Vec2[]; readonly size: number; readonly high: number; readonly colour: number };
  /** Panes of glass: one always sees through them. Heights count from zero, like those of `covers`. */
  readonly panes?: readonly Prop[];
  /** What the loopings are made of: their inner side, their outer side and edges. */
  readonly loop?: { readonly colour: number; readonly back: number };
  /** What moves the ground along (`flows`) is no water but a band of rubber: a launcher. */
  readonly band?: number;
  /** Flames with smoke. */
  readonly fires?: readonly Fire[];
  /** Things that travel on a rope, there and back by the race clock (a hoist, baskets on a line): drawn only. */
  readonly rides?: readonly Ride[];
  /** The two posts that hold the string of pennants over the start. */
  readonly post: Omit<Prop, 'x' | 'y'>;
  readonly pennants: readonly number[];
  /** Is the way worn into the ground (drawn in the road's look)? Otherwise it runs over the bare floor of the place. */
  readonly worn?: boolean;
  /** Colour of the grass that grows between the ruts of a track through the fields. */
  readonly crown?: number;
  /** Painted lines on the ground: a broken one in the middle, one along each open edge. */
  readonly line?: number;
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
  /** Kinds of ground that are something else here (flour that drives like sand): the notice says only how they drive. */
  readonly unnamed?: readonly SurfaceId[];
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
