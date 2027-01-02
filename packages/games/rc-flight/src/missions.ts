/**
 * The missions of the story as data (pure): place, light, weather, aircraft to choose from, loads, and steps to fulfil one after the other. What a step means
 * is in `story.ts`; its words are in `story-texts/`. Numbers and order of steps belong to stored flights: a change needs a new state version.
 */
import { itemAt, ITEMS, type Item, type ItemKind } from './cargo';
import type { Vec3 } from './math';
import { floorAt, type PlaceDef, type Thing } from './place';
import { bridges } from './places/bridges';
import { canyon, TARGET as ROOF } from './places/canyon';
import { carrier, PLATFORM, TARGET } from './places/carrier';
import { castle } from './places/castle';
import { cave } from './places/cave';
import { cliff, LIGHT } from './places/cliff';
import { fairground, WHEEL } from './places/fairground';
import { halls } from './places/halls';
import { palmhouse } from './places/palmhouse';
import { port, SHIP, YARD } from './places/port';
import { BASIN, ground as quarryAt, quarry } from './places/quarry';
import { BALCONIES, FIELD, PAD, STORE, town } from './places/town';
import { winter } from './places/winter';
import type { PlaneId } from './planes';
import type { Time, Weather } from './weather';
import { spotAt, type Fire } from './yard';

export interface Zone {
  /** Its middle on the ground, and its radius, m. */
  readonly p: Vec3;
  readonly r: number;
}
/** Another aircraft takes over, and is thrown from here. */
export interface Crew {
  readonly plane: PlaneId;
  readonly p: Vec3;
  readonly h: number;
  /** The module in the crane helicopter's frame. */
  readonly pod?: number;
  /** It takes over the load that the aircraft before it brought along; else nobody before it has that aboard. */
  readonly handed?: true;
}
/** `weather`: it changes when this step begins, and stays so. `spark`: fireworks go up once it is done. */
export type Step = { readonly by?: Crew; readonly weather?: Weather; readonly spark?: true } & (
  /** Be in the zone, not higher above it than `high`, for `hold` seconds. */
  | { readonly do: 'reach'; readonly zone: Zone; readonly high?: number; readonly hold?: number }
  | { readonly do: 'land'; readonly zone: Zone }
  | { readonly do: 'take'; readonly item: number }
  /** All these loads stand in the zone. `aboard`: the aircraft has them from the start, and gets a new one when one goes astray. */
  | { readonly do: 'bring'; readonly items: readonly number[]; readonly zone: Zone; readonly aboard?: true }
  /** From inside the zone look at the goal, or at something that moves, for so many seconds altogether. */
  | { readonly do: 'film'; readonly zone: Zone; readonly goal: Vec3 | string; readonly seconds: number }
  /** Stay near something that moves and look at it, for so many seconds altogether. */
  | { readonly do: 'follow'; readonly goal: string; readonly near: number; readonly seconds: number }
  | { readonly do: 'fill' }
  | { readonly do: 'pour'; readonly fires: readonly number[] }
  /** Through all gates of the mission's place, one after the other. */
  | { readonly do: 'fly' }
  /** Press the button, at least `away` m from it. Always the last step: what stood there is gone. `rock`: radius of a rock there, 0 for none. */
  | { readonly do: 'blast'; readonly at: Vec3; readonly away: number; readonly rock: number }
  /** Crash there, on purpose. */
  | { readonly do: 'crash'; readonly zone: Zone }
);
export type StepKind = Step['do'];

export interface Mission {
  readonly id: string;
  readonly place: PlaceDef;
  readonly time: Time;
  readonly weather: Weather;
  /** Aircraft to choose from; the first is proposed. */
  readonly planes: readonly PlaneId[];
  /** Where the aircraft starts, if not where it always does there. */
  readonly start?: { readonly p: Vec3; readonly h: number };
  readonly items: readonly Item[];
  readonly fires: readonly Fire[];
  /** The module the crane helicopter has in its frame at the start. */
  readonly pod?: number;
  readonly steps: readonly Step[];
  /** Seconds for all of it, if it has to be quick. */
  readonly limit?: number;
}

const once = <T>(make: () => T): (() => T) => {
  let value: T | undefined;
  return () => (value ??= make());
};
/** The nearest level, dry and free spot to a point: so the data need not know every tree. */
export function near(place: PlaceDef, x: number, y: number, room: number, top = 999): Vec3 {
  for (let r = 0; r <= 40; r += 1.5)
    for (let k = 0, n = r ? Math.ceil(r * 4) : 1; k < n; k++) {
      const a = (k / n) * 2 * Math.PI;
      const [u, v] = [x + Math.cos(a) * r, y + Math.sin(a) * r];
      const at = spotAt(place, u, v, top, room);
      if (at) return at;
    }
  return [x, y, floorAt(place, x, y, top)];
}
const stands = (kind: ItemKind, p: Vec3, h = 0): Item => itemAt(kind, [p[0], p[1], p[2] + ITEMS[kind].half[2]], h);
/** How deep a load lies that is not to be seen, m. */
export const BURIED = 40;
/** Loads that are aboard from the start: whatever waits for its turn is out of sight, deep below the start. */
const aboard = (place: PlaceDef, kind: ItemKind, n = 1): Item[] => Array.from({ length: n }, () => itemAt(kind, [place.start.p[0], place.start.p[1], place.start.p[2] - BURIED]));
/** The same place with something more in it: always the same object, as what is looked up in a place is remembered by it. */
const withThings = (place: PlaceDef, things: readonly Thing[]): PlaceDef => ({ ...place, things: [...place.things, ...things] });
const WOOD = { look: 'boards', colour: 0xb08a5c } as const;
const POST = { look: 'wood', colour: 0x8a6340 } as const;
/** A wall of foam blocks on the ground, as wide as it is given, for whoever wants to fly into it. */
const foam = ([x, y, z]: Vec3): Thing[] =>
  [0, 1, 2].flatMap((row) => Array.from({ length: 5 - row }, (_, k): Thing => ({ look: 'fabric', colour: [0x3f8fd0, 0xe3b02e, 0xd6452f][(k + row) % 3]!, solid: { kind: 'box', at: [x, y + (k - (4 - row) / 2) * 1.9, z + 0.8 + row * 1.6], half: [0.9, 0.92, 0.78] } })));
/** A lamp on a pole. */
const beacon = ([x, y, z]: Vec3, high: number): Thing[] => [
  { look: 'metal', colour: 0x8d979d, solid: { kind: 'bar', a: [x, y, z], b: [x, y, z + high], r: 0.1 } },
  { look: 'glow', colour: 0xffd98a, solid: { kind: 'ball', at: [x, y, z + high + 0.35], r: 0.4 } }
];
/** A battery of fireworks: a low box with nine tubes, a small lamp beside it. */
const battery = ([x, y, z]: Vec3): Thing[] => [
  { look: 'boards', colour: 0xb0503c, solid: { kind: 'box', at: [x, y, z + 0.2], half: [0.7, 0.7, 0.2] } },
  ...Array.from({ length: 9 }, (_, k): Thing => ({ look: 'plain', colour: k % 2 ? 0xe3ae2c : 0xf2ece0, soft: true, solid: { kind: 'bar', a: [x - 0.4 + (k % 3) * 0.4, y - 0.4 + Math.floor(k / 3) * 0.4, z + 0.4], b: [x - 0.4 + (k % 3) * 0.4, y - 0.4 + Math.floor(k / 3) * 0.4, z + 0.8], r: 0.12 } })),
  { look: 'glow', colour: 0xffb347, soft: true, solid: { kind: 'ball', at: [x + 1, y, z + 0.25], r: 0.14 } }
];
const [E, W] = [0, Math.PI];

const build: Readonly<Record<string, () => Omit<Mission, 'id'>>> = {
  parcel: () => {
    // Once round over the bridges to get a feeling for it, then the drop.
    const over = (x: number, y: number) => ({ p: [x, y, floorAt(bridges, x, y)] as Vec3, r: 22 });
    return {
      place: bridges, time: 'day', weather: 'clear', planes: ['trainer'], items: aboard(bridges, 'parcel'), fires: [],
      steps: [{ do: 'reach', zone: over(78, 2) }, { do: 'reach', zone: over(128, 70) }, { do: 'bring', items: [0], zone: { p: near(bridges, 20, 96, 7), r: 14 }, aboard: true }]
    };
  },
  pizza: () => {
    // Two terraces, each with a sunshade at its edge.
    const at = [near(bridges, 34, 72, 4.5), near(bridges, 104, 84, 4.5)].map(([x, y, z]): Vec3 => [x, y, z + 1]);
    const place = withThings(bridges, at.flatMap(([x, y, top]): Thing[] => [
      { ...WOOD, deck: true, solid: { kind: 'box', at: [x, y, top - 0.6], half: [3.6, 3, 0.6] } },
      { look: 'fabric', colour: 0xd0543c, solid: { kind: 'bar', a: [x + 2.7, y + 2.2, top + 2.1], b: [x + 2.7, y + 2.2, top + 2.3], r: 1 } },
      { ...POST, solid: { kind: 'bar', a: [x + 2.7, y + 2.2, top], b: [x + 2.7, y + 2.2, top + 2.2], r: 0.05 } }
    ]));
    return {
      place, time: 'day', weather: 'clear', planes: ['camdrone'], items: aboard(bridges, 'food', 2), fires: [],
      steps: at.map(([x, y, z], k) => ({ do: 'bring', items: [k], zone: { p: [x - 1, y - 0.6, z], r: 1.9 }, aboard: true }))
    };
  },
  fetch: () => {
    const from = near(halls, 40, 2, 1.6);
    const to = near(halls, -84, 0, 3);
    return { place: halls, time: 'day', weather: 'cloudy', planes: ['camdrone', 'heli'], items: [stands('parcel', from)], fires: [], steps: [{ do: 'take', item: 0 }, { do: 'bring', items: [0], zone: { p: to, r: 3 } }] };
  },
  photo: () => {
    const goal: Vec3 = [LIGHT.x, LIGHT.y, floorAt(cliff, LIGHT.x, LIGHT.y) + 10];
    return {
      place: cliff, time: 'day', weather: 'clear', planes: ['camdrone'], items: [], fires: [],
      steps: [
        { do: 'film', zone: { p: near(cliff, 50, 2, 4), r: 11 }, goal, seconds: 4 },
        { do: 'film', zone: { p: [58, -62, 0], r: 11 }, goal, seconds: 4 }
      ]
    };
  },
  medicine: () => ({
    place: cliff, time: 'day', weather: 'cloudy', planes: ['trainer', 'gyro', 'heli'], items: aboard(cliff, 'medicine'), fires: [], limit: 180,
    steps: [{ do: 'reach', zone: { p: [-72, 14, floorAt(cliff, -72, 14)], r: 20 } }, { do: 'bring', items: [0], zone: { p: near(cliff, 160, 34, 6), r: 12 }, aboard: true }]
  }),
  bulb: () => {
    const z = floorAt(cliff, LIGHT.x, LIGHT.y) + 15.3;
    const [x, y] = [LIGHT.x - 4.9, LIGHT.y];
    // A platform for deliveries at the gallery, held by struts from the tower.
    const place = withThings(cliff, [
      { ...WOOD, deck: true, solid: { kind: 'box', at: [x, y, z - 0.15], half: [2.7, 2.4, 0.15] } },
      ...[-1.6, 1.6].map((s): Thing => ({ look: 'metal', colour: 0x8d979d, solid: { kind: 'bar', a: [x - 2.2, y + s, z - 0.3], b: [LIGHT.x - 1.3, y + s * 0.5, z - 4.6], r: 0.09 } }))
    ]);
    return { place, time: 'dusk', weather: 'clear', planes: ['heli'], items: aboard(cliff, 'bulb'), fires: [], steps: [{ do: 'bring', items: [0], zone: { p: [x - 0.3, y, z], r: 2.3 }, aboard: true }, { do: 'film', zone: { p: near(cliff, 50, 2, 4), r: 11 }, goal: [LIGHT.x, LIGHT.y, z + 1.5], seconds: 3 }] };
  },
  cargo: () => {
    const items = [stands('crate', [32, SHIP.y - 3, floorAt(port, 32, SHIP.y - 3, 99)]), stands('crate', [35, SHIP.y + 3, floorAt(port, 35, SHIP.y + 3, 99)])];
    return { place: port, time: 'day', weather: 'clear', planes: ['tandem', 'seacopter'], start: { p: [20, -14, YARD + 2], h: E }, items, fires: [], steps: [{ do: 'take', item: 0 }, { do: 'bring', items: [0, 1], zone: { p: near(port, 46, -16, 4), r: 4.5 } }] };
  },
  drill: () => {
    const fires = [near(bridges, -8, 46, 3), near(bridges, 34, -44, 3)].map((p) => ({ p, r: 3.2 }));
    return { place: bridges, time: 'day', weather: 'clear', planes: ['firecopter'], items: [], fires, steps: [{ do: 'fill' }, { do: 'pour', fires: [0] }, { do: 'fill' }, { do: 'pour', fires: [1] }] };
  },
  mail: () => ({
    place: carrier, time: 'day', weather: 'gusts', planes: ['gyro', 'trainer', 'biplane'], items: [], fires: [],
    start: { p: [PLATFORM.x + 10, PLATFORM.y - 8, PLATFORM.deck + 6], h: -0.7 },
    steps: [{ do: 'land', zone: { p: TARGET, r: 26 } }, { do: 'reach', zone: { p: [PLATFORM.x, PLATFORM.y, PLATFORM.deck], r: 20 }, high: 30 }]
  }),
  show: () => ({
    place: fairground, time: 'dusk', weather: 'clear', planes: ['camdrone'], items: [], fires: [],
    steps: [
      { do: 'film', zone: { p: near(fairground, 26, -6, 4), r: 14 }, goal: WHEEL.p, seconds: 5 },
      { do: 'film', zone: { p: near(fairground, -62, 12, 4), r: 16 }, goal: 'train-0', seconds: 4 }
    ]
  }),
  buoy: () => ({
    place: carrier, time: 'day', weather: 'cloudy', planes: ['seacopter'], items: [itemAt('buoy', [4, -58, 0.36])], fires: [],
    steps: [{ do: 'take', item: 0 }, { do: 'bring', items: [0], zone: { p: [-36, 0, TARGET[2]], r: 4 } }]
  }),
  baskets: () => ({
    place: castle, time: 'day', weather: 'clear', planes: ['biplane', 'trainer'], items: aboard(castle, 'parcel', 3), fires: [],
    steps: [
      { do: 'bring', items: [0], zone: { p: near(castle, -120, 40, 6), r: 15 }, aboard: true },
      { do: 'bring', items: [1], zone: { p: near(castle, 24, 74, 6), r: 15 }, aboard: true },
      { do: 'bring', items: [2], zone: { p: near(castle, 96, -28, 6), r: 15 }, aboard: true }
    ]
  }),
  snow: () => ({
    place: winter, time: 'day', weather: 'gusts', planes: ['heli', 'coax'], items: aboard(winter, 'medicine'), fires: [],
    steps: [{ do: 'reach', zone: { p: [-84, 40, floorAt(winter, -84, 40)], r: 14 } }, { do: 'bring', items: [0], zone: { p: near(winter, -30, 93, 3), r: 2.6 }, aboard: true }]
  }),
  modules: () => {
    const deck = (x: number): Vec3 => [x, SHIP.y, floorAt(port, x, SHIP.y, 99)];
    const items = [itemAt('box', port.start.p), stands('winch', near(port, -88, -12, 1.5)), stands('crate', near(port, -76, -14, 1.5))];
    return {
      place: port, time: 'day', weather: 'cloudy', planes: ['crane'], items, fires: [], pod: 0,
      steps: [{ do: 'bring', items: [0], zone: { p: near(port, -96, -6, 2), r: 2.2 } }, { do: 'take', item: 1 }, { do: 'take', item: 2 }, { do: 'bring', items: [2], zone: { p: deck(-17), r: 4 } }]
    };
  },
  walkway: () => {
    const [x, y, z] = near(bridges, 30, 72, 4);
    const site = [-3.4, 0, 3.4].map((d): Vec3 => [x + d, y, z]);
    // Two sleepers under each beam.
    const place = withThings(bridges, site.flatMap(([u, v]) => [-1, 1].map((s): Thing => ({ ...POST, solid: { kind: 'box', at: [u + s * 1.1, v, z + 0.02], half: [0.16, 0.9, 0.14] } }))));
    const stack = near(bridges, 8, 88, 3);
    return {
      place, time: 'day', weather: 'clear', planes: ['synchro', 'tandem'], items: [-1.2, 0, 1.2].map((d) => stands('beam', near(bridges, stack[0], stack[1] + d, 0.4))), fires: [],
      steps: site.map((p, i) => ({ do: 'bring', items: [i], zone: { p, r: 1.5 } }))
    };
  },
  cavern: () => ({
    place: cave, time: 'day', weather: 'clear', planes: ['camdrone'], items: aboard(cave, 'lamp', 2), fires: [],
    steps: [{ do: 'bring', items: [0], zone: { p: near(cave, -76, -36, 2, 10), r: 2.4 }, aboard: true }, { do: 'bring', items: [1], zone: { p: near(cave, 92, 36, 2, 10), r: 2.4 }, aboard: true }]
  }),
  crash: () => {
    const p = near(halls, 24, -96, 3.9);
    return { place: withThings(halls, foam(p)), time: 'day', weather: 'clear', planes: ['trainer'], items: [], fires: [], steps: [{ do: 'reach', zone: { p: [p[0] - 70, p[1], 0], r: 18 } }, { do: 'crash', zone: { p, r: 7 } }] };
  },
  roof: () => ({
    place: canyon, time: 'day', weather: 'clear', planes: ['heli', 'coax'], items: [0, 3].map((d) => stands('pot', near(canyon, -104, 14 + d, 1))), fires: [],
    steps: [{ do: 'take', item: 0 }, { do: 'bring', items: [0, 1], zone: { p: ROOF, r: 5 } }]
  }),
  smoke: () => ({
    place: cliff, time: 'day', weather: 'cloudy', planes: ['scooper'], items: [], limit: 360,
    fires: [[-20, 44], [96, 34]].map(([x, y]) => ({ p: near(cliff, x!, y!, 3), r: 8 })),
    steps: [{ do: 'fill' }, { do: 'pour', fires: [0, 1] }]
  }),
  relay: () => ({
    place: carrier, time: 'day', weather: 'clear', planes: ['flyingboat'], items: aboard(carrier, 'parcel'), fires: [], start: { p: [150, 96, 24], h: W },
    steps: [
      { do: 'land', zone: { p: [-88, 92, 0], r: 34 } },
      { do: 'bring', items: [0], zone: { p: [-36, 0, TARGET[2]], r: 4 }, aboard: true, by: { plane: 'seacopter', p: [PLATFORM.x + 12, PLATFORM.y - 8, PLATFORM.deck + 4], h: -0.8, handed: true } }
    ]
  }),
  seeds: () => ({
    place: palmhouse, time: 'day', weather: 'clear', planes: ['camdrone'], items: [[-18, -10], [20, 12]].map(([x, y]) => stands('parcel', near(palmhouse, x!, y!, 1.5, 6))), fires: [],
    steps: [{ do: 'take', item: 0 }, { do: 'bring', items: [0, 1], zone: { p: near(palmhouse, 0, -52, 3, 6), r: 3 } }]
  }),
  express: () => ({ place: canyon, time: 'night', weather: 'clear', planes: ['racedrone'], items: [], fires: [], limit: 120, steps: [{ do: 'fly' }] }),
  fog: () => {
    const lights = [[-82, -12], [72, -8]].map(([x, y]) => near(port, x!, y!, 2.5, 4));
    return {
      place: withThings(port, lights.flatMap((p) => beacon(p, 5))), time: 'day', weather: 'fog', planes: ['coax'], items: aboard(port, 'crate'), fires: [],
      steps: [...lights.map((p): Step => ({ do: 'reach', zone: { p, r: 7 }, high: 30, hold: 1 })), { do: 'bring', items: [0], zone: { p: near(port, 22, -16, 3), r: 3.5 }, aboard: true }]
    };
  },
  charge: () => {
    const at: Vec3 = [2, -38, quarryAt(2, -38)];
    const rock = 2.4;
    const place = withThings(quarry, [{ look: 'sand', colour: 0xb3a383, apart: true, solid: { kind: 'ball', at: [at[0], at[1], at[2] + rock * 0.55], r: rock * 0.95 } }]);
    return {
      place, time: 'day', weather: 'clear', planes: ['camdrone', 'heli'], items: aboard(quarry, 'charge'), fires: [],
      steps: [{ do: 'bring', items: [0], zone: { p: near(place, at[0], at[1] + 5, 1.5), r: 2.2 }, aboard: true }, { do: 'blast', at, away: 45, rock }]
    };
  },
  relic: () => ({
    place: quarry, time: 'day', weather: 'cloudy', planes: ['tandem'], items: [stands('bomb', near(quarry, 120, 24, 2.5))], fires: [],
    steps: [{ do: 'take', item: 0 }, { do: 'bring', items: [0], zone: { p: [BASIN.x, BASIN.y, quarryAt(BASIN.x, BASIN.y)], r: 3 } }, { do: 'blast', at: [BASIN.x, BASIN.y, quarryAt(BASIN.x, BASIN.y)], away: 50, rock: 0 }]
  }),
  supplies: () => ({
    place: quarry, time: 'day', weather: 'clear', planes: ['hauler'], items: aboard(quarry, 'crate', 4), fires: [],
    steps: [{ do: 'reach', zone: { p: [60, 0, 0], r: 16 } }, { do: 'bring', items: [0, 1, 2, 3], zone: { p: [-6, 2, 0], r: 24 }, aboard: true }]
  }),
  mast: () => {
    const [x, y, z] = near(quarry, 124, -44, 3.9);
    const floors = [4.5, 9, 13.5].map((up, k): Vec3 => [x + 3 * Math.cos(k * 2.1), y + 3 * Math.sin(k * 2.1), z + up]);
    const mast = [[0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5]].map(([a, b]): Thing => ({ look: 'metal', colour: 0xd6452f, solid: { kind: 'bar', a: [x + a!, y + b!, z], b: [x + a!, y + b!, z + 15.5], r: 0.09 } }));
    const place = withThings(quarry, [
      ...mast, ...[2, 5, 8, 11, 14].map((up): Thing => ({ look: 'metal', colour: 0xf4f4ee, solid: { kind: 'box', at: [x, y, z + up], half: [0.62, 0.62, 0.07] } })),
      ...floors.flatMap(([u, v, w]): Thing[] => [{ ...WOOD, deck: true, solid: { kind: 'box', at: [u, v, w - 0.12], half: [1.7, 1.7, 0.12] } }, { look: 'metal', colour: 0x8d979d, solid: { kind: 'bar', a: [x, y, w - 2], b: [u, v, w - 0.3], r: 0.1 } }])
    ]);
    const from = near(quarry, 134, -8, 3);
    const items = [stands('winch', near(quarry, 138, -6, 1)), ...(['crate', 'crate', 'lamp'] as const).map((kind, k) => stands(kind, near(quarry, from[0] - 4, from[1] + k * 2.4 - 2, 0.8)))];
    return { place, time: 'day', weather: 'gusts', planes: ['crane'], items, fires: [], pod: 0, steps: floors.map((p, k) => ({ do: 'bring', items: [k + 1], zone: { p, r: 1.7 } })) };
  },
  pharmacy: () => ({
    place: town, time: 'night', weather: 'clear', planes: ['camdrone', 'heli'], items: aboard(town, 'medicine', 3), fires: [],
    steps: BALCONIES.map((p, i) => ({ do: 'bring', items: [i], zone: { p, r: 2 }, aboard: true }))
  }),
  rooffire: () => ({
    place: town, time: 'dusk', weather: 'clear', planes: ['firecopter', 'crane'], items: aboard(town, 'tank'), pod: 0, limit: 300,
    fires: [0.3, 0.72].map((k) => ({ p: [STORE.x[0] + k * (STORE.x[1] - STORE.x[0]), -72, STORE.high], r: 5.2 })),
    steps: [{ do: 'fill' }, { do: 'pour', fires: [0, 1] }]
  }),
  parade: () => ({
    place: town, time: 'day', weather: 'clear', planes: ['camdrone'], items: [], fires: [],
    steps: [{ do: 'film', zone: { p: near(town, 0, -14, 4), r: 9 }, goal: [0, 27.6, 23], seconds: 4 }, { do: 'follow', goal: 'cart-0', near: 26, seconds: 12 }, { do: 'follow', goal: 'cart-2', near: 26, seconds: 12 }]
  }),
  storm: () => ({
    place: cliff, time: 'dusk', weather: 'cloudy', planes: ['seacopter'], items: aboard(cliff, 'parcel'), fires: [],
    steps: [{ do: 'reach', zone: { p: [-10, -84, 0], r: 16 } }, { do: 'bring', items: [0], zone: { p: near(cliff, 92, 8, 3), r: 3 }, aboard: true, weather: 'rain' }, { do: 'land', zone: { p: near(cliff, -30, 50, 3), r: 7 }, weather: 'gusts' }]
  }),
  power: () => {
    const field: Vec3 = [FIELD.x, FIELD.y, 0];
    return {
      place: town, time: 'dusk', weather: 'clear', planes: ['freighter'], items: [...aboard(town, 'generator'), ...aboard(town, 'winch')], fires: [], start: { p: [-164, 98, 26], h: E },
      steps: [{ do: 'reach', zone: { p: [-20, 96, 0], r: 20 } }, { do: 'bring', items: [0], zone: { p: field, r: 19 }, aboard: true }, { do: 'take', item: 0, by: { plane: 'crane', p: [FIELD.x + 24, FIELD.y - 30, 7], h: 2 , pod: 1 } }, { do: 'bring', items: [0], zone: { p: PAD, r: 4.5 } }]
    };
  },
  fireworks: () => {
    const sites = [[-150, -24], [-118, 46], [-40, 96], [40, 84], [104, 30], [96, -40]].map(([x, y]) => near(castle, x!, y!, 2.5));
    return {
      place: withThings(castle, sites.flatMap(battery)), time: 'night', weather: 'clear', planes: ['racedrone'], items: [], fires: [], limit: 180,
      steps: sites.map((p) => ({ do: 'reach', zone: { p, r: 4.5 }, high: 9, spark: true }))
    };
  },
  finale: () => {
    const meadow = near(town, -130, -24, 3.5);
    return {
      place: town, time: 'dusk', weather: 'clear', planes: ['trainer'], items: aboard(town, 'parcel', 2), fires: [{ p: meadow, r: 7 }],
      steps: [
        { do: 'bring', items: [0], zone: { p: [FIELD.x, FIELD.y, 0], r: 17 }, aboard: true },
        { do: 'fill', by: { plane: 'firecopter', p: [-110, -36, 6], h: -0.4 } }, { do: 'pour', fires: [0] },
        { do: 'follow', goal: 'cart-1', near: 26, seconds: 10, by: { plane: 'camdrone', p: [0, -14, 6], h: 0 } },
        { do: 'bring', items: [1], zone: { p: near(town, 0, 14, 3), r: 2.6 }, aboard: true, by: { plane: 'heli', p: [0, -54, 14], h: E + Math.PI / 2 }, spark: true }
      ]
    };
  }
};
/** In the order in which they open. */
export const MISSION_IDS = ['parcel', 'pizza', 'fetch', 'photo', 'medicine', 'bulb', 'cargo', 'drill', 'mail', 'show', 'buoy', 'baskets', 'snow', 'modules', 'walkway', 'cavern', 'crash', 'roof', 'smoke', 'relay', 'seeds', 'express', 'fog', 'charge', 'relic', 'supplies', 'mast', 'pharmacy', 'rooffire', 'parade', 'storm', 'power', 'fireworks', 'finale'] as const;
export type MissionId = (typeof MISSION_IDS)[number];
const made = Object.fromEntries(MISSION_IDS.map((id) => [id, once((): Mission => ({ id, ...build[id]!() }))])) as Readonly<Record<MissionId, () => Mission>>;
/** Who flies a step, if not the aircraft that was chosen; and the same with its start. */
export const crewOf = (m: Mission, step: number): Crew | undefined => m.steps.slice(0, step + 1).findLast((s) => s.by)?.by;
/** The weather of a step. */
export const weatherIn = (m: Mission, step: number): Weather => m.steps.slice(0, step + 1).findLast((s) => s.weather)?.weather ?? m.weather;
/** Worked out when it is first asked for. */
export const missionOf = (id: MissionId): Mission => made[id]();
/** Its number in the list, from 1. */
export const numberOf = (id: MissionId): number => MISSION_IDS.indexOf(id) + 1;
