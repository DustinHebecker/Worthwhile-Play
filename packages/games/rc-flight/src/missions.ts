/**
 * The missions of the story as data (pure): place, light, weather, aircraft to choose from, loads, and steps to fulfil one after the other. What a step means
 * is in `story.ts`; its words are in `story-texts/`. Numbers and order of steps belong to stored flights: a change needs a new state version.
 */
import { itemAt, ITEMS, type Item, type ItemKind } from './cargo';
import type { Vec3 } from './math';
import { floorAt, type PlaceDef, type Thing } from './place';
import { bridges } from './places/bridges';
import { carrier, PLATFORM, TARGET } from './places/carrier';
import { castle } from './places/castle';
import { cliff, LIGHT } from './places/cliff';
import { fairground, WHEEL } from './places/fairground';
import { halls } from './places/halls';
import { port, SHIP, YARD } from './places/port';
import type { PlaneId } from './planes';
import type { Time, Weather } from './weather';
import { spotAt, type Fire } from './yard';

export interface Zone {
  /** Its middle on the ground, and its radius, m. */
  readonly p: Vec3;
  readonly r: number;
}
export type Step =
  /** Be in the zone, not higher above it than `high`, for `hold` seconds. */
  | { readonly do: 'reach'; readonly zone: Zone; readonly high?: number; readonly hold?: number }
  | { readonly do: 'land'; readonly zone: Zone }
  | { readonly do: 'take'; readonly item: number }
  /** All these loads stand in the zone. `aboard`: the aircraft has them from the start, and gets a new one when one goes astray. */
  | { readonly do: 'bring'; readonly items: readonly number[]; readonly zone: Zone; readonly aboard?: true }
  /** From inside the zone look at the goal, or at something that moves, for so many seconds altogether. */
  | { readonly do: 'film'; readonly zone: Zone; readonly goal: Vec3 | string; readonly seconds: number }
  | { readonly do: 'fill' }
  | { readonly do: 'pour'; readonly fires: readonly number[] };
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
/** Loads that are aboard from the start: whatever waits for its turn is out of sight, deep below the start. */
const aboard = (place: PlaceDef, kind: ItemKind, n = 1): Item[] => Array.from({ length: n }, () => itemAt(kind, [place.start.p[0], place.start.p[1], place.start.p[2] - 40]));
/** The same place with something more in it: always the same object, as what is looked up in a place is remembered by it. */
const withThings = (place: PlaceDef, things: readonly Thing[]): PlaceDef => ({ ...place, things: [...place.things, ...things] });
const WOOD = { look: 'boards', colour: 0xb08a5c } as const;
const POST = { look: 'wood', colour: 0x8a6340 } as const;
const E = 0;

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
  })
};
/** In the order in which they open. */
export const MISSION_IDS = ['parcel', 'pizza', 'fetch', 'photo', 'medicine', 'bulb', 'cargo', 'drill', 'mail', 'show', 'buoy', 'baskets'] as const;
export type MissionId = (typeof MISSION_IDS)[number];
const made = Object.fromEntries(MISSION_IDS.map((id) => [id, once((): Mission => ({ id, ...build[id]!() }))])) as Readonly<Record<MissionId, () => Mission>>;
/** Worked out when it is first asked for. */
export const missionOf = (id: MissionId): Mission => made[id]();
/** Its number in the list, from 1. */
export const numberOf = (id: MissionId): number => MISSION_IDS.indexOf(id) + 1;
