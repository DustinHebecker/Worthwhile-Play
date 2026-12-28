import { DoubleSide, FrontSide, LinearMipmapLinearFilter, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type DataTexture } from 'three';
import { describe, expect, it } from 'vitest';
import { createMaterials } from '../src/materials';
import { FINISH, type Look } from '../src/textures';

const kit = (rich: boolean, sheets: readonly Look[] = []) => {
  const owned: DataTexture[] = [];
  return { owned, ...createMaterials({ rich, anisotropy: 4, sheets, shine: (look, f) => ({ envMapIntensity: look === 'glass' ? 2 : 1, metalness: (f.metal ?? 0) / 2 }), own: (t) => owned.push(t) }) };
};

describe('materials of looks', () => {
  it('are made once and kept', () => {
    const k = kit(false);
    expect(k.made.size).toBe(0);
    expect(k.of('brick')).toBe(k.of('brick'));
    expect([...k.made.keys()]).toEqual(['brick']);
    expect(k.owned).toHaveLength(1);
  });
  it('light graphics: matt looks are lit simply, shining ones are not, nothing has bumps', () => {
    const k = kit(false);
    expect(k.size).toBe(128);
    expect(k.of('brick')).toBeInstanceOf(MeshLambertMaterial);
    expect(k.of('brick').side).toBe(FrontSide);
    const metal = k.of('metal') as MeshStandardMaterial;
    expect(metal).toBeInstanceOf(MeshStandardMaterial);
    expect(metal.roughness).toBe(FINISH.metal.rough);
    expect(metal.metalness).toBeCloseTo(FINISH.metal.metal! / 2);
    expect(metal.normalMap).toBeNull();
  });
  it('rich graphics: every look shines as the game says, with bumps where it has some', () => {
    const k = kit(true);
    expect(k.size).toBe(256);
    const brick = k.of('brick') as MeshStandardMaterial;
    expect(brick).toBeInstanceOf(MeshStandardMaterial);
    expect(brick.normalMap).not.toBeNull();
    expect(brick.normalScale.toArray()).toEqual([0.9, 0.9]);
    expect(brick.map!.colorSpace).toBe(SRGBColorSpace);
    expect(brick.normalMap!.colorSpace).not.toBe(SRGBColorSpace);
    expect(k.owned).toHaveLength(2);
    expect((k.of('glass') as MeshStandardMaterial).envMapIntensity).toBe(2);
    expect((k.of('gloss') as MeshStandardMaterial).envMapIntensity).toBe(1);
  });
  it('sheets are seen from both sides and lit simply, also in rich graphics; glowing looks need no light', () => {
    const k = kit(true, ['foliage']);
    expect(k.of('foliage')).toBeInstanceOf(MeshLambertMaterial);
    expect(k.of('foliage').side).toBe(DoubleSide);
    expect(k.of('glow')).toBeInstanceOf(MeshBasicMaterial);
  });
  it('tiled textures repeat, stay sharp at a slant and are smooth far away', () => {
    const t = kit(false).tiled(new Uint8Array(128 * 128 * 4), true);
    expect([t.wrapS, t.wrapT, t.minFilter, t.generateMipmaps, t.anisotropy]).toEqual([RepeatWrapping, RepeatWrapping, LinearMipmapLinearFilter, true, 4]);
  });
});
