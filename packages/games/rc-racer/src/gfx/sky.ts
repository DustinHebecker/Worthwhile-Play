/** Sky and light around the scene (pure pixels): a sky with clouds, or a room with bright windows and lamps to be mirrored. */
import { noise } from './textures';

const channel = (c: number, k: number): number => (c >> (16 - 8 * k)) & 255;

/** Equirectangular RGBA image, `w` × `w / 2`; row 0 is straight down. `colour` is the horizon (open air) or the walls. */
export function drawSky(open: boolean, colour: number, floor: number, w: number): Uint8Array {
  const h = w / 2;
  const out = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / w;
      const up = ((j + 0.5) / h) * 2 - 1;
      const k = (j * w + i) * 4;
      const px = [0, 0, 0];
      if (up < 0) for (let c = 0; c < 3; c++) px[c] = channel(floor, c) * (0.55 + 0.45 * (1 + up));
      else if (open) {
        const t = Math.pow(up, 0.55);
        const zenith = [72, 128, 196];
        const v = up * 2.2 + 0.05;
        const cloud = Math.max(0, noise(u, v, 7, 5, 3) * 0.55 + noise(u, v, 15, 11, 5) * 0.28 + noise(u, v, 31, 23, 7) * 0.17 - 0.5) * 3.4 * Math.min(1, up * 7) * (1 - up * 0.6);
        // A warm sun patch where the light comes from.
        const du = Math.min(Math.abs(u - 0.12), 1 - Math.abs(u - 0.12));
        const sun = Math.exp(-(du * du * 90 + (up - 0.62) ** 2 * 26));
        for (let c = 0; c < 3; c++) {
          const base = channel(colour, c) * (1 - t) + (zenith[c] as number) * t;
          px[c] = base + (252 - base) * Math.min(0.92, cloud) + sun * [120, 104, 70][c]!;
        }
      } else {
        const pane = up > 0.12 && up < 0.62 && ((u > 0.05 && u < 0.2) || (u > 0.3 && u < 0.42) || (u > 0.72 && u < 0.84));
        const lamp = up > 0.86;
        const f = 0.62 + up * 0.2;
        for (let c = 0; c < 3; c++) px[c] = pane ? 255 : lamp ? [255, 248, 230][c]! : channel(colour, c) * f;
      }
      for (let c = 0; c < 3; c++) out[k + c] = Math.max(0, Math.min(255, Math.round(px[c] as number)));
      out[k + 3] = 255;
    }
  return out;
}
