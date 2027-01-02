/** The page of the story in the start menu: the missions, what the chosen one is about, and its aircraft. */
import type { Translator } from '@wp/game-core';
import { h } from '@wp/ui';
import { MISSION_IDS, missionOf, numberOf, type MissionId } from './missions';
import { HZ } from './physics';
import { planeOf, type PlaneId } from './planes';
import { planePicture } from './preview';
import type { Setup } from './setup';
import { easedFor, EASE, isOpen, nextMission, type Progress } from './story';
import { filled, type StoryTexts } from './story-texts';

/** Words and progress of the story; both come a moment after the menu. */
export interface StoryDesk {
  readonly texts: () => StoryTexts | null;
  readonly progress: () => Progress;
  /** The words could not be loaded. */
  readonly failed: () => boolean;
  readonly load: () => void;
}
export interface Card {
  readonly value: string;
  readonly title: string;
  readonly about?: string;
  readonly picture?: Node;
  /** Seen below the title. */
  readonly note?: string;
  /** Cannot be chosen. */
  readonly off?: boolean;
}
export interface StoryPageOptions {
  readonly t: Translator;
  readonly desk: StoryDesk;
  /** The choices as they will be flown. */
  readonly setup: Setup;
  readonly cards: (id: string, legend: string, values: readonly Card[], now: string, pick: (v: string) => void) => HTMLElement;
  readonly pick: (part: Partial<Setup>, list: 'mission' | 'flyer', value: string) => void;
  readonly clock: (ticks: number) => string;
}
/** The chosen mission, or the one to go on with if that is still locked. */
export const missionIn = (p: Progress, chosen: MissionId): MissionId => (isOpen(p, chosen) ? chosen : nextMission(p));

/** The name of the chosen mission beside the button to start, as the list below may be longer than the screen. */
export const chosenLine = (texts: StoryTexts, id: MissionId): HTMLElement => h('p', { class: 'wp-rcf__told', 'aria-hidden': 'true', 'data-testid': 'chosen-mission' }, `${numberOf(id)}. ${texts.missions[id].title}`);
export function storyPage({ t, desk, setup, cards, pick, clock }: StoryPageOptions): HTMLElement[] {
  const texts = desk.texts();
  if (!texts && desk.failed()) {
    const retry = h('button', { type: 'button', class: 'wp-rcf__tool', 'data-testid': 'story-retry' }, t('story.retry'));
    retry.addEventListener('click', () => desk.load());
    return [h('p', { role: 'alert', 'data-testid': 'story-failed' }, t('story.failed')), h('div', { class: 'wp-rcf__tools' }, retry)];
  }
  if (!texts) return [h('p', { role: 'status', 'data-testid': 'story-loading' }, t('story.loading'))];
  const { say, missions } = texts;
  const progress = desk.progress();
  const mission = missionOf(setup.mission);
  const stateOf = (id: MissionId) => (progress.done.includes(id) ? 'done' : isOpen(progress, id) ? 'open' : 'locked');
  const SIGN = { done: '✓', open: '▸', locked: '🔒\ufe0e' } as const;
  const list = cards('mission', say.missions, MISSION_IDS.map((id) => ({ value: id, title: `${numberOf(id)}. ${missions[id].title}`, note: `${SIGN[stateOf(id)]} ${say[stateOf(id)]}`, off: stateOf(id) === 'locked' })), setup.mission, (v) => pick({ mission: v as MissionId }, 'mission', v));
  list.classList.add('is-missions');
  const eased = easedFor(progress, setup.mission);
  const limit = mission.limit === undefined ? null : h('p', { 'data-testid': 'mission-limit' }, filled(eased ? say.limitEased : say.limit, { time: clock(mission.limit * (eased ? EASE : 1) * HZ) }));
  const about = h('section', { class: 'wp-rcf__order', 'data-testid': 'mission-about', 'aria-live': 'polite' },
    h('h2', {}, `${filled(say.number, { n: numberOf(setup.mission) })}: ${missions[setup.mission].title}`),
    h('p', {}, missions[setup.mission].brief),
    h('p', { class: 'wp-rcf__honest' }, [t(`place.${setup.place}`), t(`time.${mission.time}`), t(`weather.${mission.weather}`)].join(' · ')),
    ...(limit ? [limit] : [])
  );
  const planes = cards('flyer', say.planes, mission.planes.map((p) => ({ value: p, title: t(`plane.${p}`), about: t(`plane.${p}.about`), picture: planePicture(planeOf(p)) })), setup.plane, (v) => pick({ flyer: v as PlaneId }, 'flyer', v));
  const all = MISSION_IDS.length;
  return [
    h('p', { class: 'wp-rcf__told', 'data-testid': 'story-progress' }, `${filled(say.progress, { n: progress.done.length, count: all })}. ${progress.done.length < all ? say.unlock : say.all}`),
    // What comes next is read first; the long list stands below it.
    about,
    planes,
    list
  ];
}
