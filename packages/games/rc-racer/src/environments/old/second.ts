/**
 * The second layouts (released for a few hours on 2026-12-24), kept for races saved there: the same roads, lined like today's, in an
 * otherwise bare place. Never offered for new races.
 */
import { ATTIC_THIRD } from './third/attic';
import { BATHROOM_THIRD } from './third/bathroom';
import { BUILDING_SITE_THIRD } from './third/building-site';
import { FACTORY_THIRD } from './third/factory';
import { FIELD_THIRD } from './third/field';
import { GARDEN_THIRD } from './third/garden';
import { KIDS_ROOM_THIRD } from './third/kids-room';
import { STREET_THIRD } from './third/street';
import { layTrack, type Plan } from '../../plan';
import type { TrackDef } from '../../track';
import { pads } from '../things';
import type { Environment, Makeshift } from '../types';
import { ATTIC_OLD } from './attic';
import { BATHROOM_OLD } from './bathroom';
import { BUILDING_SITE_OLD } from './building-site';
import { FACTORY_OLD } from './factory';
import { FIELD_OLD } from './field';
import { GARDEN_OLD } from './garden';
import { KIDS_ROOM_OLD } from './kids-room';
import { STREET_OLD } from './street';

function second(now: Environment, first: Environment, area: Environment['area'], plan: Omit<Plan, 'pads'>, on: Partial<TrackDef>): Environment {
  const { border, post, pennants, mark, obstacles, worn } = now.makeshift as Makeshift;
  return {
    ...first,
    id: `${now.id.replace('-third', '')}-second`,
    area,
    colours: { ...first.colours, ...(now.id.startsWith('kids-room') ? { ground: 0xc9a06e } : {}) },
    tracks: [{ ...layTrack({ ...plan, pads: [] }), ...on, legacy: true }],
    makeshift: { border, post, pennants, mark, ...(obstacles ? { obstacles } : {}), ...(worn ? { worn } : {}) },
    props: []
  };
}

export const SECOND: readonly Environment[] = [
  second(KIDS_ROOM_THIRD, KIDS_ROOM_OLD, { w: 18, d: 13.4, h: 4 }, { id: 'kids-room-2', width: 1.8, gates: 16, pace: 0.82, base: 'floor', start: [4.8, 1.45], corners: [[16.4, 1.45, 1.6], [16.4, 11.4, 1.6], [12.5, 11.4, 1.5], [12.5, 4.4, 1.5], [9, 4.4, 1.5], [9, 11.3, 1.5], [1.6, 11.3, 1.5], [1.6, 7, 1.5], [5.6, 7, 1.4], [5.6, 4.2, 1.35], [1.6, 4.2, 1.35], [1.6, 1.45, 1.35]] }, {
    surfaces: [{ surface: 'carpet', rect: [0.35, 3.0, 7.1, 8.2] }],
    ramps: [{ sample: 56, length: 1.2, height: 0.15 }],
    profile: [[336, 0], [378, 0.9], [428, 0.9], [484, 0]],
    obstacles: [{ sample: 270, offset: -0.12, radius: 0.3 }],
    pads: [...pads(20, ['turbo', 'rocket', 'oil']), ...pads(168, ['spring', 'turbo', 'rocket']), ...pads(416, ['oil', 'spring', 'turbo'])]
  }),
  second(GARDEN_THIRD, GARDEN_OLD, { w: 19, d: 15, h: 0 }, { id: 'garden-2', width: 1.8, gates: 16, pace: 0.88, base: 'grass', start: [5.4, 1.5], corners: [[17.2, 1.5, 2], [17.2, 13.2, 2.2], [12.8, 13.2, 1.9], [12.8, 5.3, 1.8], [8.6, 5.3, 1.8], [8.6, 10.2, 1.7], [5.4, 13.2, 1.9], [1.7, 13.2, 1.5], [1.7, 1.5, 1.9]] }, {
    surfaces: [ { surface: 'floor', rect: [2.2, 0.25, 16.0, 2.75] }, { surface: 'gravel', rect: [9.3, 4.1, 12.1, 6.5] } ],
    ramps: [{ sample: 68, length: 1.2, height: 0.15 }],
    profile: [[134, 0], [156, 0.42], [174, 0.42], [196, 0]],
    obstacles: [{ sample: 528, offset: 0.12, radius: 0.28 }],
    pads: [...pads(22, ['rocket', 'turbo', 'spring']), ...pads(236, ['turbo', 'oil', 'rocket']), ...pads(464, ['oil', 'spring', 'turbo'])]
  }),
  second(BATHROOM_THIRD, BATHROOM_OLD, { w: 16.5, d: 13, h: 4 }, { id: 'bathroom-2', width: 1.7, gates: 14, pace: 0.8, base: 'tiles', start: [11.8, 1.5], corners: [[1.6, 1.5, 1.6], [1.6, 11.4, 1.6], [6.2, 11.4, 1.6], [6.2, 4.9, 1.6], [10.4, 4.9, 1.6], [10.4, 11.4, 1.6], [14.9, 11.4, 1.7], [14.9, 1.5, 1.6]] }, {
    surfaces: [ { surface: 'carpet', rect: [6.9, 3.9, 9.7, 5.9] }, { surface: 'water', rect: [11.4, 10.6, 13.2, 12.2] }, { surface: 'water', rect: [0.8, 8.0, 2.2, 9.3] } ],
    ramps: [{ sample: 52, length: 1.1, height: 0.14 }],
    profile: [[236, 0], [254, 0.36], [262, 0.36], [280, 0]],
    obstacles: [{ sample: 140, offset: 0.1, radius: 0.27 }],
    pads: [...pads(14, ['turbo', 'spring', 'rocket'], 0.47), ...pads(200, ['oil', 'turbo', 'spring'], 0.47), ...pads(364, ['rocket', 'oil', 'turbo'], 0.47)]
  }),
  second(BUILDING_SITE_THIRD, BUILDING_SITE_OLD, { w: 18, d: 17, h: 0 }, { id: 'building-site-2', width: 1.8, gates: 16, pace: 0.88, base: 'sand', start: [4.6, 1.6], corners: [[16.3, 1.6, 1.8], [16.3, 6.4, 1.7], [10.6, 6.4, 1.7], [10.6, 10.3, 1.7], [16.3, 10.3, 1.7], [16.3, 15.2, 1.8], [1.7, 15.2, 1.8], [1.7, 10, 1.6], [6.6, 10, 1.6], [6.6, 5.4, 1.6], [1.7, 5.4, 1.6], [1.7, 1.6, 1.5]] }, {
    surfaces: [ { surface: 'floor', rect: [2.8, 0.55, 14.6, 2.65] }, { surface: 'floor', rect: [12.2, 5.35, 15.0, 7.45] }, { surface: 'gravel', rect: [9.5, 7.3, 11.9, 9.6] }, { surface: 'floor', rect: [3.4, 14.15, 15.0, 16.25] }, { surface: 'floor', rect: [5.55, 6.2, 7.65, 9.0] } ],
    profile: [[340, 0], [360, 0.42], [378, 0.42], [379, 0]],
    obstacles: [{ sample: 428, offset: -0.12, radius: 0.28 }],
    pads: [...pads(18, ['spring', 'turbo', 'rocket']), ...pads(306, ['oil', 'rocket', 'turbo']), ...pads(570, ['turbo', 'oil', 'spring'])]
  }),
  second(STREET_THIRD, STREET_OLD, { w: 20, d: 15.4, h: 0 }, { id: 'street-2', width: 1.9, gates: 16, pace: 0.82, base: 'floor', start: [15.2, 1.7], corners: [[1.8, 1.7, 1.7], [1.8, 5.9, 1.7], [7.4, 5.9, 1.6], [7.4, 9.5, 1.6], [1.8, 9.5, 1.6], [1.8, 13.3, 1.7], [18.2, 13.3, 2], [18.2, 9, 1.9], [12.2, 9, 1.7], [12.2, 5.2, 1.7], [18.2, 5.2, 1.6], [18.2, 1.7, 1.5]] }, {
    surfaces: [ { surface: 'water', rect: [6.5, 7.0, 8.3, 8.5] }, { surface: 'leaves', rect: [11.1, 5.8, 13.4, 8.5] } ],
    profile: [[28, 0], [42, 0.26], [70, 0.26], [71, 0]],
    obstacles: [{ sample: 446, offset: 0.12, radius: 0.3 }],
    pads: [...pads(12, ['turbo', 'rocket', 'spring'], 0.55), ...pads(268, ['spring', 'oil', 'turbo'], 0.55), ...pads(540, ['rocket', 'turbo', 'oil'], 0.55)]
  }),
  second(ATTIC_THIRD, ATTIC_OLD, { w: 15, d: 14.8, h: 3.8 }, { id: 'attic-2', width: 1.8, gates: 14, pace: 0.8, base: 'floor', start: [4.8, 1.6], corners: [[13.3, 1.6, 1.7], [13.3, 5.5, 1.7], [5.4, 5.5, 1.7], [5.4, 9.3, 1.7], [13.3, 9.3, 1.7], [13.3, 13.2, 1.7], [1.7, 13.2, 1.8], [1.7, 1.6, 1.7]] }, {
    surfaces: [ { surface: 'dust', rect: [11.6, 2.8, 14.5, 5.0] }, { surface: 'dust', rect: [0.6, 10.4, 3.0, 14.3] }, { surface: 'dust', rect: [4.4, 5.8, 6.6, 9.0] } ],
    ramps: [{ sample: 34, length: 1.1, height: 0.14 }],
    profile: [[452, 0], [476, 0.52], [490, 0.52], [514, 0]],
    obstacles: [{ sample: 372, offset: -0.12, radius: 0.28 }],
    pads: [...pads(12, ['turbo', 'spring', 'oil']), ...pads(144, ['rocket', 'turbo', 'spring']), ...pads(340, ['oil', 'rocket', 'turbo'])]
  }),
  second(FIELD_THIRD, FIELD_OLD, { w: 21, d: 16.8, h: 0 }, { id: 'field-2', width: 1.9, gates: 16, pace: 0.86, base: 'earth', start: [6.4, 1.9], corners: [[18.9, 1.9, 2.4], [18.9, 14.8, 2.2], [14.2, 14.8, 1.9], [10.6, 6.2, 2], [6.8, 14.8, 1.9], [2, 14.8, 1.9], [2, 1.9, 2.3]] }, {
    surfaces: [ { surface: 'mud', rect: [9.2, 7.9, 12.2, 10.6] }, { surface: 'mud', rect: [2.9, 13.6, 5.5, 16.0] } ],
    ramps: [{ sample: 58, length: 1.2, height: 0.16 }],
    profile: [[484, 0], [508, 0.55], [526, 0.55], [550, 0]],
    obstacles: [{ sample: 302, offset: 0.12, radius: 0.32 }],
    pads: [...pads(22, ['turbo', 'rocket', 'spring'], 0.55), ...pads(196, ['oil', 'turbo', 'rocket'], 0.55), ...pads(400, ['spring', 'oil', 'turbo'], 0.55)]
  }),
  second(FACTORY_THIRD, FACTORY_OLD, { w: 20, d: 16, h: 5 }, { id: 'factory-2', width: 1.8, gates: 16, pace: 0.82, base: 'floor', start: [15.2, 1.6], corners: [[1.7, 1.6, 1.7], [1.7, 14.2, 1.8], [6, 14.2, 1.8], [6, 8.6, 1.7], [10.2, 8.6, 1.7], [10.2, 14.2, 1.7], [18.2, 14.2, 1.8], [18.2, 9.4, 1.7], [13.8, 9.4, 1.6], [13.8, 5.4, 1.6], [18.2, 5.4, 1.6], [18.2, 1.6, 1.5]] }, {
    ramps: [{ sample: 442, length: 1.1, height: 0.14 }],
    profile: [[150, 0], [174, 0.5], [192, 0.5], [193, 0]],
    obstacles: [{ sample: 94, offset: 0.12, radius: 0.28 }],
    belts: [ { rect: [7.6, 0.72, 10.6, 2.48], v: [-1.5, 0] }, { rect: [0.82, 10.4, 2.58, 12.2], v: [0.8, 0] } ],
    pads: [...pads(10, ['turbo', 'spring', 'oil']), ...pads(312, ['rocket', 'turbo', 'spring']), ...pads(540, ['oil', 'rocket', 'turbo'])]
  })
];
