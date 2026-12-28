import { compile, type Mountain, type MountainDef } from '../mountain';
import { lights } from './lights';

/** Ids are part of the save format. */
export const MOUNTAIN_IDS = ['lights'] as const;
export type MountainId = (typeof MOUNTAIN_IDS)[number];
const DEFS: Readonly<Record<MountainId, MountainDef>> = { lights };
const made = new Map<MountainId, Mountain>();
/** Worked out when first asked for, then kept. */
export function mountainOf(id: MountainId): Mountain {
  let m = made.get(id);
  if (!m) made.set(id, (m = compile(DEFS[id])));
  return m;
}
