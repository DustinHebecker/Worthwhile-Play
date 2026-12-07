// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { compile, initialState, type AdventureState } from '@wp/adventure-engine';
import { prologueArt } from '../src/art';
import { ADVENTURE_A } from '../src/structure';

describe('adventure A art', () => {
  const c = compile(ADVENTURE_A);
  const s0 = initialState(c, 1);
  const draw = (id: string, state: Readonly<AdventureState> = s0) => prologueArt.render(c.scenes.get(id)!, state);
  const html = (id: string, state: Readonly<AdventureState> = s0) => draw(id, state).outerHTML;

  it.each(['jetty', 'square', 'hut', 'landing', 'lane', 'boathouse', 'tower', 'gatehouse', 'gate', 'hall', 'lodge', 'gallery', 'gauges', 'stair', 'reading-room', 'cell', 'catalogue', 'stacks', 'stair-foot', 'street', 'house', 'old-square', 'foundry-hall', 'office', 'casting-pit', 'antechamber', 'chamber', 'records', 'quay', 'lock-chamber', 'reach'])('draws %s, within the node budget', (id) => {
    const el = draw(id);
    expect(el.querySelectorAll('*').length).toBeGreaterThan(10);
    expect(el.querySelectorAll('*').length).toBeLessThan(400);
    expect(el.querySelector('text')).toBeNull();
    const ids = [...el.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('changes the picture with the state (lamp taken, chain open)', () => {
    const after = { ...s0, items: ['lamp'], flags: { 'chain-open': 1 } };
    expect(html('jetty', after)).not.toBe(html('jetty'));
  });

  it('landing: the glint under the wreck is gone once the key is taken', () => {
    expect(html('landing')).toContain('url(#adva-l-glint)');
    expect(html('landing', { ...s0, items: ['gate-key'] })).not.toContain('url(#adva-l-glint)');
    expect(html('landing', { ...s0, used: ['gate-key'] })).not.toContain('url(#adva-l-glint)');
  });

  it('lane: the beam leaves the tower door once it is levered open', () => {
    const before = html('lane');
    const after = html('lane', { ...s0, flags: { 'tower-open': 1 } });
    expect(before).toContain('M1026 650 L1170 466');
    expect(after).not.toContain('M1026 650 L1170 466');
  });

  it('tower: a rope hangs from the clapper once it is tied on', () => {
    const before = html('tower');
    const after = html('tower', { ...s0, flags: { 'bell-rope': 1 } });
    expect(before).not.toContain('Q806 600 814 766');
    expect(after).toContain('Q806 600 814 766');
  });

  it('gatehouse: a barred shutter until the warden is called, then the warden at the open window', () => {
    const before = html('gatehouse');
    const after = html('gatehouse', { ...s0, flags: { 'warden-called': 1 } });
    expect(before).not.toContain('url(#adva-g-room)');
    expect(after).toContain('url(#adva-g-room)');
  });

  it('gate: closed with a lock, open onto the passage', () => {
    const before = html('gate');
    const after = html('gate', { ...s0, flags: { 'gate-open': 1 } });
    expect(before).not.toContain('url(#adva-x-passage)"');
    expect(after).toContain('url(#adva-x-passage)"');
  });

  it('boathouse: taken tools leave the picture', () => {
    const before = html('boathouse');
    expect(html('boathouse', { ...s0, items: ['rope'] })).not.toBe(before);
    expect(html('boathouse', { ...s0, items: ['rake'] })).not.toBe(before);
  });

  const withFlags = (flags: Record<string, number>, items: string[] = []) => ({ ...s0, items, flags: { ...s0.flags, ...flags } });

  it('hall: the way back out is dark and barred, with no rim light', () => {
    const el = draw('hall');
    expect(el.outerHTML).not.toContain('adva-wh-dusk');
    expect(el.outerHTML).not.toContain('adva-wh-spill');
    const rims = [...el.querySelectorAll('[stroke="#f2d3a0"]')].map((e) => e.getAttribute('d') ?? '');
    expect(rims.length).toBeGreaterThan(0);
    expect(rims.filter((d) => d.startsWith('M62 720V480'))).toEqual([]); // the old way out carries no rim light
  });

  it('lodge: the coat hides no paper; the drawer stands open on the plan', () => {
    const el = html('lodge');
    expect(el).not.toContain('#e3d8bd');
    expect(el).toContain('fill="#d8ccb0"');
  });

  it('lodge: the crank and the oil can leave the picture once taken', () => {
    const before = html('lodge');
    expect(before).toContain('M1074 352v-34h32');
    expect(before).toContain('url(#adva-wl-tin)');
    expect(html('lodge', withFlags({}, ['crank']))).not.toContain('M1074 352v-34h32');
    expect(html('lodge', { ...s0, used: ['crank'] })).not.toContain('M1074 352v-34h32');
    expect(html('lodge', withFlags({}, ['oil-can']))).not.toContain('url(#adva-wl-tin)');
    expect(html('lodge', { ...s0, used: ['oil-can'] })).not.toContain('url(#adva-wl-tin)');
  });

  it('gallery: the heron wheel gets its crank, the frog wheel loses its rust', () => {
    const before = html('gallery');
    expect(before).toContain('fill="#050608"');
    expect(before).toContain('#b0652e');
    const crank = html('gallery', withFlags({ 'heron-crank': 1 }));
    expect(crank).not.toContain('fill="#050608"');
    expect(crank).toContain('#5a616c');
    expect(html('gallery', withFlags({ 'frog-free': 1 }))).not.toContain('#b0652e');
  });

  it('gallery: each wheel shows whether its sluice is open', () => {
    const closed = html('gallery');
    const opened = ['heron-open', 'fish-open', 'frog-open'].map((f) => html('gallery', withFlags({ [f]: 1 })));
    for (const o of opened) expect(o).not.toBe(closed);
    expect(new Set(opened).size).toBe(3);
  });

  it('gauges: the water in each column follows its basin', () => {
    const room = [0, 1, 2, 3].map((n) => html('gauges', withFlags({ room: n })));
    const stairW = [0, 1, 2].map((n) => html('gauges', withFlags({ 'stair-water': n })));
    const sump = [0, 1].map((n) => html('gauges', withFlags({ sump: n })));
    expect(new Set(room).size).toBe(4);
    expect(new Set(stairW).size).toBe(3);
    expect(new Set(sump).size).toBe(2);
  });

  it('stair: black water stands in the shaft by level; a line of water under the door while the room is full', () => {
    const levels = [0, 1, 2].map((n) => html('stair', withFlags({ 'stair-water': n })));
    expect(new Set(levels).size).toBe(3);
    expect(levels[0]).not.toContain('fill="#06080b"');
    expect(levels[1]).toContain('fill="#06080b"');
    expect(levels[2]).toContain('fill="#06080b"');
    expect(html('stair', withFlags({ room: 3 }))).toContain('#a9d0e4');
    expect(html('stair', withFlags({ room: 0 }))).not.toContain('#a9d0e4');
  });

  it('reading room: the magnifier leaves the desk once taken', () => {
    expect(html('reading-room')).toContain('url(#adva-ar-brass)');
    expect(html('reading-room', withFlags({}, ['magnifier']))).not.toContain('url(#adva-ar-brass)');
    expect(html('reading-room', { ...s0, used: ['magnifier'] })).not.toContain('url(#adva-ar-brass)');
  });

  it('reading room: the grille is padlocked until the stacks are opened, then shows the shelves', () => {
    const before = html('reading-room');
    const after = html('reading-room', withFlags({ 'stacks-open': 1 }));
    expect(before).toContain('url(#adva-ar-lock)');
    expect(before).not.toContain('url(#adva-ar-shelves)"');
    expect(after).not.toContain('url(#adva-ar-lock)');
    expect(after).toContain('url(#adva-ar-shelves)"');
  });

  it('cell: the keys leave the hook once fished out (or once the stacks are open)', () => {
    expect(html('cell')).toContain('#8a8478');
    expect(html('cell', withFlags({}, ['stacks-key']))).not.toContain('#8a8478');
    expect(html('cell', { ...s0, used: ['stacks-key'] })).not.toContain('#8a8478');
    expect(html('cell', withFlags({ 'stacks-open': 1 }))).not.toContain('#8a8478');
  });

  it('cell: the chest is empty once the blotting paper is taken', () => {
    expect(html('cell')).toContain('#ead8cf');
    expect(html('cell', withFlags({}, ['blotter']))).not.toContain('#ead8cf');
    expect(html('cell', { ...s0, used: ['blotter'] })).not.toContain('#ead8cf');
  });

  it('catalogue: each card shows its shelf mark legibly only once it has been read', () => {
    const before = html('catalogue');
    expect(before).not.toContain('#1c2433');
    const read = ['card-sluice', 'card-town', 'card-scratched'].map((c) => html('catalogue', { ...s0, clues: [c] }));
    for (const r of read) expect(r).not.toBe(before);
    expect(new Set(read).size).toBe(3);
    expect(read[0]).toContain('#1c2433');
    expect(read[1]).toContain('#1c2433');
    // The third card's mark is scraped away: nothing legible appears there.
    expect(read[2]).not.toContain('#1c2433');
  });

  it('stacks: the ledger leaves the heron case once taken', () => {
    expect(html('stacks')).toContain('#cdbf9c');
    expect(html('stacks', withFlags({}, ['ledger']))).not.toContain('#cdbf9c');
    expect(html('stacks', { ...s0, used: ['ledger'] })).not.toContain('#cdbf9c');
  });

  it('stacks: the trapdoor shows only once the ledger has told of it', () => {
    expect(html('stacks')).not.toContain('url(#adva-as-trap)');
    expect(html('stacks', { ...s0, clues: ['ledger-entry'] })).toContain('url(#adva-as-trap)');
  });

  it('street: lantern A walks near, middle, far; lantern B turns between street and water', () => {
    const a = [0, 1, 2].map((n) => html('street', withFlags({ 'lantern-a': n })));
    expect(new Set(a).size).toBe(3);
    const b = [0, 1].map((n) => html('street', withFlags({ 'lantern-b': n })));
    expect(b[0]).not.toBe(b[1]);
  });

  it('house: the gaff leaves the wall once taken', () => {
    expect(html('house')).toContain('url(#adva-uh-gaff)');
    expect(html('house', withFlags({}, ['gaff']))).not.toContain('url(#adva-uh-gaff)');
    expect(html('house', { ...s0, used: ['gaff'] })).not.toContain('url(#adva-uh-gaff)');
  });

  it('old square: the gate is barred until levered, and open onto the foundry once opened', () => {
    const bar = 'M1244 550h272v26h-272Z';
    const before = html('old-square');
    const levered = html('old-square', withFlags({ 'gate-levered': 1 }));
    const open = html('old-square', withFlags({ 'gate-levered': 1, 'foundry-open': 1 }));
    expect(before).toContain(bar);
    expect(levered).not.toContain(bar);
    expect(open).not.toContain(bar);
    expect(before).not.toContain('url(#adva-uq-foundry)"');
    expect(levered).not.toContain('url(#adva-uq-foundry)"');
    expect(open).toContain('url(#adva-uq-foundry)"');
  });

  it('foundry hall: the great furnace is walled up until it is opened, then shows the passage behind it', () => {
    const before = html('foundry-hall');
    const after = html('foundry-hall', withFlags({ 'furnace-open': 1 }));
    expect(after).not.toBe(before);
    expect(before).not.toContain('url(#adva-ff-pass)"');
    expect(after).toContain('url(#adva-ff-pass)"');
  });

  it('office: the dam bell mould stands on its shelf until the key is taken, then lies emptied on the floor', () => {
    const before = html('office');
    expect(before).not.toContain('rotate(-90)');
    for (const after of [html('office', withFlags({}, ['box-key'])), html('office', { ...s0, used: ['box-key'] })]) {
      expect(after).not.toBe(before);
      expect(after).toContain('rotate(-90)');
    }
  });

  it('casting pit: the hound shows each move of its cycle and is gone once beaten', () => {
    const poses = [0, 1, 2, 3].map((n) => html('casting-pit', withFlags({ 'hound-step': n })));
    expect(new Set(poses).size).toBe(4);
    for (const p of poses) expect(p).toContain('fill="#e4e8d6"');
    const gone = html('casting-pit', withFlags({ 'hound-gone': 1 }));
    expect(gone).not.toContain('url(#adva-fp-hound)');
    expect(gone).not.toContain('fill="#e4e8d6"');
  });

  it('casting pit: the strongbox opens', () => {
    const shut = html('casting-pit', withFlags({ 'hound-gone': 1 }));
    const open = html('casting-pit', withFlags({ 'hound-gone': 1, 'box-open': 1 }));
    expect(open).not.toBe(shut);
    expect(shut).not.toContain('fill="#d8ccb0"');
    expect(open).toContain('fill="#d8ccb0"');
  });

  it('chamber: the shade guards the shut records door, then stands aside from it once answered', () => {
    const before = html('chamber');
    const after = html('chamber', withFlags({ 'clerk-q': 3, 'records-open': 1 }));
    expect(after).not.toBe(before);
    // The door: a shut oak leaf, then ajar on the dark room.
    expect(before).not.toContain('url(#adva-kc-dark)');
    expect(after).toContain('url(#adva-kc-dark)');
    // The shade: facing us before the door, then turned aside in profile.
    expect(before).toContain('M-46 -300Q-60 -290');
    expect(before).not.toContain('M-30 -302Q-56 -290');
    expect(after).toContain('M-30 -302Q-56 -290');
    expect(after).not.toContain('M-46 -300Q-60 -290');
  });

  it('records: the water-gate is chained, then the chain lies on the floor, then the gate is lifted onto the canal', () => {
    const chained = html('records', withFlags({ 'records-open': 1 }));
    const told = html('records', withFlags({ 'records-open': 1, 'clerk-told': 1 }));
    const lifted = html('records', withFlags({ 'records-open': 1, 'clerk-told': 1, 'canal-gate': 1 }));
    expect(new Set([chained, told, lifted]).size).toBe(3);
    const lock = 'M1160 602a26 26 0 1 0 52 0';
    const fallen = 'M1238 764a22 20 0 1 0 44 0';
    expect(chained).toContain(lock);
    expect(told).not.toContain(lock);
    expect(lifted).not.toContain(lock);
    expect(chained).not.toContain(fallen);
    expect(told).toContain(fallen);
    expect(lifted).toContain(fallen);
    // The gate's spiked foot: down in the water, then raised clear of it.
    for (const h of [chained, told]) expect(h).toContain('M1258 724l6 14');
    expect(lifted).not.toContain('M1258 724l6 14');
    expect(lifted).toContain('M1258 474l6 14');
  });

  it('quay: the punt pole leaves the wall once taken', () => {
    const pole = 'stroke="#b39a74"';
    expect(html('quay')).toContain(pole);
    expect(html('quay', withFlags({}, ['punt-pole']))).not.toContain(pole);
    expect(html('quay', { ...s0, used: ['punt-pole'] })).not.toContain(pole);
  });

  it('quay: the upper paddle is run up when open; the gauge and the lock show the water in the lock', () => {
    expect(html('quay', withFlags({ 'fill-open': 1 }))).not.toBe(html('quay', withFlags({ 'fill-open': 0 })));
    const levels = [0, 1, 2].map((n) => html('quay', withFlags({ 'lock-water': n })));
    expect(new Set(levels).size).toBe(3);
  });

  it('lock chamber: the water stands at its level; paddle and weir chain show open or shut; the reach shows beyond the gate', () => {
    const levels = [0, 1, 2].map((n) => html('lock-chamber', withFlags({ 'lock-water': n, 'reach-water': 0 })));
    expect(new Set(levels).size).toBe(3);
    const shut = html('lock-chamber', withFlags({ 'lock-water': 1, 'empty-open': 0, 'weir-open': 0 }));
    const paddle = html('lock-chamber', withFlags({ 'lock-water': 1, 'empty-open': 1, 'weir-open': 0 }));
    const weir = html('lock-chamber', withFlags({ 'lock-water': 1, 'empty-open': 0, 'weir-open': 1 }));
    expect(new Set([shut, paddle, weir]).size).toBe(3);
    const reach = [0, 1, 2].map((n) => html('lock-chamber', withFlags({ 'lock-water': 0, 'reach-water': n })));
    expect(new Set(reach).size).toBe(3);
  });

  it('reach: the eels circle, rise with open jaws, coil round the pole, and are gone once beaten', () => {
    const eel = 'fill="#d8d0b2"';
    const jaws = 'fill="#2a2d2c"';
    const poses = [0, 1, 2].map((n) => html('reach', withFlags({ 'eel-step': n })));
    expect(new Set(poses).size).toBe(3);
    for (const p of poses) expect(p).toContain(eel);
    expect(poses[1]).toContain(jaws);
    expect(poses[0]).not.toContain(jaws);
    expect(poses[2]).toContain('stroke="#b39a74"');
    expect(poses[0]).not.toContain('stroke="#b39a74"');
    const gone = html('reach', withFlags({ 'eels-gone': 1 }));
    expect(gone).not.toContain(eel);
    expect(gone).not.toContain('#d8d0b2');
  });
});
