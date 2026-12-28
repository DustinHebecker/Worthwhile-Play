import { compile, type Mountain, type MountainDef } from '../mountain';
import { dunes } from './dunes';
import { gorge } from './gorge';
import { lights } from './lights';
import { mats } from './mats';
import { serpent } from './serpent';
import { springs } from './springs';

/** Ids are part of the save format. */
export const MOUNTAIN_IDS = ['lights', 'serpent', 'gorge', 'springs', 'mats', 'dunes'] as const;
export type MountainId = (typeof MOUNTAIN_IDS)[number];
export const DEFS: Readonly<Record<MountainId, MountainDef>> = { lights, serpent, gorge, springs, mats, dunes };
const made = new Map<MountainId, Mountain>();
/** Worked out when first asked for, then kept. */
export function mountainOf(id: MountainId): Mountain {
  let m = made.get(id);
  if (!m) made.set(id, (m = compile(DEFS[id])));
  return m;
}
