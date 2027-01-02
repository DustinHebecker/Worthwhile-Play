import { describe, expect, it } from 'vitest';
import { itemAt } from '../src/cargo';
import { missionOf, type MissionId } from '../src/missions';
import { HZ } from '../src/physics';
import { newFlight, type FlightState } from '../src/rules';
import type { Story } from '../src/story';
import { en } from '../src/story-texts/en';
import { inStory, leftOf, stepLine, taskLine, taskOf } from '../src/story-words';

const names = { take: 'TAKE', release: 'RELEASE', rope: 'ROPE', pour: 'POUR', blast: 'BLAST' };
const fly = (mission: MissionId, over: Partial<Story> = {}, plane?: FlightState['plane']) => {
  const s = newFlight({ seed: 1, mode: 'story', mission, ...(plane ? { plane } : {}) });
  return { ...s, story: { ...s.story!, ...over } };
};
const empty = <T extends FlightState>(s: T): T => ({ ...s, hoist: { ...s.hoist, held: -1 } });

describe('the task in one line', () => {
  it('fits the step and the way the aircraft carries', () => {
    expect(taskOf(fly('parcel'))).toBe('reach');
    expect(taskOf(fly('parcel', { step: 2 }))).toBe('drop');
    expect(taskOf(empty(fly('parcel', { step: 2 })))).toBe('falls');
    expect(taskOf(empty(fly('parcel', { astray: 1 })))).toBe('astray');
    expect(taskOf(fly('pizza'))).toBe('lowerClamp');
    expect(taskOf(fly('bulb'))).toBe('lowerWinch');
    expect(taskOf(fly('fetch'))).toBe('takeClamp');
    expect(taskOf(fly('fetch', {}, 'heli'))).toBe('takeWinch');
    expect(taskOf(fly('cargo', { step: 1 }))).toBe('takeWinch');
    const carries = fly('cargo', { step: 1 });
    expect(taskOf({ ...carries, hoist: { ...carries.hoist, held: 0 } })).toBe('lowerWinch');
    expect(taskOf(fly('mail'))).toBe('land');
    expect(taskOf(fly('parcel', { step: 3 }))).toBeNull();
  });
  it('says how low a pillar has to be crossed, from the start or once one is above it', () => {
    const s = fly('fireworks');
    expect(taskOf(s)).toBe('low');
    expect(taskLine(s, en, names)).toContain('9');
    const fog = fly('fog');
    const over = (z: number) => taskOf({ ...fog, body: { ...fog.body, p: [0, 0, z] } });
    const top = missionOf('fog').steps[0]!;
    if (top.do !== 'reach') throw new Error('reach');
    const end = top.zone.p[2] + top.high!;
    expect([over(end - 0.1), over(end), over(end + 20)]).toEqual(['reach', 'low', 'low']);
    expect(taskLine({ ...fog, body: { ...fog.body, p: [0, 0, end] } }, en, names)).toContain('30');
  });
  it('follow: how near, and how much of it is done', () => {
    const s = fly('parade', { step: 1, count: 3 * HZ });
    expect(taskOf(s)).toBe('follow');
    const line = taskLine(s, en, names);
    expect(line).toContain('26');
    expect(line).toContain('25');
  });
  it('names what a module, a gate, a crash and a change of aircraft ask for', () => {
    const s = fly('modules');
    expect(taskOf(s)).toBe('lowerFrame');
    const bare = { ...s, hoist: { ...s.hoist, pod: -1 } };
    expect(taskOf({ ...bare, story: { ...s.story, step: 1 } })).toBe('takeFrame');
    const winch = { ...s, hoist: { ...s.hoist, pod: 1 } };
    expect(taskOf({ ...winch, story: { ...s.story, step: 2 } })).toBe('takeWinch');
    expect(taskOf({ ...winch, story: { ...s.story, step: 3 }, hoist: { ...winch.hoist, held: 2 } })).toBe('lowerWinch');
    expect(taskOf(fly('express'))).toBe('fly');
    expect(taskOf(fly('crash', { step: 1 }))).toBe('crash');
    expect(taskOf(fly('smoke'))).toBe('skim');
    const near = fly('charge', { step: 1 });
    const step = missionOf('charge').steps[1]!;
    if (step.do !== 'blast') throw new Error('blast');
    const from = (d: number) => ({ ...near, phase: 'flying' as const, body: { ...near.body, p: [step.at[0], step.at[1] + d, step.at[2]] as const } });
    expect(taskLine(from(step.away - 1), en, names)).toBe('Get at least 45\u00a0m away from it.');
    expect(taskLine(from(step.away + 1), en, names)).toBe('Far enough: "BLAST".');
    expect(taskOf({ ...from(step.away + 1), story: { ...near.story, count: 9 } })).toBe('blasted');
  });
  it('sends an empty tank to the water first', () => {
    expect(taskOf(fly('drill'))).toBe('fill');
    expect(taskOf(fly('drill', { step: 1 }))).toBe('fill');
    expect(taskOf({ ...fly('drill', { step: 1 }), load: 0.4 })).toBe('pour');
  });
  it('names the buttons as they are written on them, and counts while filming', () => {
    expect(taskLine(fly('fetch', {}, 'heli'), en, names)).toBe('Hover above the load, "ROPE", then "TAKE".');
    const s = fly('photo', { count: 2 * HZ });
    expect(taskOf(s)).toBe('reach');
    const zone = missionOf('photo').steps[0]!;
    if (!('zone' in zone)) throw new Error('zone');
    expect(taskLine({ ...s, body: { ...s.body, p: zone.zone.p } }, en, names)).toBe('Keep the nose on the target: 50\u00a0%');
    expect(taskLine(fly('parcel', { step: 3 }), en, names)).toBe('');
  });
});
describe('number, distance and time', () => {
  it('stand in one line, with the parts of a task that has more than one', () => {
    const s = fly('cargo', { step: 1 });
    const zone = missionOf('cargo').steps[1]!;
    if (!('zone' in zone)) throw new Error('zone');
    const one = { ...s, items: [itemAt('crate', zone.zone.p), s.items[1]!], body: { ...s.body, p: [s.items[1]!.p[0], s.items[1]!.p[1], s.items[1]!.p[2] + 12] as const } };
    expect(stepLine(one, en)).toBe('Task 2/2 · 12\u00a0m · 1 of 2 done');
    // To the water there is no mark.
    expect(stepLine(fly('drill'), en)).toBe('Task 1/4');
  });
  it('tell full seconds until they are over', () => {
    expect(leftOf(fly('parcel'))).toBeNull();
    const all = missionOf('medicine').limit! * HZ;
    expect(Math.floor(leftOf(fly('medicine'))! / HZ)).toBe(180);
    expect(Math.floor(leftOf({ ...fly('medicine'), clock: all - 1 })! / HZ)).toBe(1);
    expect(leftOf({ ...fly('medicine'), clock: all + 500 })).toBe(0);
  });
  it('belong to the story only', () => {
    expect(inStory(newFlight({ seed: 1 }))).toBe(false);
    expect(inStory(fly('mail'))).toBe(true);
  });
});
