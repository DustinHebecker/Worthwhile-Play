import { layTrack } from '../plan';
import type { BorderItem, Environment } from './types';

const ONE = 1.5;
const ROOF = 3;
const KERB: readonly BorderItem[] = [{ shape: 'box', w: 0.9, d: 0.18, h: 0.13, colours: [0xf2c230, 0x2b2e33], look: 'concrete', often: 1 }];

export const CAR_PARK: Environment = {
  id: 'car-park',
  area: { w: 37, d: 23, h: 0 },
  colours: { sky: 0xb9cfe0, ground: 0x6b7076, wall: 0xffffff, barrier: 0x8d949b, road: 0x5c6066, surfaces: {} },
  looks: { ground: 'asphalt', road: 'asphalt', barrier: 'concrete', stripe: 0x7a5030 },
  props: [],
  tracks: [
    layTrack({
      id: 'car-park-4',
      width: 3,
      gates: 44,
      pace: 1,
      base: 'floor',
      layered: true,
      start: [14.6, 2.8],
      corners: [
        [34.2, 2.8, 2.4],
        [34.2, 17, 2.3],
        [24, 17, 2.3],
        [24, 11.4, 2.3],
        [4, 11.4, 3.4],
        [4, 18.2, 3.4],
        [10.8, 18.2, 3.4],
        [10.8, 11.4, 3.4],
        [4, 11.4, 3.4],
        [4, 18.2, 3.4],
        [30.4, 18.2, 2.4],
        [30.4, 7.2, 2.2],
        [3.4, 7.2, 2.1],
        [3.4, 2.8, 2.1]
      ],
      widths: [[[14.6, 2.8], 3.4], [[18.6, 2.8], 3.2], [[21, 2.8], 1.9], [[27, 2.8], 1.9], [[30, 2.8], 3.2], [[34.2, 9], 3], [[29, 17], 3], [[24, 14.2], 2.8], [[20, 11.4], 3], [[12, 11.4], 2.4], [[12.4, 18.2], 2.4], [[18, 18.2], 4.2], [[25, 18.2], 4.2], [[30.4, 14], 2.6], [[30.4, 9.6], 3], [[22, 7.2], 3], [[8, 7.2], 2.6]],
      heights: [[[19.8, 2.8], 0], [[23, 2.8], 0.62], [[26.8, 2.8], 0.62], [[26.8, 2.8], 0], [[12.5, 11.4], 0], [[12.5, 18.2], ROOF], [[30.4, 13], ROOF], [[30.4, 13], ONE], [[14, 7.2], ONE], [[5.2, 7.2], 0]],
      pits: [[[30.4, 13], [30.4, 11]]],
      pads: [[[17.2, 2.8], 'turbo', 'rocket', 'oil'], [[17, 11.4], 'spikes', 'turbo', 'rocket'], [[14.4, 18.2], 'tape', 'spring', 'turbo'], [[25, 7.2], 'fan', 'oil', 'bumper']],
      ways: [
        { instead: [1, 3], corners: [[34.2, 11.4, 1.8]], widths: [[[31.6, 11.4], 1.6], [[30, 11.4], 0.9], [[26.5, 11.4], 0.9], [[25, 11.4], 2]] },
        { instead: [10, 11], corners: [[23.4, 18.2, 1.8], [23.4, 7.2, 1.8]], widths: [[[23.4, 15.4], 1.8], [[23.4, 9.6], 2]], heights: [[[23.4, 13.8], ROOF], [[23.4, 13.8], ONE]], pits: [[[23.4, 13.8], [23.4, 11.2]]] },
        { instead: [12, 13], corners: [[10.4, 7.2, 1.6], [10.4, 2.8, 1.6]], widths: [[[10.4, 5], 1.6]], heights: [[[10.4, 5.4], 0.8], [[10.4, 5.4], 0]] }
      ]
    })
  ],
  makeshift: { border: KERB, post: { shape: 'cylinder', w: 0.1, d: 0.1, h: 1.8, colour: 0x7a5636, look: 'wood' }, pennants: [0xd23c3c], mark: 0xf1e6cf }
};
