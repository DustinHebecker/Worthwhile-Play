/** Down a glacier in a pipe of blue ice: six great banked bends, crevasses to fly over, a gate of ice. */
import type { Builder, MountainDef } from '../mountain';
import { each, edge } from './build';

const EDGE = 610;
function place(b: Builder): void {
  // Blocks of ice on the inner side of the bends: the quick line goes high through the banking.
  each([[176, 6, 1, 1.6], [306, -6, 1, 1.6], [372, 1, 1, 1.4], [436, 6.5, 1.1, 1.6], [505, -4, 1, 1.4], [1000, 6, 1, 1.6], [1052, -1, 1, 1.4], [1120, -6.5, 1.1, 1.6], [1182, 3, 1, 1.4], [1246, 6.5, 1, 1.6]], (x, u, r, long) => b.block(x, u, r, long));
  b.bridge(240, 13, 1.8, 3);
  b.bridge(1185, 13, 1.8, -3);
  // The broken ice: high teeth in rows, lanes between them.
  each([[676, -22, 8, 30], [682, 14, 9, 34], [724, -4, 8, 26], [742, 30, 8, 30], [768, -30, 9, 34], [790, 8, 9, 30], [836, -14, 8, 24], [844, 24, 8, 26], [884, 4, 6, 15]], (x, u, r, high) => b.crag(x, u, r, high));
  b.bridge(812, 40, 2.6, 6);
  // Teeth on the shoulders above the pipe.
  for (let x = 90; x < 560; x += 46) for (const s of [-1, 1]) b.crag(x + b.rng.next() * 20, s * (b.half(x) + 26 + b.rng.next() * 20), 4 + b.rng.next() * 3, 9 + b.rng.next() * 8);
  for (let x = 960; x < 1330; x += 46) for (const s of [-1, 1]) b.crag(x + b.rng.next() * 20, s * (b.half(x) + 28 + b.rng.next() * 20), 4 + b.rng.next() * 3, 8 + b.rng.next() * 7);
}
export const serpent: MountainDef = {
  id: 'serpent',
  theme: 'glacier',
  edition: 1,
  grade: [[-90, 0.1], [0, 0.18], [50, 0.34], [150, 0.42], [430, 0.42], [560, 0.3], [595, 0.18], ...edge(EDGE, 48, 0.12), [720, 0.09], [900, 0.1], [950, 0.3], [1010, 0.42], [1250, 0.42], [1340, 0.26], [1400, 0.12], [1450, 0.02], [1540, -0.06], [1600, 0], [2300, 0]],
  centre: [[-90, 0], [60, 0], [170, 44], [300, -44], [430, 44], [550, 0], [640, 0], [760, 20], [890, 0], [990, 42], [1115, -42], [1240, 42], [1340, 4], [1420, 4], [2300, 4]],
  half: [[-90, 30], [30, 14], [90, 11], [560, 11], [600, 13], [626, 36], [700, 40], [870, 34], [930, 18], [980, 11], [1290, 11], [1370, 20], [1460, 80], [2300, 90]],
  piste: [[0, 9], [90, 10.5], [560, 10.5], [610, 11], [611, 0], [905, 0], [925, 14], [980, 10.5], [1290, 10.5], [1380, 14], [1480, 14], [1500, 0]],
  wall: [[-90, 3], [40, 8], [120, 17], [560, 17], [606, 20], [636, 74], [760, 84], [870, 60], [930, 22], [980, 17], [1290, 16], [1400, 10], [2300, 40]],
  bank: [[-90, 40], [60, 20], [130, 7], [560, 7], [605, 12], [900, 14], [980, 7], [1290, 7], [1400, 30], [2300, 120]],
  lane: [[0, 0], [2300, 0]],
  bends: 14,
  end: 1400,
  launches: [EDGE],
  fields: [[905, 960]],
  lanterns: [110, 235, 365, 490, 600, 740, 880, 1050, 1180, 1300, 1400],
  kickers: [{ x: EDGE, u: 0, wide: 18, long: 14, high: 1.4 }],
  ribs: [],
  ice: [{ x: 236, u: 0, long: 46, half: 5 }, { x: 366, u: 0, long: 46, half: 5 }, { x: 1052, u: 0, long: 44, half: 5 }, { x: 1180, u: 0, long: 44, half: 5 }, { x: 770, u: 0, long: 120, half: 12 }],
  airs: [{ x: 660, u: 26, r: 13, up: 5.5, top: 72 }, { x: 750, u: -12, r: 12, up: 5, top: 62 }, { x: 858, u: 4, r: 12, up: 4.5, top: 50 }],
  light: [
    { x: 0, horizon: 0xdcefff, zenith: 0x3f7fc4, sun: 0xfffbf0, power: 3.1, shade: 0x9fd0f5, ambient: 1.3, from: [0.3, 0.8, 0.6] },
    { x: 600, horizon: 0xe6f0fb, zenith: 0x4a86c6, sun: 0xfff4dc, power: 3, shade: 0x9cc9f2, ambient: 1.3, from: [0.35, 0.82, 0.5] },
    { x: 1400, horizon: 0xffdcb4, zenith: 0x5a7fbe, sun: 0xffd296, power: 2.6, shade: 0xa4bcf0, ambient: 1.3, from: [0.45, 0.84, 0.3] }
  ],
  place
};
