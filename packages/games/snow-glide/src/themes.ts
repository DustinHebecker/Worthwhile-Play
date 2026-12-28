/** What a place is made of (pure data): colours and kinds of the ground, what grows there, sky, and what stands at the end. */
export const THEME_IDS = ['snow', 'glacier', 'gorge', 'night', 'mats', 'dunes'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
/** Ground names in the HUD and behaviour come in three: groomed, loose, slippery. */
export type GroundWords = 'snow' | 'mats' | 'sand';

export interface Theme {
  readonly words: GroundWords;
  /** Colour of the open ground, in its hollows, and factors for groomed and slippery ground. */
  readonly ground: number;
  readonly hollow: number;
  readonly groomed: readonly [number, number, number];
  readonly slick: readonly [number, number, number];
  readonly stone: readonly [number, number, number];
  /** What lies on ledges of steep rock. */
  readonly ledge: readonly [number, number, number];
  /** Grooves across the piste: 1 combed snow, less for mats and sand. */
  readonly grooves: number;
  /** Texture of loose ground: drifts of snow and sand, or grass. */
  readonly loose: 'drift' | 'grass';
  readonly shadow: number;
  readonly track: number;
  readonly spray: number;
  readonly tree: 'fir' | 'round' | 'palm';
  readonly leaves: readonly number[];
  /** What lies on trees, rocks and roofs; null: nothing. */
  readonly cap: number | null;
  readonly rocks: readonly [number, number, number];
  readonly block: number;
  /** Flakes in the air. */
  readonly air: { readonly colour: number; readonly much: number };
  readonly peaks: readonly [lit: number, shade: number, stone: number];
  readonly stars?: boolean;
  /** The lantern on the pack lights the way. */
  readonly lamp?: boolean;
  readonly foot: 'village' | 'club' | 'oasis';
}

const SNOW = {
  words: 'snow',
  ground: 0xf4f7fc,
  hollow: 0xa3bbe2,
  groomed: [1, 1, 1],
  slick: [0.5, 0.72, 0.86],
  stone: [0.56, 0.53, 0.6],
  ledge: [0.93, 0.93, 0.93],
  grooves: 1,
  loose: 'drift',
  shadow: 0x35518f,
  track: 0x5f7fb8,
  spray: 0xffffff,
  tree: 'fir',
  leaves: [0x3d6b58, 0x4a7a5e, 0x37656a, 0x557f58],
  cap: 0xf2f6fd,
  rocks: [0x8a8494, 0x777486, 0x6d7080],
  block: 0xa9c6dd,
  air: { colour: 0xffffff, much: 1 },
  peaks: [0xfff6ea, 0x7f93c4, 0x7a7a94],
  foot: 'village'
} as const satisfies Theme;

export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  snow: SNOW,
  glacier: { ...SNOW, ground: 0xf0f8ff, hollow: 0x86b8de, slick: [0.42, 0.74, 0.88], stone: [0.42, 0.68, 0.82], rocks: [0x8fc0d8, 0x74aacb, 0x86b4cc], peaks: [0xffffff, 0x7fa6cf, 0x7f92a8] },
  gorge: { ...SNOW, stone: [0.78, 0.47, 0.36], rocks: [0xa8705c, 0x8f5c50, 0x9a6a5c], hollow: 0xa9b4de, peaks: [0xfff0e2, 0x9a86ae, 0x96665c] },
  night: { ...SNOW, ground: 0xe6ecfa, hollow: 0x8f9fd0, leaves: [0x37605a, 0x3f6a60, 0x32565f, 0x47705e], shadow: 0x0e1838, track: 0x42588f, peaks: [0xc8d6f5, 0x4a5a92, 0x4a5078], stars: true, lamp: true },
  mats: {
    words: 'mats',
    ground: 0x86b25a,
    hollow: 0x567f45,
    groomed: [1.95, 1.36, 2.7],
    slick: [0.72, 1.02, 1.62],
    stone: [0.62, 0.58, 0.5],
    ledge: [0.62, 0.86, 0.44],
    grooves: 0.8,
    loose: 'grass',
    shadow: 0x1f3a26,
    track: 0x5d8a55,
    spray: 0xdff1ff,
    tree: 'round',
    leaves: [0x4f8a3e, 0x6b9c43, 0x3f7a48, 0x86a845],
    cap: null,
    rocks: [0x9a948a, 0x868078, 0x8d897f],
    block: 0xe2bf62,
    air: { colour: 0xfffbe0, much: 0.25 },
    peaks: [0xd5e2c0, 0x7f9c96, 0x8f9288],
    foot: 'club'
  },
  dunes: {
    words: 'sand',
    ground: 0xeec07c,
    hollow: 0xb97f55,
    groomed: [1.08, 1.06, 1.02],
    slick: [0.86, 0.74, 0.68],
    stone: [0.76, 0.5, 0.38],
    ledge: [0.98, 0.78, 0.5],
    grooves: 0.45,
    loose: 'drift',
    shadow: 0x5b3350,
    track: 0xa8703f,
    spray: 0xf3cf94,
    tree: 'palm',
    leaves: [0x5f8a48, 0x6f9450, 0x4f7c4a, 0x7f9a4c],
    cap: null,
    rocks: [0xb97a58, 0xa0664b, 0xac7050],
    block: 0xc99a6c,
    air: { colour: 0xffe3ad, much: 0.5 },
    peaks: [0xffd9a2, 0xa8708a, 0x9c6a60],
    foot: 'oasis'
  }
};
