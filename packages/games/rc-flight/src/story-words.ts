/** What to say about a flight of the story (pure): the task in one line, its number and distance, the time that is left. */
import { isPod, worksAs, type Carry } from './cargo';
import { length, sub } from './math';
import { missionOf } from './missions';
import { HZ } from './physics';
import { planeOf } from './planes';
import { podOf, siteOf, type FlightState } from './rules';
import { canBlast, goalOf, limitOf, partsOf, shareOf, stepOf, type Story } from './story';
import { filled, type StoryKey, type StoryTexts } from './story-texts';

/** Names of the buttons as they stand on them. */
export interface ButtonNames {
  readonly take: string;
  readonly release: string;
  readonly rope: string;
  readonly pour: string;
  readonly blast: string;
}
type Told = FlightState & { readonly story: Story };
const goalNow = (s: Told) => goalOf(s.story, s, siteOf(s));
export const inStory = (s: FlightState): s is Told => s.story !== undefined;

const LOWER: Readonly<Record<Carry, StoryKey>> = { hatch: 'drop', winch: 'lowerWinch', clamp: 'lowerClamp', frame: 'lowerFrame', none: 'lowerClamp' };
/** A zone that ends this low, m, says so from the start. */
const LOW = 12;
/** Which text tells what is to be done now. */
export function taskOf(s: Told): StoryKey | null {
  const step = stepOf(s.story);
  if (!step) return null;
  // Whatever the task is: first a new load has to come aboard.
  if (s.story.astray > 0) return 'astray';
  const works = worksAs(planeOf(s.plane), podOf(s));
  const take: StoryKey = works === 'winch' ? 'takeWinch' : 'takeClamp';
  // The crane helicopter takes a module by coming down over it.
  if (step.do === 'take') return isPod(s.items[step.item]!.kind) ? 'takeFrame' : take;
  if (step.do === 'bring') {
    if (step.items.includes(s.hoist.pod)) return 'lowerFrame';
    if (s.hoist.held < 0 && !step.aboard) return take;
    if (s.hoist.held < 0) return 'falls';
    return LOWER[works];
  }
  // With an empty tank there is nothing to drop.
  if (step.do === 'fill' || (step.do === 'pour' && s.load <= 0)) return works === 'hatch' ? 'skim' : 'fill';
  if (step.do === 'blast') return canBlast(s) ? 'blast' : s.story.count > 0 ? 'blasted' : 'away';
  // Only from inside the zone one can film.
  if (step.do === 'film') return goalNow(s)?.r === 0 ? 'film' : 'reach';
  // Above its upper end, or where it is low anyway: how low.
  if (step.do === 'reach' && step.high !== undefined && (step.high <= LOW || s.body.p[2] - step.zone.p[2] >= step.high)) return 'low';
  return step.do;
}
const awayOf = (s: Told): number => {
  const step = stepOf(s.story);
  return step?.do === 'blast' ? step.away : step?.do === 'follow' ? step.near : step?.do === 'reach' ? (step.high ?? 0) : 0;
};
export function taskLine(s: Told, { say }: StoryTexts, names: ButtonNames): string {
  const key = taskOf(s);
  return key ? filled(say[key], { ...names, away: awayOf(s), percent: Math.round((shareOf(s.story) ?? 0) * 100) }) : '';
}
/** "Task 1/3 · 64 m · 1 of 2 done" */
export function stepLine(s: Told, { say }: StoryTexts): string {
  const count = missionOf(s.story.id).steps.length;
  const goal = goalNow(s);
  const parts = partsOf(s.story, s);
  return [
    filled(say.step, { n: Math.min(count, s.story.step + 1), count }),
    goal ? filled(say.far, { far: Math.round(length(sub(goal.p, s.body.p))) }) : '',
    parts ? filled(say.parts, { n: parts[0], count: parts[1] }) : ''
  ].filter(Boolean).join(' · ');
}
/** Ticks that are left, if the mission has a limit: full seconds are shown until they are over. */
export function leftOf(s: Told): number | null {
  const limit = limitOf(s.story);
  return limit === null ? null : Math.max(0, limit - s.clock + HZ - 1);
}
