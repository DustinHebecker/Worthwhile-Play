/**
 * Garage (pure): parts the player can fit to a car. Owner: "Autos können modifiziert werden". Product rules (design §3):
 * every part is there from the start, nothing is earned or bought, and each option gives something up for what it gains,
 * so none is simply better (checked over all tracks in `garage-*.slow.test.ts`). Computer cars always run standard parts.
 */
import { carSpec, type CarId, type CarSpec } from './cars';
import { SURFACES, type SurfaceId, type SurfaceSpec } from './track';

export const PARTS = {
  tyres: ['standard', 'road', 'offroad'],
  gearing: ['standard', 'short', 'long'],
  weight: ['standard', 'light', 'heavy']
} as const;
export type Slot = keyof typeof PARTS;
export const SLOTS = Object.keys(PARTS) as readonly Slot[];
export type Mods = { readonly [S in Slot]: (typeof PARTS)[S][number] };
export const STANDARD_MODS: Mods = { tyres: 'standard', gearing: 'standard', weight: 'standard' };

/** What the ground does to tyres: hard and even, loose, or (a puddle) the same for all of them. */
const GROUND: Readonly<Record<SurfaceId, 'hard' | 'loose' | 'wet'>> = {
  floor: 'hard',
  carpet: 'hard',
  tiles: 'hard',
  water: 'wet',
  grass: 'loose',
  gravel: 'loose',
  sand: 'loose',
  leaves: 'loose',
  dust: 'loose',
  earth: 'loose',
  mud: 'loose',
  maize: 'loose'
};

/** A car with its parts: the base values changed, plus how its tyres take each kind of ground and its mass. */
export interface TunedSpec extends CarSpec {
  readonly mass: number;
  readonly tyreGrip: Readonly<Record<'hard' | 'loose' | 'wet', number>>;
  /** Factor on the top speed on loose ground (never faster than on a floor). */
  readonly looseSpeed: number;
  /**
   * On the wide places laid out since R33 there are few bends, and most of the ground is loose: there a short gear loses less at the top and a
   * long one wins less (`any` ground; a light car, too, by a hair), and tyres for loose ground win less on it (`onWide`).
   */
  readonly wide: { readonly any: number; readonly tyres: number };
}

const TYRES: Readonly<Record<Mods['tyres'], Pick<TunedSpec, 'tyreGrip' | 'looseSpeed'>>> = {
  standard: { tyreGrip: { hard: 1, loose: 1, wet: 1 }, looseSpeed: 1 },
  road: { tyreGrip: { hard: 1.13, loose: 0.87, wet: 1 }, looseSpeed: 0.97 },
  offroad: { tyreGrip: { hard: 0.89, loose: 1.15, wet: 1 }, looseSpeed: 1.05 }
};
/** See `TunedSpec.wide`. */
const WIDE_TYRES: Readonly<Record<Mods['tyres'], number>> = { standard: 1, road: 1.025, offroad: 0.962 };
const GEARING: Readonly<Record<Mods['gearing'], { readonly accel: number; readonly top: number; readonly wide: number }>> = {
  standard: { accel: 1, top: 1, wide: 1 },
  short: { accel: 1.16, top: 0.975, wide: 1.014 },
  long: { accel: 0.86, top: 1.028, wide: 0.99 }
};
const WEIGHT: Readonly<Record<Mods['weight'], { readonly mass: number; readonly grip: number; readonly accel: number; readonly response: number; readonly wide: number }>> = {
  standard: { mass: 1, grip: 1, accel: 1, response: 1, wide: 1 },
  light: { mass: 0.65, grip: 0.985, accel: 1.08, response: 1.18, wide: 0.997 },
  heavy: { mass: 1.6, grip: 1.045, accel: 0.9, response: 0.84, wide: 1.002 }
};

const cache = new Map<string, TunedSpec>();
export function tunedSpec(id: CarId, mods: Mods = STANDARD_MODS): TunedSpec {
  const key = `${id}|${mods.tyres}|${mods.gearing}|${mods.weight}`;
  let spec = cache.get(key);
  if (!spec) {
    const base = carSpec(id);
    const g = GEARING[mods.gearing];
    const w = WEIGHT[mods.weight];
    spec = {
      ...base,
      ...TYRES[mods.tyres],
      grip: base.grip * w.grip,
      topSpeed: base.topSpeed * g.top,
      accel: base.accel * g.accel * w.accel,
      steerResponse: base.steerResponse * w.response,
      mass: w.mass,
      // The truck's own tyres are fat already: others make half the difference.
      wide: { any: g.wide * w.wide, tyres: id === 'truck' ? (1 + WIDE_TYRES[mods.tyres]) / 2 : WIDE_TYRES[mods.tyres] }
    };
    cache.set(key, spec);
  }
  return spec;
}

/**
 * Out on the land (R32) uneven ground is the truck's: its fat tyres roll over what the low racer bumps along on. On the wide
 * tracks there are few bends to make up for a low top speed in; on a floor nothing changes.
 */
const FOOTING: Readonly<Record<string, number>> = { racer: 0.95, truck: 1.065 };
export function footing(spec: CarSpec & Partial<TunedSpec>, s: SurfaceSpec): SurfaceSpec {
  if (s.rough <= 0) return s;
  const own = FOOTING[spec.id] ?? 1;
  // Road tyres are low and hard: with them the truck has only half of it.
  return { ...s, speed: Math.min(1, s.speed * (own > 1 && (spec.looseSpeed ?? 1) < 1 ? (1 + own) / 2 : own)) };
}

/** The ground as tyres and gears take it on the wide places (`TunedSpec.wide`); standard parts take it as it is. */
export function onWide(spec: CarSpec & Partial<TunedSpec>, s: SurfaceSpec, loose = s.rough > 0): SurfaceSpec {
  return spec.wide ? { ...s, speed: Math.min(1, s.speed * (loose ? spec.wide.tyres : 1)) * spec.wide.any } : s;
}

/** The ground as this car's tyres feel it. A plain `CarSpec` (standard tyres) feels the surface as it is. */
export function groundFor(spec: CarSpec & Partial<TunedSpec>, id: SurfaceId, wild = false, wide = false): SurfaceSpec {
  const s = wild ? footing(spec, SURFACES[id]) : SURFACES[id];
  const kind = GROUND[id];
  if (!spec.tyreGrip || spec.looseSpeed === undefined) return s;
  const own = { ...s, grip: s.grip * spec.tyreGrip[kind], speed: kind === 'loose' ? Math.min(1, s.speed * spec.looseSpeed) : s.speed };
  return wide ? onWide(spec, own, kind === 'loose') : own;
}
