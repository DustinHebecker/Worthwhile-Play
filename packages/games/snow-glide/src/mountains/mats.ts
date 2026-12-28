/** Summer: a slope of brush mats in a meadow. Rollers to pump on, wet mats that run fast, straw bales, warm air over the valley. */
import type { Builder, MountainDef } from '../mountain';
import { each, edge, wood } from './build';

const EDGE = 640;
function place(b: Builder): void {
  wood(b, 40, 600, 9, -4);
  // Bales in rows with gates between them.
  each([[392, -4.5], [392, 4.5], [420, 0], [448, -5.5], [448, 3.5], [476, 1.5], [476, -7.5], [504, 6], [504, -2.5], [532, -6], [532, 2.5]], (x, u) => b.block(x, u, 0.8, 1.7));
  each([[716, -24, 8, 24], [764, 22, 9, 26], [838, -6, 7, 18]], (x, u, r, high) => b.crag(x, u, r, high));
  each([[690, 14], [706, 4], [742, -12], [790, -24], [802, 20], [820, 10], [868, -16], [872, 18]], (x, u) => b.tree(x, u, 1.2));
  wood(b, 940, 1330, 8, -3);
  each([[1138, -4], [1138, 5], [1166, 0.5], [1194, 5.5], [1194, -3.5], [1222, -6.5], [1222, 2], [1250, 6], [1250, -1.5]], (x, u) => b.block(x, u, 0.8, 1.7));
}
export const mats: MountainDef = {
  id: 'mats',
  theme: 'mats',
  edition: 1,
  grade: [[-90, 0.08], [0, 0.18], [40, 0.32], [120, 0.3], [350, 0.24], [400, 0.32], [560, 0.32], [610, 0.2], ...edge(EDGE, 48, 0.12), [760, 0.09], [900, 0.1], [950, 0.26], [1100, 0.26], [1140, 0.32], [1270, 0.3], [1340, 0.14], [1390, 0.02], [1480, -0.06], [1540, 0], [2300, 0]],
  centre: [[-90, 0], [130, 0], [240, 10], [360, 0], [450, 34], [550, -6], [600, 0], [660, 0], [770, 26], [900, 0], [1000, 0], [1100, -14], [1200, 24], [1300, 0], [1390, 0], [2300, 0]],
  half: [[-90, 30], [30, 14], [120, 13], [600, 13], [636, 14], [662, 36], [740, 42], [870, 38], [940, 20], [1000, 14], [1300, 14], [1360, 26], [1450, 80], [2300, 90]],
  piste: [[0, 9], [120, 8], [600, 8.5], [EDGE, 11], [EDGE + 1, 0], [912, 0], [922, 14], [980, 8.5], [1290, 8.5], [1350, 14], [1450, 14], [1470, 0]],
  wall: [[-90, 2], [40, 5], [160, 7], [560, 9], [634, 14], [666, 54], [780, 60], [880, 44], [940, 16], [1000, 7], [1300, 7], [1400, 8], [2300, 30]],
  bank: [[-90, 40], [100, 30], [600, 28], [640, 18], [670, 14], [880, 16], [960, 28], [2300, 120]],
  lane: [[0, 0], [2300, 0]],
  bends: 9,
  waves: [{ from: 130, to: 354, long: 28, high: 1.05 }, { from: 975, to: 1115, long: 28, high: 1.05 }],
  end: 1350,
  launches: [EDGE],
  fields: [[918, 965]],
  lanterns: [120, 240, 360, 480, 620, 760, 900, 1010, 1120, 1240, 1350],
  kickers: [{ x: 588, u: -4, wide: 6, long: 9, high: 1.5 }, { x: 1290, u: 0, wide: 7, long: 9, high: 1.5 }, { x: EDGE, u: 0, wide: 18, long: 14, high: 1.4 }],
  ribs: [],
  // Sprinklers keep these lanes wet: hardly any friction, hardly any hold.
  ice: [{ x: 434, u: 6, long: 60, half: 2.2 }, { x: 540, u: 0, long: 44, half: 2.4 }, { x: 1180, u: -1, long: 66, half: 2.2 }],
  airs: [
    { x: 704, u: -12, r: 14, up: 7, top: 84 },
    { x: 786, u: 16, r: 14, up: 7, top: 80 },
    { x: 866, u: -14, r: 13, up: 6, top: 66 },
    { x: 742, u: 12, r: 12, up: -3, top: 70 }
  ],
  light: [
    { x: 0, horizon: 0xe2f1fb, zenith: 0x4f9be0, sun: 0xfffbee, power: 2.7, shade: 0xc4e0f0, ambient: 1.25, from: [0.35, 0.7, 0.75] },
    { x: 700, horizon: 0xf4ecd6, zenith: 0x5a9cdc, sun: 0xfff2d2, power: 2.7, shade: 0xc6dcea, ambient: 1.25, from: [0.4, 0.76, 0.58] },
    { x: 1350, horizon: 0xffd79c, zenith: 0x6e93cc, sun: 0xffd48e, power: 2.6, shade: 0xc8ccde, ambient: 1.25, from: [0.45, 0.84, 0.36] }
  ],
  place
};
