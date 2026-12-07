import { eraNow, type Compiled } from './compile';
import type { AdventureState, Cond } from './types';

/** Own-property read of a state record (`flags`, `hints`, `stages`): never an inherited `Object.prototype` member. */
export const own = (record: Readonly<Record<string, number>>, key: string): number => (Object.hasOwn(record, key) ? (record[key] as number) : 0);

/**
 * Whether a condition holds. Time-room conditions (`obj`, `room` without `stages`) and era links need the compiled
 * adventure (state names, stage counts, eras); without it they are false.
 */
export function holds(cond: Cond, s: AdventureState, c?: Compiled): boolean {
  if ('all' in cond) return cond.all.every((x) => holds(x, s, c));
  if ('any' in cond) return cond.any.some((x) => holds(x, s, c));
  if ('not' in cond) return !holds(cond.not, s, c);
  if ('flag' in cond) {
    const v = own(s.flags, cond.flag);
    if (cond.eq === undefined && cond.gte === undefined && cond.lte === undefined) return v !== 0;
    return (cond.eq === undefined || v === cond.eq) && (cond.gte === undefined || v >= cond.gte) && (cond.lte === undefined || v <= cond.lte);
  }
  if ('has' in cond) return s.items.includes(cond.has);
  if ('used' in cond) return s.used.includes(cond.used);
  if ('knows' in cond) return s.clues.includes(cond.knows);
  if ('visited' in cond) return s.visited.includes(cond.visited);
  if ('in' in cond) return s.scene === cond.in;
  if ('obj' in cond) {
    const run = s.time?.room;
    const o = c?.objects.get(cond.obj);
    // An object of another room is not among the run's objects.
    if (!run || !o || !Object.hasOwn(run.objects, cond.obj)) return false;
    return Math.floor((run.objects[cond.obj] as number) / o.every) === o.index.get(cond.is);
  }
  if ('link' in cond) {
    // A derived era fact exists from its era on (forward causality, § 9.6): earlier eras never see it.
    const link = c?.links.get(cond.link);
    return link !== undefined && c !== undefined && eraNow(c, s.scene) >= (c.eras.get(link.era) ?? 0) && holds(link.when, s, c);
  }
  if ('room' in cond) {
    const need = cond.stages ?? c?.rooms.get(cond.room)?.def.stages.length;
    return need !== undefined && own(s.time?.stages ?? {}, cond.room) >= need;
  }
  return s.goalsDone.includes(cond.goal);
}
