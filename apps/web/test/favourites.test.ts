import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createFavourites, fromText, toLink } from '../src/lib/favourites';

const store = (first?: string) => {
  const m = new Map<string, string>(first === undefined ? [] : [['wp:favourites', first]]);
  return { m, storage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } };
};

describe('favourites', () => {
  it('are added at the end, moved, removed and kept', () => {
    const { m, storage } = store();
    const f = createFavourites(storage);
    expect(f.toggle('chess')).toBe(true);
    f.add(['skat', 'chess', 'memory']);
    expect(f.list()).toEqual(['chess', 'skat', 'memory']);
    f.move('memory', -1);
    expect(f.list()).toEqual(['chess', 'memory', 'skat']);
    f.move('chess', -1);
    f.move('skat', 1);
    f.move('gone', 1);
    expect(createFavourites(storage).list()).toEqual(['chess', 'memory', 'skat']);
    expect(f.toggle('memory')).toBe(false);
    expect([f.has('memory'), f.has('skat')]).toEqual([false, true]);
    f.toggle('chess');
    f.toggle('skat');
    expect(m.size).toBe(0);
  });
  it('read junk as nothing and last as long as the page without storage', () => {
    for (const junk of ['{', '7', '{"a":1}', '["<b>", 3, "UP", "ok", "ok"]']) expect(createFavourites(store(junk).storage).list()).toEqual(junk.includes('ok') ? ['ok'] : []);
    const blocked = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } };
    for (const s of [undefined, blocked]) {
      const f = createFavourites(s);
      f.toggle('chess');
      expect(f.list()).toEqual(['chess']);
    }
  });
});

describe('taking them along', () => {
  const known = (id: string) => ['chess', 'rc-racer', 'skat'].includes(id);
  it('a link, a list and a link in a message come back as they went', () => {
    const link = toLink(['skat', 'rc-racer'], 'https://example.org');
    expect(link).toBe('https://example.org/?favourites=skat,rc-racer');
    for (const text of [link, `Hier: ${link}&x=1 viel Spaß, chess`, encodeURI(link).replace(',', '%2C'), 'skat, rc-racer', '"skat"\n- rc-racer', 'SKAT;RC-Racer;gibt-es-nicht']) expect(fromText(text, known), text).toEqual(['skat', 'rc-racer']);
    expect(fromText('nothing here', known)).toEqual([]);
  });
  it('never throws, and gives only known ids, each once', () => {
    fc.assert(fc.property(fc.oneof(fc.string({ unit: 'binary' }), fc.array(fc.constantFrom('skat', 'chess', '%', ',', 'favourites=')).map((a) => a.join(''))), (text) => {
      const ids = fromText(text, known);
      expect(ids.every(known)).toBe(true);
      expect(new Set(ids).size).toBe(ids.length);
    }));
  });
});
