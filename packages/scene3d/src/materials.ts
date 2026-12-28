/** Tiled textures and materials of the looks in `textures.ts`, made when first asked for and then kept. */
import { DataTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, RepeatWrapping, RGBAFormat, SRGBColorSpace, Vector2, type Material, type MeshStandardMaterialParameters } from 'three';
import { drawLook, drawNormals, FINISH, type Finish, type Look } from './textures';

export interface MaterialOptions {
  /** Fine textures, bumps and shine everywhere; else matt looks are lit simply. */
  readonly rich: boolean;
  readonly anisotropy: number;
  /** Looks used for thin things that are seen from both sides; they are always lit simply. */
  readonly sheets?: readonly Look[];
  /** What a game sets differently on shining looks: mirrored surroundings, less metal … */
  readonly shine: (look: Look, finish: Finish) => MeshStandardMaterialParameters;
  /** Told of every texture made: who disposes of them. */
  readonly own: (texture: DataTexture) => void;
}
export interface Materials {
  /** Pixels along the side of a texture. */
  readonly size: number;
  /** Everything made so far; a game may add its own under another name. */
  readonly made: Map<string, Material>;
  tiled(data: Uint8Array, srgb: boolean): DataTexture;
  of(look: Look): Material;
}

export function createMaterials({ rich, anisotropy, sheets = [], shine, own }: MaterialOptions): Materials {
  const size = rich ? 256 : 128;
  const made = new Map<string, Material>();
  const tiled = (data: Uint8Array, srgb: boolean): DataTexture => {
    const t = new DataTexture(data, size, size, RGBAFormat);
    if (srgb) t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = anisotropy;
    t.needsUpdate = true;
    own(t);
    return t;
  };
  const make = (look: Look): Material => {
    if (look === 'glow') return new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const f = FINISH[look];
    const px = drawLook(look, size);
    const map = px ? tiled(px.colour, true) : null;
    const sheet = sheets.includes(look);
    if (sheet || (!rich && f.rough > 0.5)) return new MeshLambertMaterial({ vertexColors: true, map, side: sheet ? DoubleSide : FrontSide });
    const m = new MeshStandardMaterial({ vertexColors: true, map, roughness: f.rough, metalness: f.metal ?? 0, ...shine(look, f) });
    if (rich && px && f.bump) {
      m.normalMap = tiled(drawNormals(px, f.bump), false);
      m.normalScale = new Vector2(0.9, 0.9);
    }
    return m;
  };
  const of = (look: Look): Material => {
    const known = made.get(look);
    if (known) return known;
    const m = make(look);
    made.set(look, m);
    return m;
  };
  return { size, made, tiled, of };
}
