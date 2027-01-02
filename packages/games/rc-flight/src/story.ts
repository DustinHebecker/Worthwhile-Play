/** What the steps of a mission mean (pure): when one is fulfilled, what happens then, and when the time is up. Everything follows the flight's ticks. */
import { isInt, isOneOf, isRecord } from '@wp/game-core';
import { carryOf, hangs, type Hoist, type Item } from './cargo';
import { headingOf, axesOf, length, sub, wrapAngle, type Vec3 } from './math';
import { crosses } from './course';
import { MISSION_IDS, missionOf, type Crew, type Mission, type MissionId, type Step, type Zone } from './missions';
import { DT, HZ, type Body } from './physics';
import { clearance, floorAt, type PlaceDef } from './place';
import { planeOf, type PlaneId } from './planes';
import { aheadOf } from './rotor';

export interface Story {
  readonly id: MissionId;
  /** Steps fulfilled; all of them: done. */
  readonly step: number;
  /** Ticks held or filmed in this step, and ticks a load has lain astray. */
  readonly count: number;
  readonly astray: number;
  /** More time, after the time was up twice. */
  readonly ease: boolean;
  /** The time ran out. */
  readonly out: boolean;
}
export const beginStory = (id: MissionId, ease = false): Story => ({ id, step: 0, count: 0, astray: 0, ease, out: false });
/** How much more time there is after two missed limits. */
export const EASE = 1.6;
/** Time for the mission, ticks, if it has a limit. */
export const limitOf = (s: Story): number | null => {
  const { limit } = missionOf(s.id);
  return limit === undefined ? null : Math.round(limit * (s.ease ? EASE : 1) * HZ);
};
export const stepOf = (s: Story): Step | null => missionOf(s.id).steps[s.step] ?? null;
export const fulfilled = (s: Story): boolean => s.step >= missionOf(s.id).steps.length;

/** What the steps need to know of a flight. */
export interface Flown {
  readonly plane: PlaneId;
  readonly phase: string;
  readonly timer: number;
  readonly hoist: Hoist;
  readonly body: Body;
  readonly ground: boolean;
  readonly load: number;
  readonly items: readonly Item[];
  readonly heat: readonly number[];
  readonly clock: number;
}

const across = (p: Vec3, z: Zone): number => Math.hypot(p[0] - z.p[0], p[1] - z.p[1]);
/** A load stands in the zone, and at its height. */
export const standsIn = (i: Item, z: Zone): boolean => i.at === 'rest' && across(i.p, z) <= z.r && Math.abs(i.p[2] - z.p[2]) < 2.5;

/** Widest angle to the side, and up or down, at which a goal is in the picture, rad; farthest, m. */
const ASIDE = 0.5;
const ABOVE = 0.75;
const FAR = 90;
/** Where what is to be filmed is now. */
export function goalAt(place: PlaceDef, goal: Vec3 | string, clock: number): Vec3 | null {
  if (typeof goal !== 'string') return goal;
  return place.movers?.find((m) => m.id === goal)?.pose(clock * DT)?.p ?? null;
}
/** Does its nose point at the goal, with nothing in between? */
export function inView(place: PlaceDef, plane: PlaneId, body: Body, goal: Vec3, clock: number): boolean {
  const way = sub(goal, body.p);
  const far = length(way);
  if (far > FAR || far < 2) return false;
  const nose = planeOf(plane).rotor ? aheadOf(body) : axesOf(body.q).f;
  const side = Math.abs(wrapAngle(Math.atan2(way[1], way[0]) - Math.atan2(nose[1], nose[0])));
  if (side > ASIDE || Math.abs(Math.asin(way[2] / far)) > ABOVE) return false;
  // The goal itself is a thing: look only as far as shortly before it.
  for (let d = 2; d < far * 0.75 - 2; d += 2) if (clearance(place, [body.p[0] + (way[0] / far) * d, body.p[1] + (way[1] / far) * d, body.p[2] + (way[2] / far) * d], clock * DT) < 0.1) return false;
  return true;
}

/** Ticks from the button until the dust has thinned. */
const BLAST = 3.2 * HZ;
/** Far enough from what is to be blasted to press the button? */
export function canBlast(s: Pick<Flown, 'phase' | 'body'> & { readonly story?: Story }): boolean {
  const step = s.story ? stepOf(s.story) : null;
  return step?.do === 'blast' && s.story!.count === 0 && s.phase === 'flying' && length(sub(s.body.p, step.at)) >= step.away;
}
/** How far the current step is: fulfilled, and ticks held so far. */
function progress(step: Step, s: Flown, count: number, place: PlaceDef, from: Vec3): { readonly done: boolean; readonly count: number } {
  const flies = s.phase === 'flying';
  const near = (z: Zone): boolean => across(s.body.p, z) <= z.r;
  if (step.do === 'reach') {
    const in1 = flies && near(step.zone) && s.body.p[2] - step.zone.p[2] < (step.high ?? 60);
    const held = in1 ? count + 1 : 0;
    return { done: in1 && held >= (step.hold ?? 0) * HZ, count: held };
  }
  if (step.do === 'land') return { done: flies && s.ground && near(step.zone) && length(s.body.v) < 1 && Math.abs(s.body.p[2] - step.zone.p[2]) < 2, count };
  if (step.do === 'take') return { done: s.hoist.held === step.item || s.hoist.pod === step.item, count };
  if (step.do === 'bring') return { done: step.items.every((i) => standsIn(s.items[i]!, step.zone)), count };
  if (step.do === 'fill') return { done: s.load >= 0.95, count };
  if (step.do === 'pour') return { done: step.fires.every((i) => (s.heat[i] ?? 0) <= 0), count };
  if (step.do === 'fly') {
    const gate = place.course[count];
    const through = flies && gate !== undefined && length(sub(s.body.p, from)) < 2 && crosses(gate, from, s.body.p) ? count + 1 : count;
    return { done: through >= place.course.length, count: through };
  }
  // The button sets it going; then one watches for a moment.
  if (step.do === 'follow') {
    const goal = goalAt(place, step.goal, s.clock);
    const seen = flies && goal !== null && length(sub(goal, s.body.p)) <= step.near && inView(place, s.plane, s.body, goal, s.clock) ? count + 1 : count;
    return { done: seen >= step.seconds * HZ, count: seen };
  }
  if (step.do === 'blast') return { done: count > BLAST, count: count > 0 ? count + 1 : 0 };
  // When it has come to rest: one wants to see it.
  if (step.do === 'crash') return { done: s.phase === 'tumble' && s.timer <= 1 && near(step.zone) && Math.abs(s.body.p[2] - step.zone.p[2]) < 12, count };
  const goal = goalAt(place, step.goal, s.clock);
  const seen = flies && goal !== null && near(step.zone) && inView(place, s.plane, s.body, goal, s.clock) ? count + 1 : count;
  return { done: seen >= step.seconds * HZ, count: seen };
}

/** A load that came down beside the zone lies there this long before a new one is aboard, s. */
const ASTRAY = 1.5;
/** The load that belongs aboard now: for this step or, if nothing has to be taken before, for the next one that brings something. What another aircraft will carry is its own. */
export function wanted(s: Story, items: readonly Item[]): number {
  for (const [k, step] of missionOf(s.id).steps.slice(s.step).entries()) {
    if (k > 0 && step.by && !step.by.handed) return -1;
    if (step.do === 'take') return -1;
    if (step.do === 'bring') return step.aboard ? (step.items.find((i) => !standsIn(items[i]!, step.zone)) ?? -1) : -1;
  }
  return -1;
}
/** One of several loads for the same ring that has not been used yet: it lies out of sight. */
const waiting = (step: Step, items: readonly Item[], place: PlaceDef): number => (step.do === 'bring' && step.aboard ? (step.items.find((i) => items[i]!.at === 'rest' && floorAt(place, ...items[i]!.p) - items[i]!.p[2] > 5) ?? -1) : -1);
/** The load is aboard: in the hatch, in the clamp or on the hauled-in rope. */
export function given(s: Flown, i: number): Pick<Flown, 'items' | 'hoist'> {
  if (i < 0 || carryOf(planeOf(s.plane)) === 'none') return s;
  const items = s.items.map((x, k): Item => (k === i ? { ...x, at: 'hung', p: s.body.p, v: s.body.v, h: headingOf(axesOf(s.body.q)) } : x));
  return { items, hoist: hangs(s.body, { ...s.hoist, held: i }) };
}

export interface Told {
  readonly story: Story;
  readonly over: boolean;
  /** A load is handed to the aircraft. */
  readonly change?: Pick<Flown, 'items' | 'hoist'>;
  /** Another aircraft takes over. */
  readonly crew?: Crew;
}
/** One tick of the story. `place` is the mission's own, `from` where the aircraft was a tick ago. */
export function storyAfter(story: Story, s: Flown, place: PlaceDef, from: Vec3 = s.body.p): Told {
  const step = stepOf(story);
  if (!step || story.out) return { story, over: true };
  const { done, count } = progress(step, s, story.count, place, from);
  if (done) {
    const next: Story = { ...story, step: story.step + 1, count: 0, astray: 0 };
    if (fulfilled(next)) return { story: next, over: true };
    const crew = stepOf(next)?.by;
    if (crew) return { story: next, over: false, crew };
    const i = wanted(next, s.items);
    return i >= 0 && s.hoist.held < 0 ? { story: next, over: false, change: given(s, i) } : { story: next, over: false };
  }
  const limit = limitOf(story);
  if (limit !== null && s.clock >= limit) return { story: { ...story, count, out: true }, over: true };
  // The next one of several is at hand at once.
  const more = s.hoist.held < 0 && s.phase === 'flying' ? waiting(step, s.items, place) : -1;
  if (more >= 0) return { story: { ...story, count, astray: 0 }, over: false, change: given(s, more) };
  // What came down in the wrong place: a new one is aboard after a moment.
  const i = carryOf(planeOf(s.plane)) === 'none' ? -1 : wanted(story, s.items);
  if (i < 0 || s.hoist.held >= 0 || s.items[i]!.at !== 'rest' || s.phase !== 'flying') return { story: { ...story, count, astray: 0 }, over: false };
  const astray = story.astray + 1;
  return astray >= ASTRAY * HZ ? { story: { ...story, count, astray: 0 }, over: false, change: given(s, i) } : { story: { ...story, count, astray }, over: false };
}

/** Where the arrow and the pillar of light stand now. */
export function goalOf(story: Story, s: Flown, place: PlaceDef): { readonly p: Vec3; readonly r: number; readonly gate?: true } | null {
  const step = stepOf(story);
  if (!step || story.out) return null;
  const at = (i: number) => ({ p: s.items[i]!.p, r: 1.2 });
  if (step.do === 'take') return at(step.item);
  if (step.do === 'bring') {
    // First to the next load, if none is carried yet.
    const next = step.items.find((i) => !standsIn(s.items[i]!, step.zone));
    return next !== undefined && s.hoist.held < 0 && !step.aboard && s.items[next]!.at === 'rest' ? at(next) : step.zone;
  }
  if (step.do === 'pour') {
    // With an empty tank the way leads to the water first.
    if (s.load <= 0) return null;
    const fires = missionOf(story.id).fires;
    const next = step.fires.find((i) => (s.heat[i] ?? 0) > 0);
    return next === undefined ? null : { p: fires[next]!.p, r: fires[next]!.r };
  }
  if (step.do === 'fill') return null;
  // Once it goes off nothing stands before the picture.
  if (step.do === 'blast') return story.count > 0 ? null : { p: step.at, r: 3 };
  if (step.do === 'fly') {
    const gate = place.course[story.count];
    return gate ? { p: gate.p, r: gate.r, gate: true } : null;
  }
  if (step.do === 'follow') {
    const goal = goalAt(place, step.goal, s.clock);
    return goal ? { p: goal, r: 0 } : null;
  }
  if (step.do !== 'film') return step.zone;
  // Out of the zone its mark, inside what is to be filmed.
  const goal = goalAt(place, step.goal, s.clock);
  return across(s.body.p, step.zone) > step.zone.r || !goal ? step.zone : { p: goal, r: 0 };
}
/** Parts of a step that are done, if it has more than one: loads brought, fires out. */
export function partsOf(story: Story, s: Pick<Flown, 'items' | 'heat'>): readonly [number, number] | null {
  const step = stepOf(story);
  if (step?.do === 'fly') return [story.count, missionOf(story.id).place.course.length];
  if (step?.do === 'bring' && step.items.length > 1) return [step.items.filter((i) => standsIn(s.items[i]!, step.zone)).length, step.items.length];
  if (step?.do === 'pour' && step.fires.length > 1) return [step.fires.filter((i) => (s.heat[i] ?? 0) <= 0).length, step.fires.length];
  return null;
}
/** Share of the seconds held or filmed, 0 … 1, if the step has any. */
export function shareOf(story: Story): number | null {
  const step = stepOf(story);
  const all = step?.do === 'film' || step?.do === 'follow' ? step.seconds : step?.do === 'reach' ? (step.hold ?? 0) : 0;
  return all > 0 ? Math.min(1, story.count / (all * HZ)) : null;
}

export function isStory(v: unknown): v is Story {
  if (!isRecord(v) || !isOneOf(v.id, MISSION_IDS) || typeof v.ease !== 'boolean' || typeof v.out !== 'boolean') return false;
  return isInt(v.step, 0, missionOf(v.id).steps.length) && isInt(v.count, 0, 1e6) && isInt(v.astray, 0, 1e6);
}

/** What is kept of the story: missions done, and how often in a row the time was up. */
export interface Progress {
  readonly done: readonly MissionId[];
  readonly late: Readonly<Partial<Record<MissionId, number>>>;
}
export const NO_PROGRESS: Progress = { done: [], late: {} };
/** Read back as untrusted data; junk and unknown missions are left out. */
export function readProgress(v: unknown): Progress {
  if (!isRecord(v)) return NO_PROGRESS;
  const done = Array.isArray(v.done) ? MISSION_IDS.filter((id) => (v.done as unknown[]).includes(id)) : [];
  const late = isRecord(v.late) ? v.late : {};
  return { done, late: Object.fromEntries(MISSION_IDS.flatMap((id) => (isInt(late[id], 1, 99) ? [[id, late[id]]] : []))) };
}
/** From two devices or two tabs: whatever is done in one of them is done. */
export const joined = (a: Progress, b: Progress): Progress => readProgress({ done: [...a.done, ...b.done], late: { ...b.late, ...a.late } });
/** The first is always open, each other one after the one before it. */
export const isOpen = (p: Progress, id: MissionId): boolean => {
  const i = MISSION_IDS.indexOf(id);
  return i === 0 || p.done.includes(id) || p.done.includes(MISSION_IDS[i - 1]!);
};
/** The one to go on with: the first that is not done yet, else the last. */
export const nextMission = (p: Progress): MissionId => MISSION_IDS.find((id) => !p.done.includes(id)) ?? MISSION_IDS[MISSION_IDS.length - 1]!;
/** After this many missed limits in a row there is more time. */
export const PATIENCE = 2;
export const easedFor = (p: Progress, id: MissionId): boolean => (p.late[id] ?? 0) >= PATIENCE;
/** A mission has ended. */
export function noteStory(p: Progress, story: Story): Progress {
  const { [story.id]: late = 0, ...others } = p.late;
  if (fulfilled(story)) return readProgress({ done: [...p.done, story.id], late: others });
  return story.out ? { ...p, late: { ...others, [story.id]: Math.min(99, late + 1) } } : p;
}
export type { Mission };
