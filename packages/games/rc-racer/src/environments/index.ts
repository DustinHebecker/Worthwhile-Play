import { ATTIC } from './attic';
import { BATHROOM } from './bathroom';
import { BUILDING_SITE } from './building-site';
import { CAR_PARK } from './car-park';
import { FACTORY } from './factory';
import { FIELD } from './field';
import { GARDEN } from './garden';
import { KIDS_ROOM } from './kids-room';
import { KITCHEN } from './kitchen';
import { SKATE_PARK } from './skate-park';
import { STREET } from './street';
import { TREE_HOUSE } from './tree-house';
import { ATTIC_OLD } from './old/attic';
import { BATHROOM_OLD } from './old/bathroom';
import { BUILDING_SITE_OLD } from './old/building-site';
import { FACTORY_OLD } from './old/factory';
import { FIELD_OLD } from './old/field';
import { GARDEN_OLD } from './old/garden';
import { KIDS_ROOM_OLD } from './old/kids-room';
import { STREET_OLD } from './old/street';
import { SECOND } from './old/second';
import { GARDEN_THIRD } from './old/third/garden';
import { STREET_THIRD } from './old/third/street';
import { ATTIC_THIRD } from './old/third/attic';
import { FIELD_THIRD } from './old/third/field';
import { FACTORY_THIRD } from './old/third/factory';
import { KIDS_ROOM_THIRD } from './old/third/kids-room';
import { BATHROOM_THIRD } from './old/third/bathroom';
import { BUILDING_SITE_THIRD } from './old/third/building-site';
import type { Environment } from './types';

export type { BorderItem, Carrier, Deck, Environment, Fire, Makeshift, MoverLook, Prop } from './types';

/** Shipped environments, in menu order. The old ones carry only layouts of saved races (`legacy`). */
export const ENVIRONMENTS: readonly Environment[] = [KIDS_ROOM, GARDEN, BATHROOM, BUILDING_SITE, STREET, ATTIC, FIELD, FACTORY, TREE_HOUSE, CAR_PARK, SKATE_PARK, KITCHEN, KIDS_ROOM_OLD, GARDEN_OLD, BATHROOM_OLD, BUILDING_SITE_OLD, STREET_OLD, ATTIC_OLD, FIELD_OLD, FACTORY_OLD, ...SECOND, KIDS_ROOM_THIRD, BATHROOM_THIRD, BUILDING_SITE_THIRD, GARDEN_THIRD, STREET_THIRD, ATTIC_THIRD, FIELD_THIRD, FACTORY_THIRD];
