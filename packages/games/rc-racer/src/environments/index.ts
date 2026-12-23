import { BATHROOM } from './bathroom';
import { GARDEN } from './garden';
import { KIDS_ROOM } from './kids-room';
import type { Environment } from './types';

export type { Environment, Prop } from './types';

/** Shipped environments, in menu order. */
export const ENVIRONMENTS: readonly Environment[] = [KIDS_ROOM, GARDEN, BATHROOM];
