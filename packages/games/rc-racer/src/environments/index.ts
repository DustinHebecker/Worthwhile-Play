import { ATTIC } from './attic';
import { BATHROOM } from './bathroom';
import { BUILDING_SITE } from './building-site';
import { FACTORY } from './factory';
import { FIELD } from './field';
import { GARDEN } from './garden';
import { KIDS_ROOM } from './kids-room';
import { KIDS_ROOM_OLD } from './old/kids-room';
import { STREET } from './street';
import type { Environment } from './types';

export type { BorderItem, Carrier, Environment, Makeshift, Prop } from './types';

/** Shipped environments, in menu order. The old ones carry only layouts of saved races (`legacy`). */
export const ENVIRONMENTS: readonly Environment[] = [KIDS_ROOM, GARDEN, BATHROOM, BUILDING_SITE, STREET, ATTIC, FIELD, FACTORY, KIDS_ROOM_OLD];
