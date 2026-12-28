/** The first mountain: over open snow and through a wood to the edge, by glider through the gorge, down to the village at dusk. */
import type { Builder, MountainDef } from '../mountain';

const EDGE = 560;

function place(b: Builder): void {
  const { rng } = b;
  // Woods on both sides, thin at the top, close from 380 on and again above the village.
  const wood = (from: number, to: number, step: number, inside: number) => {
    for (let x = from; x < to; x += step * (0.6 + rng.next() * 0.8))
      for (const side of [-1, 1]) {
        const u = b.half(x) - inside + rng.next() ** 1.4 * 52;
        if (u > b.piste(x) + 3.2) b.tree(x, side * u, 0.75 + rng.next() * 0.75);
      }
  };
  wood(70, 250, 6, 2);
  wood(250, 545, 2.4, 3);
  wood(1130, 1470, 2.6, 3);
  wood(1500, 1700, 7, -14);
  // Open snow: single rocks beside the ideal line.
  for (const [x, u, r] of [[96, 5, 1.2], [128, -4, 1.4], [168, 3, 1.5], [186, -7, 1.1], [214, 0, 1.4]] as const) b.rock(x, u, r);
  // The rib: rocks on its back. Right of it the narrow gully, left the piste.
  for (const [x, u, r] of [[262, -4, 1.9], [284, -4, 2.2], [312, -4.5, 2], [338, -4, 2.3]] as const) b.rock(x, u, r);
  for (const [x, u] of [[300, 9.5], [326, 2.6], [348, 10]] as const) b.tree(x, u, 0.9);
  // The wood on the piste: groups with gaps of at least seven metres.
  for (const [x, u] of [[402, -3], [404, -5.4], [430, 4.5], [432, 7], [431, -8.5], [458, -1], [460, 1.4], [486, 6.6], [485, -6.8], [508, 0]] as const) b.tree(x, u, 0.95);
  // The gorge: teeth of rock, and two bridges to go under or over.
  for (const [x, u, r, high] of [[640, -20, 9, 30], [668, 22, 10, 34], [716, 0, 8, 22], [750, -28, 10, 40], [806, 20, 9, 27], [850, -14, 9, 24], [890, 26, 10, 34], [938, -22, 8, 22], [972, 12, 6.5, 14]] as const) b.crag(x, u, r, high);
  b.bridge(776, 52, 2.8, 5);
  b.bridge(915, 27, 2.4, -6);
  for (const [x, u, r] of [[690, -6, 1.6], [735, 12, 1.8], [826, 5, 1.5], [870, 9, 1.7], [958, -8, 1.4]] as const) b.rock(x, u, r);
  // Down to the village.
  for (const [x, u] of [[1192, 4], [1194, 6.4], [1226, -4.5], [1228, -7], [1262, 1], [1300, -6], [1302, 6.6], [1338, 0], [1340, 2.4], [1378, -5], [1380, -2.6]] as const) b.tree(x, u, 0.95);
  for (const [x, u, r] of [[1246, 8, 1.3], [1318, 9.5, 1.3], [1406, 6, 1.3]] as const) b.rock(x, u, r);
}

export const lights: MountainDef = {
  id: 'lights',
  theme: 'snow',
  // Edition 2: the glider dives and climbs, legs give speed.
  edition: 2,
  grade: [[-90, 0.1], [0, 0.16], [40, 0.3], [120, 0.36], [170, 0.46], [230, 0.3], [300, 0.34], [400, 0.32], [500, 0.3], [545, 0.2], [EDGE, 0.1], [EDGE + 0.5, 1], [EDGE + 4, 5.6], [EDGE + 11, 5.6], [EDGE + 15, 0.12], [700, 0.09], [1000, 0.09], [1046, 0.05], [1105, 0.06], [1140, 0.28], [1240, 0.35], [1330, 0.3], [1430, 0.28], [1490, 0.12], [1540, 0.02], [1640, -0.06], [1700, 0], [2300, 0]],
  centre: [[-90, 0], [40, 0], [130, 16], [230, -8], [330, -20], [430, 8], [540, 0], [620, 0], [760, 34], [900, -6], [1040, 12], [1130, 12], [1230, 40], [1340, 4], [1440, 22], [1520, 22], [2300, 22]],
  half: [[-90, 30], [30, 14], [120, 15], [260, 17], [360, 17], [420, 13], [545, 13], [575, 34], [640, 40], [980, 36], [1050, 26], [1130, 18], [1220, 14], [1420, 14], [1480, 26], [1560, 80], [2300, 90]],
  piste: [[0, 9], [250, 8], [262, 8], [520, 9], [548, 10], [560, 10], [561, 0], [1038, 0], [1045, 16], [1110, 14], [1140, 9], [1450, 9], [1490, 14], [1580, 14], [1600, 0]],
  wall: [[-90, 3], [40, 8], [160, 12], [300, 17], [520, 15], [556, 20], [585, 82], [700, 96], [940, 78], [1040, 34], [1130, 18], [1400, 16], [1500, 12], [1600, 14], [2300, 40]],
  bank: [[-90, 40], [100, 24], [520, 22], [560, 18], [600, 13], [980, 14], [1060, 24], [1400, 24], [2300, 120]],
  lane: [[0, 0], [215, 0], [250, 4.6], [365, 4.6], [400, 1], [540, 0], [2300, 0]],
  end: 1500,
  launches: [EDGE],
  fields: [[1042, 1118]],
  lanterns: [120, 250, 390, 540, 700, 860, 1040, 1180, 1330, 1500],
  kickers: [
    { x: 352, u: -11.5, wide: 5, long: 9, high: 1.5 },
    { x: 1282, u: -2.5, wide: 5, long: 8, high: 1.3 },
    { x: EDGE, u: 0, wide: 18, long: 14, high: 1.4 }
  ],
  ribs: [{ from: 244, to: 372, u: -4.2, half: 5.4, high: 4.6 }],
  ice: [{ x: 196, u: 3, long: 30, half: 3.6 }, { x: 1356, u: 5, long: 26, half: 3 }, { x: 838, u: 0, long: 90, half: 12 }],
  airs: [
    { x: 676, u: -24, r: 13, up: 5.2, top: 74 },
    { x: 822, u: 24, r: 13, up: 5.4, top: 70 },
    { x: 960, u: -14, r: 12, up: 4.6, top: 52 },
    { x: 745, u: 4, r: 13, up: -2.6, top: 60 }
  ],
  light: [
    { x: 0, horizon: 0xffe3bd, zenith: 0x5b8fc9, sun: 0xfff0d2, power: 3, shade: 0xa9c8f0, ambient: 1.25, from: [0.25, 0.86, 0.42] },
    { x: 560, horizon: 0xffd3a0, zenith: 0x5a84c0, sun: 0xffdca6, power: 3, shade: 0x9dbdf0, ambient: 1.2, from: [0.35, 0.86, 0.36] },
    { x: 1040, horizon: 0xf7a97e, zenith: 0x4a5f9e, sun: 0xffb375, power: 2.5, shade: 0x9dafe6, ambient: 1.3, from: [0.45, 0.85, 0.26] },
    { x: 1500, horizon: 0xc98aa0, zenith: 0x263a70, sun: 0xff9d86, power: 1.15, shade: 0xa3b2ea, ambient: 1.55, from: [0.55, 0.82, 0.18] }
  ],
  place
};
