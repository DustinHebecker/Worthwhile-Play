/**
 * Preview graphics for the game cards on the home page (owner request 2026-10-15: "kleine Vorschaubilder"; revised the
 * same day: "an die echten Darstellungen angelehnt").
 *
 * Every preview is a simplified redraw of the game's own screen: the same shapes, layout and colour roles the game
 * shows while it is played (lit lights in yellow, walls and crates in the game's colours, straight lanes between
 * nodes, discs, tiles…). They are original drawings written here as inline SVG (no third-party art). One family: the
 * same 96×64 viewBox, a handful of style classes (see `.game-preview` in styles.css) that map to the `--wp-*` design
 * tokens or to a copy of a game's own palette (`--pv-*`), so they follow light, dark and forced-colours mode. They
 * carry no information: decorative, `aria-hidden`, and the card's title and tagline stay its accessible name.
 * Skyscrapers is the one deliberate exception: it shows 3D towers (owner decision; the game will show towers too).
 *
 * Photos (PHOTOS below) are the other exception (owner decisions 2026-10-27: Relay Command "ein echtes Bild, das
 * entsprechend arrangiert ist", Lootlings "könnte ein thumbnail update gebrauchen"; 2026-11-01 Tower Defense "an der
 * Originalgrafik angelehnt": an arranged scene drawn with the game's own map and unit renderer, renewed 2026-12-23 ("das
 * towerdefense spiel hat noch kein neues bild": framed build pads, the next wave's road, a selected laser with its reach); 2026-12-22 "update bitte
 * auch die vorschaubilder bei bedarf": Hold the Line (both command posts of its illustrated map, the midline between),
 * the adventures' opening scenes, and the shared adventures card, one diagonal slice per adventure; Adventure C added
 * with its preview release the same day; RC-Racer 2026-12-23: the kids' room track from the chase camera, renewed
 * with the reworked graphics the next day): a real screen of the game, rendered
 * by the game itself and saved as `public/previews/<id>-light.webp` and `<id>-dark.webp` (288×192, 3× the 96×64 card;
 * own work, no third-party art). Both files always exist; they may be identical when the game uses one palette in
 * both themes (Lootlings' card art). The card shows them as a decorative `<picture>` (`alt=""`, `aria-hidden`) whose
 * dark source follows `prefers-color-scheme`, which is the app's only theme switch. They are same-origin files under
 * the app's base URL and precached by the service worker (`webp` in the workbox glob patterns), so they work offline
 * like the drawings.
 *
 * RTL: previews are not mirrored. They show game content with its own direction (boards, letters, digits, arrows,
 * laser paths) and the games do not mirror their boards either. Only the few pictures made of nothing but text
 * cards and lines (MIRRORED below) are flipped in RTL, as their text would be.
 *
 * Class vocabulary (see styles.css for the full list):
 *   c cell  e raised/panel  o outlined object  ob bold outline  d/bd/i/a/w/ok/p1/p2 fills  sh shaded tile  sf contrast fill
 *   k ink line  fn thin ink line  g/mu/gk/ln/tx muted lines  al/ab accent lines  x1/x2 player lines  y2 thin player-2 line
 *   okl ok line  dn danger line  pr focus line  sk contrast line  bl border line  ds dashed  dt dotted
 *   game palettes: sun/sui/sus lights · wl/wll walls · cr/cre/cd crates · wd/fr wood · wh/wn letter tiles · mc covered
 *   cell · m0–m5 code symbols · chl/chd/pw/pb chess · lf/lgd/lgr/lgf/lmr/lbk/ltg/lsel laser · tp/trd/tf/th/tw/tm/tmf
 *   terrain · rl/rw/rwv/bt/bi river · s0–s2/pf stones · fw/fh water · st star · win tower windows · fbg/fsk/fsh/fhr face · hb hole
 *   pcf/pci/pcr/pcb/pcl playing cards (face, black and red suits, back, back line)
 *   text: t  ts contrast  tm2 muted  n1/n2 counts  tz/tli laser labels  tsm small  txs tiny  tl large
 */

const n = (v: number) => Math.round(v * 10) / 10;
const R = (x: number, y: number, w: number, h: number, c: string, rx = 0) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${rx ? ` rx="${rx}"` : ''} class="${c}"/>`;
const C = (x: number, y: number, r: number, c: string) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" class="${c}"/>`;
const L = (x1: number, y1: number, x2: number, y2: number, c = 'k') =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" class="${c}"/>`;
const P = (d: string, c: string) => `<path d="${d}" class="${c}"/>`;
const T = (x: number, y: number, s: string | number, c = 't') => `<text x="${n(x)}" y="${n(y)}" class="${c}">${s}</text>`;
const G = (x: string, inner: string) => `<g transform="${x}">${inner}</g>`;

/** Closed polygon through the given points. */
const poly = (pts: [number, number][], c: string) => P(`${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('')}Z`, c);
/** Regular polygon (k corners, first corner straight up). */
const ngon = (x: number, y: number, r: number, k: number, c: string, a0 = -Math.PI / 2) =>
  poly(Array.from({ length: k }, (_, i) => [x + r * Math.cos(a0 + (i * 2 * Math.PI) / k), y + r * Math.sin(a0 + (i * 2 * Math.PI) / k)] as [number, number]), c);
const tri = (x: number, y: number, r: number, c: string) => poly([[x, y - r], [x + r, y + r * 0.8], [x - r, y + r * 0.8]], c);
const diamond = (x: number, y: number, r: number, c: string) => poly([[x, y - r], [x + r, y], [x, y + r], [x - r, y]], c);
const star = (x: number, y: number, r: number, c: string) =>
  poly(Array.from({ length: 10 }, (_, i) => {
    const rr = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return [x + rr * Math.cos(a), y + rr * Math.sin(a)] as [number, number];
  }), c);
/** Small filled arrowhead with its tip at (x2, y2), pointing away from (x1, y1). */
const head = (x1: number, y1: number, x2: number, y2: number, c = 'i', s = 3.2) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const at = (d: number): [number, number] => [x2 - s * Math.cos(a + d), y2 - s * Math.sin(a + d)];
  return poly([[x2, y2], at(0.55), at(-0.55)], c);
};
const check = (x: number, y: number, c = 'fn', s = 1) => P(`M${n(x - 2.5 * s)} ${n(y)}l${n(1.8 * s)} ${n(1.8 * s)} ${n(3.4 * s)}-${n(4 * s)}`, c);
const cross = (x: number, y: number, c = 'g', s = 2) => P(`M${n(x - s)} ${n(y - s)}l${2 * s} ${2 * s}m0-${2 * s}l-${2 * s} ${2 * s}`, c);
/** A simple standing figure (head + shoulders), centred on x, head at y. */
const figure = (x: number, y: number, s: number, c: string) =>
  C(x, y, n(2.8 * s), c) + P(`M${n(x - 4.5 * s)} ${n(y + 11 * s)}v-2a${n(4.5 * s)} ${n(4.5 * s)} 0 0 1 ${n(9 * s)} 0v2z`, c);
/** Cells of a grid; `cls(col, row)` picks each cell's class ('' skips the cell). */
const grid = (x: number, y: number, cols: number, rows: number, s: number, cls: (col: number, row: number) => string = () => 'c', gap = 0, rx = 0) => {
  let out = '';
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const c = cls(q, r);
    if (c) out += R(x + q * (s + gap), y + r * (s + gap), s, s, c, rx);
  }
  return out;
};
/** Round dots as one path (zero-length segments with round caps). */
const dots = (pts: [number, number][], c: string) => P(pts.map(([x, y]) => `M${n(x)} ${n(y)}h0`).join(''), c);
/** "/" hatching inside a rectangle, as one path. */
const hatch = (x: number, y: number, w: number, h: number, step: number, c: string) => {
  let d = '';
  for (let k = step; k < w + h; k += step) {
    const u0 = Math.max(0, k - h), u1 = Math.min(w, k);
    d += `M${n(x + u0)} ${n(y + k - u0)}L${n(x + u1)} ${n(y + k - u1)}`;
  }
  return P(d, c);
};
/** Text-like lines of the given widths (muted strokes). */
const lines = (x: number, y: number, widths: number[], gap = 5, c = 'mu') => widths.map((w, i) => L(x, y + i * gap, x + w, y + i * gap, c)).join('');
/** A check-box row: box, tick box and a line of text. */
const row = (x: number, y: number, w: number, h: number, text: number) =>
  R(x, y, w, h, 'c', 2) + R(x + 3, y + h / 2 - 2, 4, 4, 'c', 1) + L(x + 10, y + h / 2, x + 10 + text, y + h / 2, 'mu');

/** French card suits as small shapes centred on (x, y), size r (the playing-card games' faces). */
const suit = (k: string, x: number, y: number, r: number, c: string) => {
  const h = r / 2;
  if (k === 'D') return diamond(x, y, r, c);
  if (k === 'H') return P(`M${n(x)} ${n(y + r)}L${n(x - r)} ${n(y - 0.1 * r)}A${n(h)} ${n(h)} 0 0 1 ${n(x)} ${n(y - 0.5 * r)}A${n(h)} ${n(h)} 0 0 1 ${n(x + r)} ${n(y - 0.1 * r)}Z`, c);
  const stem = P(`M${n(x)} ${n(y + 0.1 * r)}L${n(x + 0.45 * r)} ${n(y + r)}H${n(x - 0.45 * r)}Z`, c);
  if (k === 'S') return P(`M${n(x)} ${n(y - r)}L${n(x + r)} ${n(y + 0.15 * r)}A${n(h)} ${n(h)} 0 0 1 ${n(x)} ${n(y + 0.45 * r)}A${n(h)} ${n(h)} 0 0 1 ${n(x - r)} ${n(y + 0.15 * r)}Z`, c) + stem;
  return C(x, y - 0.45 * r, n(0.42 * r), c) + C(x - 0.45 * r, y + 0.15 * r, n(0.42 * r), c) + C(x + 0.45 * r, y + 0.15 * r, n(0.42 * r), c) + stem;
};
/** A face-up card (rank in the corner, suit in the middle; hearts and diamonds red) and a card back. */
const card = (x: number, y: number, w: number, h: number, rank: string, k: string) => {
  const red = k === 'H' || k === 'D';
  return R(x, y, w, h, 'pcf', 1.2) + T(x + 2.3, y + 2.8, rank, `t txs${red ? ' pcr' : ''}`) + suit(k, x + w / 2, y + h / 2 + 0.6, Math.min(w, h) * 0.24, red ? 'pcr' : 'pci');
};
const back = (x: number, y: number, w: number, h: number) => R(x, y, w, h, 'pcb', 0.8) + R(x + 1, y + 1, w - 2, h - 2, 'pcl', 0.5);

const PREVIEWS: Record<string, () => string> = {
  // Orbit Links: nodes on dark-grey space joined by straight lanes; own (blue) and opposing (red) home nodes with
  // their strength, neutral outposts with dashed rims, a shipyard hexagon and a defence platform; a dashed stream.
  'node-conquest': () => {
    const p: [number, number][] = [[18, 47], [22, 14], [48, 31], [77, 14], [77, 47]];
    const lanes = [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [3, 4], [0, 4]];
    return R(2, 2, 92, 60, 'e', 4) + lanes.map(([a, b]) => L(...p[a!]!, ...p[b!]!, 'ln')).join('') +
      L(24, 43, 41, 34.5, 'x1 ds') + head(24, 43, 42, 34, 'p1') +
      C(22, 14, 5.5, 'o ds') + T(22, 14.5, 2, 't tsm') +
      C(48, 31, 5.5, 'o ds') + P('M48 23v2.5M48 37v2.5M40 31h2.5M53.5 31h2.5', 'fn') + T(48, 31.5, 13, 't tsm') +
      ngon(77, 47, 7, 6, 'o') + T(77, 47.5, 5, 't tsm') +
      C(18, 47, 7.5, 'p1 fn') + T(18, 47.5, 10, 't tsm ts') + C(24, 41, 2, 'o') +
      C(77, 14, 7.5, 'p2 fn') + T(77, 14.5, 10, 't tsm ts') + tri(83.5, 7.5, 2.4, 'o');
  },
  // Nonogram: the 5×5 grid with stacked number clues above and beside it, most rows filled in, one cell crossed out.
  nonogram: () => {
    const s = 8, x0 = 38, y0 = 21;
    const pic = ['00111', '01101', '00101', '10001', '11111'];
    const cols = [[2], [1, 1], [3, 1], [1, 1], [5]], rowsC = [[3], [2, 1], [1, 1], [1, 1], [5]];
    return grid(x0, y0, 5, 5, s) + R(x0, y0, 5 * s, 5 * s, 'fn') +
      pic.map((line, r) => [...line].map((v, q) => (v === '1' && r !== 3 ? R(x0 + q * s + 1, y0 + r * s + 1, s - 2, s - 2, 'i') : '')).join('')).join('') +
      cross(x0 + 1.5 * s, y0 + 3.5 * s, 'g', 1.6) +
      cols.map((nums, q) => nums.map((v, k) => T(x0 + q * s + s / 2, y0 - 4.5 - (nums.length - 1 - k) * 7, v, 't tsm')).join('')).join('') +
      rowsC.map((nums, r) => nums.map((v, k) => T(x0 - 5 - (nums.length - 1 - k) * 6, y0 + r * s + s / 2, v, 't tsm')).join('')).join('');
  },
  // Chess: a corner of the board in the game's wood colours, black and white pieces (rooks and pawns).
  chess: () => {
    const s = 12, x0 = 12, y0 = 8;
    const pawn = (q: number, r: number, c: string) => {
      const x = x0 + q * s, y = y0 + r * s;
      return C(x + 6, y + 4, 2.3, c) + P(`M${x + 4} ${y + 6.5}L${x + 2.5} ${y + 10.5}H${x + 9.5}L${x + 8} ${y + 6.5}Z`, c);
    };
    const rook = (q: number, r: number, c: string) => {
      const x = x0 + q * s, y = y0 + r * s;
      return P(`M${x + 2} ${y + 10.5}h8v-1.8h-1.4v-4.2h1.4v-3.5h-1.8v1.3h-1.4v-1.3h-1.6v1.3h-1.4v-1.3h-1.8v3.5h1.4v4.2h-1.4z`, c);
    };
    return grid(x0, y0, 6, 4, s, (q, r) => ((q + r) % 2 ? 'chd' : 'chl')) + R(x0, y0, 6 * s, 4 * s, 'fn') +
      rook(0, 0, 'pb') + rook(5, 0, 'pb') + [0, 1, 4, 5].map((q) => pawn(q, 1, 'pb')).join('') + pawn(2, 2, 'pb') +
      pawn(3, 2, 'pw') + [0, 1, 4].map((q) => pawn(q, 3, 'pw')).join('') + rook(5, 3, 'pw');
  },
  // Mine Logic: raised covered cells around an opened area whose counts are coloured like the game's (1 blue, 2 green).
  minesweeper: () => {
    const s = 10, x0 = 8, y0 = 7;
    const map = ['cc1...1c', 'cc1...1c', 'cc2...11', 'cc11212.', 'cccccccc'];
    let out = '';
    map.forEach((line, r) => [...line].forEach((k, q) => {
      const x = x0 + q * s, y = y0 + r * s;
      out += k === 'c' ? R(x + 0.5, y + 0.5, s - 1, s - 1, 'mc', 1.2) : R(x, y, s, s, 'c');
      if (k === '1' || k === '2') out += T(x + s / 2, y + s / 2 + 0.5, k, `t n${k}`);
    }));
    return out + L(x0 + 14, y0 + 22, x0 + 14, y0 + 28, 'fn') + P(`M${x0 + 14} ${y0 + 22}l4 1.8-4 1.8z`, 'i');
  },
  // Letter Logic: a submitted word with the game's tile states (absent grey, elsewhere orange, placed teal), the next
  // word being typed in dashed tiles, the empty rows below.
  'word-guess': () => {
    const s = 14, x0 = 7, gap = 3;
    const xs = [0, 1, 2, 3, 4].map((i) => x0 + i * (s + gap));
    const first = ['e', 'e', 'wn', 'e', 'wh'];
    return xs.map((x, i) => R(x, 5, s, s, first[i]!, 2)).join('') +
      hatch(xs[2]! + 1, 6, s - 2, s - 2, 3.2, 'skf') +
      [...'CRANE'].map((ch, i) => T(xs[i]! + s / 2, 12.5, ch, first[i] === 'e' ? 't tm2' : 't ts')).join('') +
      [0, 1, 3].map((i) => cross(xs[i]! + s - 2.5, 7.5, 'g', 1)).join('') + C(xs[4]! + s - 2.5, 7.5, 1.1, 'sf') +
      xs.map((x, i) => R(x, 23, s, s, i < 3 ? 'o ds' : 'c ds', 2)).join('') + [...'PLO'].map((ch, i) => T(xs[i]! + s / 2, 30.5, ch)).join('') +
      xs.map((x) => R(x, 41, s, s, 'c', 2)).join('');
  },
  // Stack Duel: the dark platform, stones in the game's colours stacked on it, the next stone hovering (dashed) above.
  // Who Am I?: somebody with a card on the forehead; the two others hold up "yes" and "no".
  'who-am-i': () =>
    P('M3 62v-8a13 10 0 0 1 26 0v8z', 'a') + C(16, 35, 8, 'fsk') + P('M67 62v-8a13 10 0 0 1 26 0v8z', 'w') + C(80, 35, 8, 'fsk') +
    P('M32 62v-7a16 12 0 0 1 32 0v7z', 'i') + C(48, 34, 12, 'fsk') + C(43.5, 37, 1.4, 'fn') + C(52.5, 37, 1.4, 'fn') + P('M44 42q4 3 8 0', 'fn') +
    R(37, 5, 22, 25, 'ob', 2) + T(48, 18, '?', 't tl') +
    R(8, 47, 16, 13, 'ob', 2) + P('M12 53.5L15 56.5L20.5 50.5', 'okl') + R(72, 47, 16, 13, 'ob', 2) + P('M77 50.5L83 56.5M83 50.5L77 56.5', 'dn'),
  // Impostor: four cards on the table; three show the same picture, one shows none.
  impostor: () =>
    [0, 1, 2, 3].map((i) => {
      const x = 5 + i * 22, odd = i === 2;
      return C(x + 10, 13, 6.5, 'fsk') + C(x + 8, 12.5, 0.9, 'fn') + C(x + 12, 12.5, 0.9, 'fn') + P(odd ? `M${x + 8} 16.5h4` : `M${x + 7.5} 15.5q2.5 2.5 5 0`, 'fn') +
        R(x, 24, 20, 32, odd ? 'ob ds' : 'ob', 2) +
        (odd ? T(x + 10, 40.5, '?', 't tl') : P(`M${x + 10} 32v13M${x + 5} 48h10M${x + 10} 45v3`, 'k') + P(`M${x + 3} 38a7 7 0 0 1 14 0z`, 'a'));
    }).join(''),
  // Somewhere in Between: a line between two posts with signs, a bird on it, the flag of the others below.
  'same-wave': () =>
    L(10, 62, 10, 20, 'gk') + L(86, 62, 86, 20, 'gk') + R(3, 9, 18, 11, 'ob', 1.5) + R(75, 9, 18, 11, 'ob', 1.5) + L(7, 14.5, 17, 14.5, 'mu') + L(79, 14.5, 89, 14.5, 'mu') +
    P('M10 27Q48 41 86 27', 'k') + P('M55 32.5q-1-10 7-11q4 0 4.5 4l3 1.500l-3 1q-1 5-6 5.500l-9 2z', 'w') + C(63.5, 24.5, 0.9, 'fn') +
    P('M38 33.500V52', 'k') + P('M38 40H22l4 6l-4 6H38Z', 'a'),
  // Crazy Eights: pack and pile in the middle, the own hand below.
  'crazy-eights': () =>
    back(28, 5, 15, 21) + back(26, 4, 15, 21) + card(52, 4, 15, 21, '8', 'H') + P('M74 10a7 7 0 1 1-1 9M73 23v-4.500h4.5', 'al') +
    ([['7', 'S'], ['8', 'C'], ['J', 'D'], ['K', 'H'], ['A', 'S']] as const).map(([r, k], i) => G(`rotate(${(i - 2) * 9} 48 110)`, card(39, 34, 18, 26, r, k))).join(''),
  // Cheat: cards face down with a claim, and one of them turned over: something else.
  'card-bluff': () =>
    P('M10 5H58a3 3 0 0 1 3 3V20a3 3 0 0 1-3 3H34l-6 6v-6H10a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z', 'ob') + ([['Q', 'S'], ['Q', 'H'], ['Q', 'C']] as const).map(([r, k], i) => card(14 + i * 13, 7, 10, 14, r, k)).join('') +
    G('rotate(-8 24 48)', back(14, 34, 17, 24)) + G('rotate(3 42 48)', back(33, 34, 17, 24)) + G('rotate(10 72 46)', card(62, 31, 20, 28, '7', 'D')) + P('M66 38L79 52M79 38L66 52', 'dn'),
  // Loose Threads: four threads on a cloth, with gaps.
  'trail-duel': () =>
    R(3, 3, 90, 58, 'c', 4) + P('M10 52C20 20 34 18 42 30S58 50 66 42', 'x1') + P('M71 37Q76 30 74 22', 'x1') + C(74, 21, 2.6, 'p1') +
    P('M88 12C70 4 58 10 52 18', 'x2') + P('M48 23Q38 34 26 28', 'x2') + C(25, 27.5, 2.6, 'p2') +
    P('M12 12C24 6 34 8 40 13', 'okl') + P('M88 54C76 60 60 58 50 52', 'pr ds'),
  'stack-duel': () =>
    R(4, 3, 88, 58, 'c', 3) +
    P('M26 47H70V53H62L63 61H33L34 53H26Z', 'pf') + R(35, 39, 22, 8, 's1', 1) + P('M38 39L42 32H53L56 39Z', 's2') +
    P('M41 9H59V14H53V21H47V14H41Z', 's0 ds') + L(50, 23, 50, 30, 'g ds'),
  // Skyscrapers: the 4×4 grid with edge clues; each filled cell shows a flat tower (a solid bar rising from the bottom,
  // height value/4, one window line per storey) and its digit on a chip in the corner; given towers are hatched.
  skyscrapers: () => {
    const s = 13, x0 = 26, y0 = 9;
    const v = ['2.43', '32.4', '1.32', '4.21'];
    const tower = (q: number, r: number, h: number, given: boolean) => {
      const x = x0 + q * s, y = y0 + r * s, w = 0.6 * s, l = x + 0.2 * s, b = y + s - 0.6, H = (h / 4) * 0.82 * s, st = H / h;
      let win = '';
      for (let k = 0; k < h; k++) win += `M${n(l + 0.16 * w)} ${n(b - H + (k + 0.47) * st)}H${n(l + 0.84 * w)}`;
      return (given ? R(l, b - H, w, H, 'c') + hatch(l, b - H, w, H, 2.2, 'fn') + R(l, b - H, w, H, 'fn', 0.6) : R(l, b - H, w, H, 'i', 0.6)) +
        P(win, 'win') + R(x + 0.8, y + 0.8, 4.6, 5, 'c', 1) + T(x + 3.1, y + 3.4, h, 't txs');
    };
    return grid(x0, y0, 4, 4, s, (q, r) => (q === r && r < 2 ? 'e' : 'c')) + R(x0, y0, 4 * s, 4 * s, 'fn') +
      v.map((line, r) => [...line].map((h, q) => (h === '.' ? '' : tower(q, r, Number(h), q === r && r < 2))).join('')).join('') +
      T(x0 + s / 2, y0 - 4.5, 3) + T(x0 + 2.5 * s, y0 - 4.5, 1) + T(x0 - 5, y0 + s / 2, 2) + T(x0 - 5, y0 + 2.5 * s, 2);
  },
  // Lights Out: the 3×3 board of square buttons; lit ones yellow with a sun, the others white with a ring.
  'lights-out': () => {
    const lit = ['110', '010', '001'];
    const s = 17, x0 = 22.5, y0 = 5.5;
    let out = R(x0 - 1.5, y0 - 1.5, 3 * s + 2, 3 * s + 2, 'e', 3);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) {
      const x = x0 + q * s, y = y0 + r * s, cx = x + (s - 1) / 2, cy = y + (s - 1) / 2;
      if (lit[r]?.[q] === '1') {
        let rays = '';
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          rays += `M${n(cx + 4.6 * Math.cos(a))} ${n(cy + 4.6 * Math.sin(a))}L${n(cx + 6.4 * Math.cos(a))} ${n(cy + 6.4 * Math.sin(a))}`;
        }
        out += R(x, y, s - 1, s - 1, 'sun', 2) + C(cx, cy, 3.1, 'sui') + P(rays, 'sus');
      } else out += R(x, y, s - 1, s - 1, 'c', 2) + C(cx, cy, 2.8, 'mu');
    }
    return out;
  },
  // Crate Pusher: brick walls, white floor, dashed goal rings, wooden crates (one already on its goal, green), the pusher.
  sokoban: () => {
    const s = 11, x0 = 4, y0 = 4.5;
    const map = ['WWWWWWWW', 'Wg...*WW', 'Wg..W..W', 'W@$.$..W', 'WWWWWWWW'];
    let out = '', bricks = '';
    map.forEach((line, r) => [...line].forEach((k, q) => {
      const x = x0 + q * s, y = y0 + r * s, cx = x + s / 2, cy = y + s / 2;
      if (k === 'W') {
        out += R(x, y, s, s, 'wl');
        bricks += `M${x} ${y + 5.5}h${s}M${x + 5.5} ${y}v5.5M${x} ${y + 5.5}v5.5`;
        return;
      }
      out += R(x, y, s, s, 'c');
      if (k === 'g') out += C(cx, cy, 3.2, 'ab ds');
      if (k === '$') out += R(x + 1.5, y + 1.5, 8, 8, 'cr', 1) + P(`M${x + 1.5} ${y + 1.5}l8 8m0-8l-8 8`, 'cre');
      if (k === '*') out += R(x + 1.5, y + 1.5, 8, 8, 'cd', 1) + check(cx, cy, 'sk', 0.9);
      if (k === '@') out += figure(cx, cy - 2.6, 0.7, 'p1');
    }));
    return out + P(bricks, 'wll');
  },
  // Laser Paths: the dark board with its grid, a green emitter whose dashed beam a mirror turns into the round target,
  // grey blocker tiles.
  'laser-circuit': () => {
    const s = 11, x0 = 20.5, y0 = 4.5;
    let gl = '';
    for (let i = 1; i < 5; i++) gl += `M${x0 + i * s} ${y0}v${5 * s}M${x0} ${y0 + i * s}h${5 * s}`;
    const cx = (q: number) => x0 + q * s + s / 2, cy = (r: number) => y0 + r * s + s / 2;
    return R(x0, y0, 5 * s, 5 * s, 'lf', 2) + R(x0 + s, y0 + s, s, s, 'lsel') + P(gl, 'lgd') +
      R(x0 + 1.5, y0 + 4 * s + 1.5, 8, 8, 'lbk', 1) + R(x0 + 3 * s + 1.5, y0 + 4 * s + 1.5, 8, 8, 'lbk', 1) +
      L(cx(4) - 1, cy(3), cx(2), cy(3), 'lgr') + L(cx(2), cy(3), cx(2), cy(4) - 3.6, 'lgr') +
      L(cx(2) - 3.5, cy(3) + 3.5, cx(2) + 3.5, cy(3) - 3.5, 'lmr') +
      C(cx(2), cy(4), 3.8, 'ltg') + T(cx(2), cy(4) + 0.3, 'G', 't tsm tli') +
      R(cx(4) - 1, cy(3) - 4, 9, 8, 'lgf', 1.5) + T(cx(4) + 3.5, cy(3) + 0.3, 'G', 't tsm tz') + poly([[cx(4) - 1.5, cy(3)], [cx(4) + 1, cy(3) - 1.8], [cx(4) + 1, cy(3) + 1.8]], 'tli');
  },
  // Circuit: square tiles; powered wires thick and solid on shaded tiles from the source to a lit lamp, unpowered
  // wires thin and dotted with red rings at their loose ends, dark lamps as grey rings.
  'circuit-puzzle': () => {
    const s = 17, x0 = 5.5, y0 = 6.5;
    const cx = (q: number) => x0 + q * s + s / 2, cy = (r: number) => y0 + r * s + s / 2;
    const loose = (x: number, y: number) => C(x, y, 1.4, 'c dn');
    return grid(x0, y0, 5, 3, s) + [[1, 1], [2, 1], [3, 1], [3, 0]].map(([q, r]) => R(x0 + q! * s, y0 + r! * s, s, s, 'sh')).join('') +
      R(x0, y0, 5 * s, 3 * s, 'fn', 2) +
      P(`M${cx(1)} ${cy(1)}H${cx(3)}V${cy(0) - 3}`, 'al') + P(`M${cx(3)} ${cy(1) - 8.5}h5`, 'al') + loose(cx(3) + 6.5, cy(1) - 8.5) +
      C(cx(1), cy(1), 4, 'a') + check(cx(1) + 0.4, cy(1) - 0.2, 'sk', 0.8) +
      R(cx(2) - 4, cy(1) - 4, 8, 8, 'i', 1.5) + P(`M${cx(2) - 2.5} ${cy(1)}h5M${cx(2)} ${cy(1) - 2.5}v5`, 'sk') +
      C(cx(0), cy(0), 3.4, 'mu') + L(x0 + 2, cy(0), cx(0) - 3.4, cy(0), 'mu dt') + loose(x0 + 2, cy(0)) +
      C(cx(4), cy(0), 3.4, 'mu') + C(cx(4), cy(1), 3.4, 'mu') + L(cx(4), cy(0) + 3.4, cx(4), cy(1) - 3.4, 'mu dt') +
      P(`M${cx(0)} ${cy(2) + 6}V${cy(2)}H${cx(1) + 3}`, 'mu dt') + loose(cx(0), cy(2) + 6) + loose(cx(1) + 3, cy(2)) +
      P(`M${cx(2) - 7} ${cy(2)}H${cx(4) + 7}M${cx(2)} ${cy(2) - 7}V${cy(2) + 6}`, 'mu dt') + loose(cx(2) - 7, cy(2)) + loose(cx(4) + 7, cy(2)) + loose(cx(2), cy(2) - 7);
  },
  // Memory: a grid of striped face-down cards with a diamond, two cards turned up (accent rim) showing their pictures.
  memory: () => {
    const s = 17, gap = 2.5, x0 = 10.25, y0 = 4;
    let out = '';
    for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) {
      const x = x0 + q * (s + gap), y = y0 + r * (s + gap);
      if (r === 0 && q < 2) continue;
      out += R(x, y, s, s, 'e', 2.5) + P(`M${x + 2} ${y + 7}l5-5M${x + 2} ${y + 15}l13-13M${x + 10} ${y + 15}l5-5`, 'bl') + diamond(x + s / 2, y + s / 2, 4, 'o');
    }
    const u = x0 + s / 2, b = x0 + s + gap + s / 2, cy = y0 + s / 2;
    return out + R(x0, y0, s, s, 'c ab', 2.5) + R(x0 + s + gap, y0, s, s, 'c ab', 2.5) +
      P(`M${u - 6} ${cy}a6 5.5 0 0 1 12 0z`, 'm4') + P(`M${u} ${cy}v4.5a1.4 1.4 0 0 1-2.8 0`, 'fn') +
      C(b - 3.8, cy + 2, 2.6, 'fn') + C(b + 3.8, cy + 2, 2.6, 'fn') + P(`M${b - 3.8} ${cy + 2}l2.5-5h4l1.3 5M${b - 1.3} ${cy - 3}l2.5 5`, 'ab');
  },
  // Texas Hold'em: the calm table as in the game: seat tiles in a row (yours active, one folded and dashed, the others
  // with two card backs), the community cards (flop out, turn and river slots dashed), the pot, your two hole cards.
  poker: () => {
    const seats = [0, 1, 2, 3].map((i) => {
      const x = 3 + i * 23;
      if (i === 1) return R(x, 2, 21, 15, 'c ds', 2) + L(x + 3, 6.5, x + 13, 6.5, 'g');
      return R(x, 2, 21, 15, i ? 'c' : 'c ab', 2) + L(x + 3, 6.5, x + (i ? 15 : 9), 6.5, i ? 'mu' : 'k') +
        (i ? back(x + 3, 9.5, 4.5, 6) + back(x + 8.5, 9.5, 4.5, 6) : L(x + 3, 11.5, x + 12, 11.5, 'g'));
    }).join('');
    const board = [['Q', 'D'], ['3', 'H'], ['9', 'S']].map(([r, k], i) => card(20 + i * 11.5, 20, 10, 14, r!, k!)).join('') +
      R(20 + 3 * 11.5, 20, 10, 14, 'c ds', 1.2) + R(20 + 4 * 11.5, 20, 10, 14, 'c ds', 1.2);
    return seats + board + C(18.5, 6.5, 2.2, 'o') + card(28, 37.5, 17.5, 24.5, 'J', 'C') + card(49, 37.5, 17.5, 24.5, '2', 'S') +
      L(72, 49, 78, 49, 'mu') + T(83, 49.5, 6, 't tsm');
  },
  // Skat: the two computer players' rows of card backs, the Skat face down beside the current trick, and your hand
  // as an overlapping fan of ten cards (default French faces: the corners show rank and suit, the last card in full).
  skat: () => {
    const backs = (x: number) => Array.from({ length: 7 }, (_, i) => back(x + 3 + i * 3.6, 7.5, 6, 8)).join('');
    const hand: [string, string][] = [['J', 'C'], ['J', 'S'], ['J', 'H'], ['10', 'C'], ['K', 'C'], ['9', 'C'], ['A', 'S'], ['8', 'S'], ['K', 'H'], ['8', 'H']];
    return R(3, 2, 44, 16, 'c', 2) + L(6, 5, 20, 5, 'mu') + backs(3) + R(49, 2, 44, 16, 'c', 2) + L(52, 5, 66, 5, 'mu') + backs(49) +
      back(19, 22.5, 7, 10) + back(27.5, 22.5, 7, 10) + card(46, 21, 9, 13, 'A', 'H') + card(57, 21, 9, 13, 'K', 'H') +
      R(3, 37, 90, 25, 'c ab', 2) +
      hand.map(([r, k], i) => {
        const x = 8 + i * 7.4, red = k === 'H';
        return R(x, 41, 11, 17, 'pcf', 1.2) + T(x + 2.6, 43.8, r, `t txs${red ? ' pcr' : ''}`) + suit(k, x + 2.6, 48.2, 1.6, red ? 'pcr' : 'pci');
      }).join('') + suit('H', 82.5, 50, 3, 'pcr');
  },
  // Code Breaker: earlier guesses as rows of coloured symbols with black/white feedback pegs, the draft row being
  // filled in, and the palette of the six symbols.
  mastermind: () => {
    const sym = (k: number, x: number, y: number, r: number) =>
      [C(x, y, r, 'm0 fn'), tri(x, y + 0.6, r, 'm1 fn'), R(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7, 'm2 fn'), diamond(x, y, r * 1.1, 'm3 fn'), star(x, y, r * 1.2, 'm4 fn'), ngon(x, y, r, 6, 'm5 fn', 0)][k]!;
    const guesses = [[0, 1, 2, 3], [3, 2, 4, 0]];
    const pegs = [['o', 'o', 'o', 'd'], ['i', 'o', 'o', 'd']];
    return guesses.map((g, i) => {
      const y = 3 + i * 16;
      return R(4, y, 88, 14, 'c', 3) + T(10, y + 7, i + 1, 't tsm') + g.map((k, j) => R(16 + j * 12, y + 2, 10, 10, 'e', 2) + sym(k, 21 + j * 12, y + 7, 3.3)).join('') +
        pegs[i]!.map((c, j) => C(80 + (j % 2) * 6, y + 4.3 + Math.floor(j / 2) * 5.4, c === 'd' ? 0.7 : 1.7, c)).join('');
    }).join('') +
      [0, 1, 2, 3].map((j) => R(24 + j * 13, 37, 11, 11, j === 0 ? 'e' : j === 1 ? 'c ab' : 'c ds', 2)).join('') + sym(5, 29.5, 42.5, 3.4) +
      [0, 1, 2, 3, 4, 5].map((k) => sym(k, 20.5 + k * 11, 57, 2.8)).join('');
  },
  // Black Box: the "x → ? → f" machine strip, then the experiment log (input and output per row, newest marked).
  'black-box': () =>
    R(24, 3, 11, 11, 'c ds', 2) + T(29.5, 8.5, 'x', 't tsm') + P('M38 8.5h3', 'g') + head(38, 8.5, 42, 8.5, 'd', 2.5) +
    R(43, 1.5, 14, 14, 'i', 2.5) + T(50, 8.7, '?', 't ts') + P('M59 8.5h3', 'g') + head(59, 8.5, 63, 8.5, 'd', 2.5) +
    R(64, 3, 11, 11, 'c ds', 2) + T(69.5, 8.5, 'f', 't tsm') +
    L(12, 22, 16, 22, 'g') + L(36, 22, 46, 22, 'g') + L(66, 22, 78, 22, 'g') +
    [[0, 1], [1, 3], [2, 5]].map(([a, b], i) => R(8, 26 + i * 11, 80, 10, i % 2 ? 'c' : 'e') + T(14, 31.2 + i * 11, i + 1, 't tsm tm2') + T(40, 31.2 + i * 11, a!, 't tsm') + T(71, 31.2 + i * 11, b!, 't tsm')).join('') +
    L(8, 26, 8, 36, 'al'),
  // Rule Hunt: the bold box with the triple that fits the hidden rule, the three inputs with the green "Does it fit?"
  // button, and the list of candidate rules, one of them already ruled out.
  'rule-discovery': () =>
    R(6, 3, 84, 13, 'ob', 3) + T(36, 10, 5) + C(43, 10, 0.9, 'i') + T(51, 10, 11) + C(59, 10, 0.9, 'i') + T(67, 10, 17) +
    [5, 11, 17].map((v, i) => R(8 + i * 15, 20, 13, 9, 'c', 2) + T(14.5 + i * 15, 24.8, v, 't tsm')).join('') + R(56, 20, 32, 9, 'a', 2.5) +
    [0, 1, 2].map((i) => {
      const y = 33 + i * 9.5;
      // The second rule is ruled out: shaded, its text muted, a cross at its end.
      return R(8, y, 80, 7.5, i === 1 ? 'e' : 'o', 1.5) + L(12, y + 3.8, 12 + [52, 44, 58][i]!, y + 3.8, i === 1 ? 'g' : 'tx') + (i === 1 ? cross(82, y + 3.8, 'fn', 1.6) : '');
    }).join(''),
  // Network Detective: the network on its panel, round nodes and the two square nodes named in the task, grey links.
  'graph-detective': () => {
    const p: Record<string, [number, number]> = { A: [19, 10], B: [48, 9.5], C: [20, 29], D: [77, 32], E: [24.5, 53.5], F: [50.5, 51], G: [76.5, 49.5] };
    return R(4, 1.5, 88, 61, 'e', 5) + ['AB', 'AC', 'BC', 'BG', 'CE', 'CF', 'EF', 'FG', 'DG'].map(([a, b]) => L(...p[a!]!, ...p[b!]!, 'gk')).join('') +
      Object.entries(p).map(([k, [x, y]]) => ('EG'.includes(k) ? R(x - 5.5, y - 5.5, 11, 11, 'ob', 1.5) : C(x, y, 6, 'ob')) + T(x, y + 0.5, k, 't tsm')).join('');
  },
  // Robot Program: the board with a brick wall, the green goal flag and the blue robot; the command buttons beside it.
  'logic-path': () => {
    const s = 12, x0 = 8, y0 = 8;
    let bricks = '';
    for (let r = 0; r < 3; r++) bricks += `M${x0 + s} ${y0 + r * s + 6}h${s}M${x0 + s + 6} ${y0 + r * s + 6}v6`;
    return grid(x0, y0, 4, 4, s) + R(x0, y0, 4 * s, 4 * s, 'fn', 2) + R(x0 + s, y0, s, 3 * s, 'wl') + P(bricks, 'wll') +
      L(x0 + 4, y0 + 2.5, x0 + 4, y0 + 9.5, 'fn') + P(`M${x0 + 4} ${y0 + 2.5}h5l-1.5 1.8 1.5 1.8h-5z`, 'ok') +
      C(x0 + 3.5 * s, y0 + 3.5 * s, 4.6, 'p1') + tri(x0 + 3.5 * s, y0 + 3.5 * s, 2.2, 'sf') +
      [0, 1, 2].map((i) => R(64, 9 + i * 15, 26, 11, 'c', 3)).join('') +
      L(70, 18, 70, 12, 'fn') + head(70, 18, 70, 11.5, 'i', 2.5) + L(75, 14.5, 85, 14.5, 'mu') +
      P('M72 33v-4h-3', 'fn') + head(72, 29, 68.5, 29, 'i', 2.5) + L(75, 29.5, 85, 29.5, 'mu') +
      P('M68 48v-4h3', 'fn') + head(68, 44, 71.5, 44, 'i', 2.5) + L(75, 44.5, 85, 44.5, 'mu');
  },
  // Flow Lab: lettered tanks (A and B full of hatched water), dotted pipes with numbered valves and arrowheads, goal line.
  'systems-puzzle': () => {
    const tank = (x: number, y: number, full: boolean) => (full ? R(x, y, 14, 17, 'fw') + hatch(x, y, 14, 17, 3.5, 'fh') : R(x, y, 14, 17, 'c')) + R(x, y, 14, 17, 'k');
    const valve = (x: number, y: number) => C(x, y, 3.6, 'c ds') + L(x - 1.5, y + 1.5, x + 1.5, y - 1.5, 'fn');
    const pipe = (x1: number, y1: number, x2: number, y2: number) => L(x1, y1, x2, y2, 'k dt') + valve((x1 + x2) / 2, (y1 + y2) / 2) + head(x1, y1, x2, y2);
    return tank(6, 12, true) + tank(41, 12, false) + tank(76, 12, false) + tank(6, 42, true) + tank(41, 42, false) +
      T(13, 6.5, 'A', 't tsm') + T(48, 6.5, 'C', 't tsm') + T(83, 6.5, 'E', 't tsm') + T(13, 36.5, 'B', 't tsm') + T(48, 36.5, 'D', 't tsm') +
      pipe(21, 20.5, 40, 20.5) + pipe(56, 20.5, 75, 20.5) + pipe(21, 50.5, 40, 50.5) + pipe(21, 42, 40, 30) + pipe(56, 42, 75, 30) +
      L(74, 15.5, 90, 15.5, 'fn ds');
  },
  // Fix the Machine: numbered rule cards (the next one marked), the step button, and the test case that fails.
  'debug-system': () =>
    [0, 1, 2].map((i) => R(10, 4 + i * 13, 36, 11, 'c', 3) + C(16, 9.5 + i * 13, 3.3, 'e') + T(16, 9.8 + i * 13, i + 1, 't tsm') + L(22, 9.5 + i * 13, 40 - (i % 2) * 8, 9.5 + i * 13, 'mu')).join('') +
    L(7, 4, 7, 15, 'al') + tri(50.5, 9.5, 2.5, 'a') +
    R(10, 47, 24, 11, 'a', 3) +
    R(54, 4, 38, 40, 'c ab', 3) + L(59, 11, 72, 11, 'k') + cross(85, 11, 'dn', 2) +
    [0, 1, 2].map((i) => L(59, 21 + i * 8, 66, 21 + i * 8, 'g') + L(70, 21 + i * 8, 87, 21 + i * 8, 'mu')).join(''),
  // Logic Grid: the numbered clue cards in a column on the left, one already used, and the grids on the right, two side by
  // side and the third below, with ticks and crosses.
  'constraint-grid': () => {
    const s = 5.5;
    let out = [0, 1, 2, 3].map((i) => {
      const y = 5 + i * 14;
      return T(5, y + 5.5, i + 1, 't txs tm2') + R(9, y, 26, 11, 'o', 2) + L(12, y + 4, 31, y + 4, i === 0 ? 'g' : 'tx') + L(12, y + 7.5, 24, y + 7.5, i === 0 ? 'g' : 'tx');
    }).join('');
    const marks = [['v..', '..x', 'x..'], ['.x.', 'v..', '..v'], ['x.v', '...', '.x.']];
    ([[44, 7], [70, 7], [57, 37]] as [number, number][]).forEach(([x0, y0], k) => {
      out += grid(x0, y0, 3, 3, s) + R(x0, y0, 3 * s, 3 * s, 'fn') + [0, 1, 2].map((r) => L(x0 - 5, y0 + r * s + s / 2, x0 - 2, y0 + r * s + s / 2, 'mu')).join('') +
        marks[k]!.map((line, r) => [...line].map((m, q) => {
          const cx = x0 + q * s + s / 2, cy = y0 + r * s + s / 2;
          return m === 'v' ? check(cx + 0.3, cy, 'fn', 0.65) : m === 'x' ? cross(cx, cy, 'g', 1.4) : '';
        }).join('')).join('');
    });
    return out;
  },
  // Proof Chain: the known statement (shaded, ticked), the goal, and the rules as rows of lettered chips; the rule that
  // can be applied now is marked.
  'minimal-proof': () => {
    const chip = (x: number, y: number, ch: string, cls = 'c') => R(x, y, 17, 8, cls, 2) + T(x + 4, y + 4.2, ch, 't tsm') + L(x + 8, y + 4, x + 14, y + 4, 'g');
    return chip(6, 4, 'B', 'sh ab') + check(26, 8, 'fn', 0.6) + chip(73, 4, 'D') +
      [['A', 'C'], ['B', 'C'], ['E', 'D']].map(([a, b], i) => {
        const y = 19 + i * 15;
        return R(4, y, 88, 12, i === 1 ? 'c ab' : 'c', 3) + (i === 1 ? tri(11, y + 6, 2.4, 'i') : C(11, y + 6, 2, 'o')) +
          chip(19, y + 2, a!, i === 1 ? 'sh ab' : 'c') + L(39, y + 6, 44, y + 6, 'fn') + head(39, y + 6, 46, y + 6, 'i', 2.5) + chip(48, y + 2, b!);
      }).join('');
  },
  // Bridges: a faint dot lattice, numbered round islands, single and double bridges.
  bridges: () => {
    const X = (c: number) => 18 + c * 10, Y = (r: number) => 5 + r * 9;
    const isl: [number, number, number][] = [[0, 1, 2], [4, 1, 3], [6, 1, 1], [4, 3, 1], [0, 4, 3], [6, 4, 3], [0, 6, 3], [2, 6, 4], [4, 6, 2], [6, 6, 2]];
    const pts: [number, number][] = [];
    for (let r = 0; r <= 6; r++) for (let c = 0; c <= 6; c++) if (!isl.some(([a, b]) => a === c && b === r)) pts.push([X(c), Y(r)]);
    return dots(pts, 'bl') +
      L(X(0) - 1.3, Y(4), X(0) - 1.3, Y(6)) + L(X(0) + 1.3, Y(4), X(0) + 1.3, Y(6)) + L(X(0), Y(6), X(2), Y(6)) +
      L(X(4), Y(1), X(6), Y(1)) + L(X(4), Y(1), X(4), Y(3)) + L(X(6) - 1.3, Y(4), X(6) - 1.3, Y(6)) + L(X(6) + 1.3, Y(4), X(6) + 1.3, Y(6)) +
      isl.map(([c, r, v]) => C(X(c), Y(r), 4.3, 'o') + T(X(c), Y(r) + 0.4, v, 't tsm')).join('');
  },
  // Unblock: the brown frame with its exit on the right, wooden blocks, the striped green star block.
  'sliding-blocks': () => {
    const s = 9, x0 = 21, y0 = 5;
    const blocks: [number, number, number, number][] = [[0, 0, 2, 1], [2, 0, 1, 2], [3, 0, 2, 1], [0, 1, 1, 2], [3, 1, 3, 1], [4, 2, 1, 2], [5, 2, 1, 2], [0, 3, 1, 3], [1, 3, 1, 2], [2, 3, 2, 1], [2, 4, 2, 1], [5, 4, 1, 2], [2, 5, 2, 1]];
    const box = (q: number, r: number, w: number, h: number, c: string) => R(x0 + q * s + 0.7, y0 + r * s + 0.7, w * s - 1.4, h * s - 1.4, c, 1.2);
    return R(x0 - 2.5, y0 - 2.5, 6 * s + 5, 6 * s + 5, 'fr', 3) + R(x0, y0, 6 * s, 6 * s, 'c') + R(x0 + 6 * s, y0 + 2 * s + 1, 2.5, s - 2, 'c') +
      blocks.map(([q, r, w, h]) => box(q, r, w, h, 'wd') + (w > h ? L(x0 + q * s + 2.5, y0 + r * s + s / 2, x0 + (q + w) * s - 2.5, y0 + r * s + s / 2, 'cre') : L(x0 + q * s + s / 2, y0 + r * s + 2.5, x0 + q * s + s / 2, y0 + (r + h) * s - 2.5, 'cre'))).join('') +
      box(1, 2, 2, 1, 'a') + star(x0 + 2 * s, y0 + 2.5 * s, 2.8, 'sf') +
      L(x0 + 6 * s + 4.5, y0 + 2.5 * s, x0 + 6 * s + 9, y0 + 2.5 * s, 'fn') + head(x0 + 6 * s + 4.5, y0 + 2.5 * s, x0 + 6 * s + 10, y0 + 2.5 * s, 'i', 2.5);
  },
  // River Crossing: the start bank with its figures (the courier and two parcels as chips), the striped river with the
  // wooden boat at the start bank, the empty goal bank.
  'river-crossing': () =>
    R(2, 4, 32, 56, 'rl', 2) + R(34, 4, 28, 56, 'rw') + hatch(34, 4, 28, 56, 7, 'rwv') + R(62, 4, 32, 56, 'rl', 2) +
    diamond(7, 9.5, 2.2, 'i') + star(67, 9.5, 2.5, 'i') + L(11, 9.5, 24, 9.5, 'k') + L(71, 9.5, 86, 9.5, 'k') +
    R(5, 15, 26, 10, 'c pr', 2) + figure(10, 17.5, 0.5, 'i') + L(14, 20, 24, 20, 'k') + L(26, 22, 29, 18, 'fn') +
    R(5, 28, 26, 10, 'c', 2) + R(8, 31, 5, 4, 'i', 0.5) + L(16, 33, 27, 33, 'k') +
    R(5, 41, 26, 10, 'c', 2) + R(8, 44, 5, 4, 'i', 0.5) + L(16, 46, 27, 46, 'k') +
    R(37, 15, 22, 24, 'bt', 4) + R(38.5, 16, 19, 19, 'bi', 3) + diamond(54, 19.5, 1.8, 'i') + L(41, 20, 48, 20, 'k') + lines(41, 25.5, [12, 8], 4, 'g'),
  // Review: the flash card with the question, a dashed divider and the answer below, then the three rating buttons.
  review: () =>
    R(14, 2, 68, 43, 'o', 3) + L(20, 7, 30, 7, 'g') + L(36, 14, 60, 14, 'k') + L(18, 21, 78, 21, 'g ds') + L(42, 26, 54, 26, 'g') +
    C(48, 32, 3, 'w') + L(38, 39.5, 58, 39.5, 'k') +
    R(16, 50, 20, 11, 'c ds', 3) + P('M24 54a2.6 2.6 0 1 0 3 0', 'fn') + R(38, 50, 20, 11, 'c', 3) + P('M45 54.5q1.5-1.5 3 0t3 0M45 57q1.5-1.5 3 0t3 0', 'fn') +
    R(60, 50, 20, 11, 'c fn', 3) + check(70, 55.5, 'fn', 0.8),
  // Sequence Memory: the 3×3 tiles; the tile lighting up now is dark green with a white dot and a thick rim.
  'sequence-memory': () => grid(20.5, 4.5, 3, 3, 17, (q, r) => (q === 2 && r === 2 ? 'a k' : 'c'), 2, 2.5) + C(20.5 + 2 * 19 + 8.5, 4.5 + 2 * 19 + 8.5, 2.4, 'sf'),
  // Pattern Memory: the 4×4 cells with the highlighted pattern to memorise (dark green, white dot, thick rim).
  'spatial-memory': () => {
    const s = 13.5, g = 1.5, x0 = 18.75, y0 = 2.75, pat = ['0,0', '1,0', '2,2'];
    return grid(x0, y0, 4, 4, s, (q, r) => (pat.includes(`${q},${r}`) ? 'a k' : 'c'), g, 2) +
      pat.map((k) => { const [q, r] = k.split(',').map(Number) as [number, number]; return C(x0 + q * (s + g) + s / 2, y0 + r * (s + g) + s / 2, 1.9, 'sf'); }).join('');
  },
  // Signal Watch: one symbol at a time on the card (here the target, a filled triangle) and the big Respond button.
  'signal-watch': () => R(34, 3, 28, 28, 'c', 3) + tri(48, 16, 7, 'i') + R(12.5, 35.5, 71, 23, 'pr', 5) + R(14, 37, 68, 20, 'a', 4),
  // Stay on Task: the number card, Even and Odd buttons, and a dashed "new message" extra to ignore.
  'distractor-control': () =>
    R(34, 12, 28, 25, 'c', 3) + T(48, 25, 55, 't tl') + R(60, 2, 32, 8, 'c ds', 4) + R(64, 4.3, 5, 3.6, 'fn', 0.5) + P('M64 4.3l2.5 2 2.5-2', 'fn') + L(72, 6, 88, 6, 'g') +
    R(12.5, 41.5, 36, 17, 'pr', 4) + R(14, 43, 33, 14, 'c', 3) + R(49, 43, 33, 14, 'c', 3),
  // Four in a Row: the light board with round holes; filled blue discs and red ring discs, the last move dashed.
  'connect-four': () => {
    const discs: Record<string, string> = { '2,2': 'p2', '2,3': 'p1', '2,4': 'p1', '2,5': 'p2', '3,3': 'p2', '3,4': 'p1', '3,5': 'p1', '4,4': 'p2', '4,5': 'p1', '6,5': 'p2' };
    const cx = (q: number) => 19.25 + q * 9.5, cy = (r: number) => 8 + r * 9.5;
    let out = R(14, 3, 67.5, 58, 'e', 3) + R(cx(2) - 4.6, 3.5, 9.2, 57, 'sh', 2);
    for (let r = 0; r < 6; r++) for (let q = 0; q < 7; q++) {
      const d = discs[`${q},${r}`];
      out += d === 'p1' ? C(cx(q), cy(r), 3.9, 'p1') : d === 'p2' ? C(cx(q), cy(r), 2.75, 'o x2') : C(cx(q), cy(r), 3.9, 'hb');
    }
    return out + C(cx(2), cy(2), 4.6, 'fn ds');
  },
  // Tic-Tac-Toe: the grey frame with white cells, blue crosses and red rings.
  'tic-tac-toe': () => {
    const s = 17, x0 = 20.5, y0 = 4.5;
    const at = (q: number) => x0 + q * (s + 2), mid = (q: number) => at(q) + s / 2;
    const x = (q: number, r: number) => P(`M${mid(q) - 4} ${mid(r) - 4 - x0 + y0}l8 8m0-8l-8 8`, 'x1');
    const o = (q: number, r: number) => C(mid(q), mid(r) - x0 + y0, 4.5, 'x2');
    return R(x0 - 2, y0 - 2, 3 * s + 8, 3 * s + 8, 'bd', 3) + grid(x0, y0, 3, 3, s, () => 'c', 2, 1.5) + x(0, 0) + x(0, 2) + o(2, 0) + o(1, 2);
  },
  // Slitherlink: dots with faint dotted guides, the clue numbers (satisfied ones greyed), part of the loop drawn thick.
  slitherlink: () => {
    const s = 11, x0 = 20.5, y0 = 4.5;
    const X = (a: number) => x0 + a * s, Y = (b: number) => y0 + b * s;
    let guides = '';
    const pts: [number, number][] = [];
    for (let i = 0; i <= 5; i++) {
      guides += `M${X(0)} ${Y(i)}H${X(5)}M${X(i)} ${Y(0)}V${Y(5)}`;
      for (let j = 0; j <= 5; j++) pts.push([X(i), Y(j)]);
    }
    const clues = ['0....', '0.1..', '.213.', '201.0', '2.21.'];
    const loop = [[4, 1], [3, 1], [3, 2], [4, 2], [4, 3], [3, 3], [3, 4]].map(([a, b], i) => `${i ? 'L' : 'M'}${X(a!)} ${Y(b!)}`).join('');
    return P(guides, 'bl dt') + P(loop, 'k') + dots(pts, 'k') +
      clues.map((line, r) => [...line].map((v, q) => (v === '.' ? '' : T(X(q) + s / 2, Y(r) + s / 2 + 0.4, v, v === '0' ? 't tm2' : 't'))).join('')).join('') +
      cross(X(4), Y(0) + s / 2, 'g', 1.3) + cross(X(1) + s / 2, Y(4), 'g', 1.3);
  },
  // N-back: the 3×3 grid with the current item (dark green, white dot) and the Match / No match buttons.
  'n-back': () => {
    const s = 12, g = 1.5, x0 = 28.5, y0 = 2;
    return grid(x0, y0, 3, 3, s, (q, r) => (q === 1 && r === 2 ? 'a k' : 'c'), g, 2) + C(x0 + s + g + s / 2, y0 + 2 * (s + g) + s / 2, 2.2, 'sf') +
      R(12.5, 44.5, 36, 17, 'pr', 4) + R(14, 46, 33, 14, 'a', 3) + R(49, 46, 33, 14, 'c', 3);
  },
  // Visual Search: the board of outlined crosses with the one tilted target among them, the focus frame on a cross.
  'visual-search': () => {
    const plus = (x: number, y: number, rot = 0) =>
      G(`translate(${x} ${y})${rot ? ` rotate(${rot})` : ''}`, P('M-1.6 -4.6H1.6V-1.6H4.6V1.6H1.6V4.6H-1.6V1.6H-4.6V-1.6H-1.6Z', 'o'));
    const at: [number, number][] = [[56, 11], [76, 10], [24, 27], [40, 27], [56, 27], [22, 42], [40, 44], [57, 44], [38, 56], [56, 55], [76, 55]];
    return R(12, 2, 72, 60, 'c', 3) + at.map(([x, y]) => plus(x, y)).join('') + plus(76, 27, 45) + R(49.5, 4.5, 13, 13, 'pr', 2);
  },
  // Keep in Mind: the shape card (a thick square), the Round and Corners buttons and the dashed Note button.
  'prospective-memory': () =>
    R(30, 2, 36, 30, 'c', 3) + R(40, 9, 16, 16, 'k', 1) + R(8.5, 34.5, 40, 15, 'pr', 4) + R(10, 36, 37, 12, 'c', 3) + R(49, 36, 37, 12, 'c', 3) + R(10, 52, 76, 9, 'c ds', 3),
  // Vivid Links: two picture cards (a bird and a glass of milk) with their names, a plus between them, the note field.
  association: () =>
    R(5, 3, 37, 36, 'c', 3) + C(21, 17, 5, 'm1') + C(27, 12.5, 3.2, 'm1') + P('M30 12l3 1-3 1z', 'w') + C(28, 11.8, 0.7, 'i') + P('M14 15l-4-2 1 4z', 'm1') + L(19, 22, 18, 25, 'fn') + L(23, 22, 24, 25, 'fn') +
    L(16, 32, 28, 32, 'k') + P('M48 18v6M45 21h6', 'mu') +
    R(54, 3, 37, 36, 'c', 3) + P('M66 8h12l-1.5 17.5h-9z', 'fbg fn') + L(66.3, 12, 77.7, 12, 'fn') + L(66, 32, 78, 32, 'k') +
    R(5, 45, 86, 12, 'c', 3),
  // Ambiguity Detector: the situation and the message (accent bar), then the check-box options, the first in focus.
  'ambiguity-detector': () =>
    R(4, 2, 88, 31, 'c', 3) + L(9, 7, 22, 7, 'g') + L(9, 12, 74, 12, 'mu') + L(9, 18, 22, 18, 'g') + L(9, 22.5, 9, 29, 'al') + L(13, 25.8, 60, 25.8, 'k') +
    R(3, 36, 45, 13, 'pr', 3) + [[4, 37], [50, 37], [4, 51], [50, 51]].map(([x, y]) => R(x!, y!, 42, 11, 'c', 2.5) + R(x! + 3, y! + 2.5, 5, 5, 'c', 1) + L(x! + 11, y! + 4, x! + 30, y! + 4, 'fn') + L(x! + 11, y! + 8, x! + 36, y! + 8, 'g')).join(''),
  // Audience Switch: the situation card, the audience chips (current one marked), the facts to tick for this audience.
  'audience-switch': () =>
    R(4, 2, 88, 20, 'c', 3) + L(9, 7, 50, 7, 'k') + lines(9, 12.5, [76, 40], 4.5) +
    R(4, 25, 28, 8, 'c ab', 4) + tri(9, 29, 2, 'i') + L(13, 29, 28, 29, 'fn') + R(34, 25, 24, 8, 'c', 4) + L(39, 29, 54, 29, 'fn') +
    [36, 45, 54].map((y, i) => row(4, y, 88, 8, [70, 40, 58][i]!)).join(''),
  // Deep Read: the article title and the text card in paragraphs, the "done reading" button below.
  'deep-read': () =>
    L(5, 5, 42, 5, 'k') + R(4, 10, 88, 42, 'c', 3) +
    [[15, [70, 72, 40]], [32, [72, 70, 56]], [47, [62]]].map(([y, ws]) => L(9, y as number, 10, y as number, 'g') + lines(15, y as number, ws as number[], 5)).join('') +
    R(4, 55, 24, 8, 'a', 3),
  // Faces & Names: the portrait (face on a light ground) beside name, age and job, then the feature chips.
  'faces-names': () =>
    R(5, 3, 86, 44, 'c', 3) + R(8, 6, 26, 38, 'fbg', 2) + P('M10 44v-2.5a11 7 0 0 1 22 0v2.5z', 'fsh') + R(18.5, 29, 5, 7, 'fsk') +
    C(21, 21, 7.5, 'fsk') + P('M14 22q7 13 14 0q-7 4-14 0z', 'fhr') + C(18, 19.5, 1.9, 'fn') + C(24, 19.5, 1.9, 'fn') + L(19.9, 19.5, 22.1, 19.5, 'fn') +
    L(40, 14, 62, 14, 'k') + lines(40, 22, [18, 32, 36], 6) +
    [5, 30, 55].map((x, i) => R(x, 52, [22, 22, 30][i]!, 9, 'c', 4.5)).join(''),
  // Briefing Game: the situation card, the three step chips (Sort current), then the message cards with a section menu.
  'briefing-game': () =>
    R(4, 2, 88, 17, 'c', 3) + L(8, 7, 56, 7, 'k') + lines(8, 12, [80], 4) +
    R(4, 22, 22, 8, 'c ab', 4) + tri(9, 26, 2, 'i') + L(13, 26, 22, 26, 'fn') + R(28, 22, 18, 8, 'c', 4) + R(48, 22, 22, 8, 'c', 4) +
    [34, 49].map((y, i) => R(4, y, 88, 13, 'c', 3) + C(10, y + 4, 2.6, 'e') + L(15, y + 4, [72, 80][i]!, y + 4, 'mu') + R(15, y + 7, 22, 4.5, 'c', 1.5)).join(''),
  // Compression Challenge: the text card's title, the five step chips (first current), the sentences to tick.
  'compression-challenge': () =>
    R(4, 2, 88, 13, 'c', 3) + L(8, 6.5, 38, 6.5, 'k') + L(8, 11, 56, 11, 'g') +
    [0, 1, 2, 3, 4].map((i) => R(4 + i * 18, 18, 16, 7, i ? 'c' : 'c ab', 3.5)).join('') +
    [29, 40, 51].map((y, i) => row(4, y, 88, 9, [72, 50, 64][i]!)).join(''),
  // Best Plan: the road-network problem — lettered villages, one square junction, two built roads (thick, solid,
  // filled cost badges) and three possible roads (dashed, outlined cost badges).
  'mini-optimizer': () => {
    const p: Record<string, [number, number]> = { A: [16, 14], B: [56, 11], C: [84, 34], D: [20, 52], J: [50, 38] };
    const road = (a: string, b: string, built: boolean, cost: number) => {
      const [x1, y1] = p[a]!;
      const [x2, y2] = p[b]!;
      const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
      return L(x1, y1, x2, y2, built ? 'al' : 'mu ds') + R(mx - 4.5, my - 4, 9, 8, built ? 'a' : 'c', 2) + T(mx, my + 0.3, cost, built ? 't tsm ts' : 't tsm');
    };
    return R(4, 1.5, 88, 61, 'e', 5) + road('A', 'J', true, 3) + road('J', 'D', true, 2) + road('A', 'B', false, 4) + road('B', 'C', false, 3) + road('J', 'C', false, 4) +
      Object.entries(p).map(([k, [x, y]]) => (k === 'J' ? R(x - 5, y - 5, 10, 10, 'ob', 1) + T(x, y + 0.5, 1, 't tsm') : C(x, y, 6, 'ob') + T(x, y + 0.5, k, 't tsm'))).join('');
  },
  'pixel-peel': () => {
    // A banded pixel scene like the game's pictures (sky, a pale sun, a dark temple silhouette, teal water) inside its
    // dotted symbol border, the row of five free waiting places under it, and four shooter tiles below.
    const pic = ['44444444444444', '444444444ss444', '4444k4k44ss444', '444kkkkk444444', '33kkkkkkk33333', '55555555555555', '55005555550055'];
    const fill: Record<string, string> = { '4': 'm4', '3': 'm3', '5': 'm5', '0': 'm1', k: 'lf', s: 'sun' };
    const s = 3.6, x0 = 23, y0 = 4, w = 14, h = 7;
    let out = R(x0 - 3, y0 - 3, w * s + 6, h * s + 6, 'e', 2.5);
    let ticks = '';
    for (let q = 0; q < w; q++) ticks += `M${n(x0 + q * s + s / 2)} ${n(y0 - 1.8)}h0M${n(x0 + q * s + s / 2)} ${n(y0 + h * s + 1.8)}h0`;
    for (let r = 0; r < h; r++) ticks += `M${n(x0 - 1.8)} ${n(y0 + r * s + s / 2)}h0M${n(x0 + w * s + 1.8)} ${n(y0 + r * s + s / 2)}h0`;
    out += P(ticks, 'mu');
    pic.forEach((row, r) => [...row].forEach((ch, q) => {
      out += R(x0 + q * s, y0 + r * s, s - 0.3, s - 0.3, fill[ch] as string, 0.4);
    }));
    out += [0, 1, 2, 3, 4].map((i) => R(21 + i * 11.2, 35, 9, 6, 'c ds', 1.5)).join('');
    const token = (x: number, c: string, num: number, symbol: string) => R(x, 45, 19, 15, 'o', 3) + R(x + 2, 47, 8, 11, c, 1.5) + symbol + T(x + 14.3, 52.9, num, 't tsm');
    out += token(8, 'm2', 9, R(12.3, 50.6, 3.4, 3.8, 'sf'));
    out += token(29, 'm4', 6, poly([[35, 49.4], [37.6, 55.2], [32.4, 55.2]], 'sf'));
    out += token(50, 'm5', 4, C(56, 52.5, 2.1, 'sf'));
    out += token(71, 'm1', 8, poly([[77, 49.6], [79.6, 52.5], [77, 55.4], [74.4, 52.5]], 'sf'));
    return out;
  },
  // Estimation Lab: the model as stacked factor cards, each with its small operator badge; the given factors shaded with
  // their value, the one being estimated with its input and the ×10 steppers; the model result in an outlined box below.
  'fermi-lab': () => {
    const times = (x: number, y: number) => cross(x, y, 'fn', 1.3);
    const eq = (x: number, y: number) => P(`M${x} ${y - 0.9}h2.6M${x} ${y + 0.9}h2.6`, 'fn');
    const badge = (y: number, op: string) => R(15, y, 6, 6, 'o', 1) + (op === 'x' ? times(18, y + 3) : P(`M16.4 ${y + 3}h3.2`, 'fn') + C(18, y + 1.5, 0.45, 'i') + C(18, y + 4.5, 0.45, 'i'));
    let out = R(12, 4, 72, 12, 'e', 2) + badge(7, 'x') + L(25, 8.5, 46, 8.5, 'tx') + eq(25, 12.6) + T(33, 12.8, 75, 't txs') + R(66, 8.5, 14, 5, 'o', 2.5);
    out += R(12, 19, 72, 14, 'o', 2) + badge(23, 'x') + R(25, 22.5, 22, 8, 'c', 1.5) + R(25, 22.5, 22, 8, 'pr', 1.5);
    out += times(50.5, 26.6) + T(55, 26.7, 10, 't txs') + R(60, 23.5, 6, 6, 'o', 1) + P('M61.8 26.5h2.4', 'fn') + T(69.5, 26.7, 0, 't txs') +
      R(73, 23.5, 6, 6, 'o', 1) + P('M74.8 26.5h2.4M76 25.3v2.4', 'fn');
    out += R(12, 36, 72, 12, 'e', 2) + badge(39, '/') + L(25, 40.5, 42, 40.5, 'tx') + eq(25, 44.6) + T(33, 44.8, 24, 't txs') + R(66, 40.5, 14, 5, 'o', 2.5);
    out += R(12, 51, 72, 9, 'ob', 2) + L(17, 55.5, 40, 55.5, 'tx');
    return out;
  },

  // Many Lives: the game's scene on its warm paper: sky over a tan ground band, the house with terracotta roof, blue
  // window and brown door, the person in rust with slate legs, a green chalkboard for the school years; meters on top.
  'many-lives': () => {
    let out = R(4, 4, 88, 56, 'mlsk', 3) + R(4, 47, 88, 11, 'mlgr');
    [[8, 0.7], [30, 0.5], [52, 0.6], [74, 0.4]].forEach(([x, f]) => {
      out += L(x as number, 9, (x as number) + 14, 9, 'g') + L(x as number, 9, (x as number) + 14 * (f as number), 9, 'al');
    });
    out += R(10, 31, 22, 17, 'mlwa') + poly([[7, 32], [21, 20], [35, 32]], 'mlrf') + R(13.5, 35, 6, 6, 'mlwi') + R(23, 38, 5.5, 10, 'mldr');
    out += R(43, 34, 10, 11, 'mlbd', 3) + C(48, 28, 5, 'fsk') + P('M43 27c0-6.5 10-6.5 10 0c-2.5-2.5-7.5-2.5-10 0z', 'fhr');
    out += R(44, 45, 3, 4, 'd') + R(49, 45, 3, 4, 'd');
    out += R(63, 24, 25, 16, 'mlbr', 1.5) + L(67, 29, 84, 29, 'mlch') + L(67, 32.5, 82, 32.5, 'mlch') + L(67, 36, 78, 36, 'mlch');
    return out;
  },
  // Probability Detective: the case file (folded corner, story lines), the belief split bar (solid ● share, hatched ■
  // share, the estimate ◆ on the split) and a small counting board: one root box, two hypothesis boxes, each split
  // into a bold box that fits the clue and a dashed one that does not. No text or digits (language-neutral).
  'probability-detective': () =>
    P('M6 3h76l8 6v10H6Z', 'e') + P('M82 3v6h8', 'fn') + L(12, 8.5, 66, 8.5, 'mu') + L(12, 13, 52, 13, 'mu') +
    R(8, 23, 46, 7, 'a', 1) + R(54, 23, 34, 7, 'o', 1) + hatch(54, 23, 34, 7, 3, 'fn') + diamond(54, 26.5, 4.5, 'o') +
    R(38, 35, 20, 7, 'o', 1.5) + L(48, 42, 25, 46, 'fn') + L(48, 42, 71, 46, 'fn') +
    R(15, 46, 20, 6, 'o', 1.5) + R(61, 46, 20, 6, 'o', 1.5) +
    L(25, 52, 15, 55, 'fn') + L(25, 52, 35, 55, 'fn') + L(71, 52, 61, 55, 'fn') + L(71, 52, 81, 55, 'fn') +
    R(6, 55, 18, 6, 'ob', 1.5) + R(27, 55, 17, 6, 'o ds', 1.5) + R(52, 55, 17, 6, 'ob', 1.5) + R(72, 55, 18, 6, 'o ds', 1.5),
  // Atlas Explorer: the world as the game shows it: a pale oval sea with curved meridians and straight parallels, cream
  // land with thin borders, the target country outlined in bold dots, and the orange crosshair of the marker.
  'atlas-explorer': () => {
    let out = R(4, 4, 88, 56, 'e', 3) + P('M10 32a38 24 0 1 0 76 0a38 24 0 1 0 -76 0z', 'aesea');
    out += [-0.66, -0.33, 0, 0.33, 0.66].map((k) => P(`M48 8Q${n(48 + k * 76)} 32 48 56`, 'aegr')).join('');
    out += [[20, 32.9], [32, 38], [44, 32.9]].map(([y, w]) => L(48 - (w as number), y as number, 48 + (w as number), y as number, 'aegr')).join('');
    out += P('M20 15q8-3 12 2t-2 8q-3 2-1 6t4 10q-1 6-5 4q-4-8-6-14t-2-16z', 'aeld');
    out += P('M45 14q6-2 9 1t-1 5q4 1 5 6t-3 12q-3 6-6 2q-2-6-4-10t0-10q-2-3 0-6z', 'aeld');
    out += P('M58 13q12-3 20 3t2 10q-4 2-8 1t-6 4q-3-2-5-8t-3-10z', 'aeld') + P('M71 40q5-2 8 1t-2 5q-4 1-6-6z', 'aeld');
    out += P('M48 25q4 1 5 6t-3 12q-3 6-6 2q-2-6-4-10t1-9q4-2 7-1z', 'aetg');
    out += C(70, 24, 3.4, 'pr') + P('M70 18.5v3M70 26.5v3M64.5 24h3M72.5 24h3', 'pr');
    return out;
  },
  // Sense of Time: three stacked order cards with ▲▼ handles above the timeline: an axis whose ticks close up towards
  // the right (the squeezed scale), the hatched accepted range with a bold outline and the answer ◆ just left of it.
  // No text or digits; not mirrored (the timeline runs left to right in every locale).
  timeline: () =>
    [3, 14, 25].map((y, i) =>
      R(14, y, 68, 9, 'e', 2) + L(20, y + 4.5, 20 + [40, 32, 36][i]!, y + 4.5, 'mu') +
      tri(73, y + 3, 1.8, 'i') + poly([[71.2, y + 5.6], [74.8, y + 5.6], [73, y + 7.6]], 'i')).join('') +
    L(4, 48, 92, 48, 'k') + [8, 36, 58, 74, 86].map((x) => L(x, 44.5, x, 51.5, 'k')).join('') +
    R(44, 43, 11, 10, 'ob', 1) + hatch(44, 43, 11, 10, 3, 'fn') + diamond(39, 48, 4.2, 'a'),
  // Pond & Meadow: the pond as the game draws it (pale sky strip, water tinted by the algae, wavy surface, brown mud
  // below, clusters of algae dots, water fleas as dark teardrops with antennae) and the chart beside it: axes, the grey
  // "before" band with its flat line, and the dashed prediction reaching into the weeks still to run.
  ecosystem: () => {
    let out = R(4, 4, 50, 56, 'ecwa', 3) + R(4, 4, 50, 8, 'ecsk') + R(4, 12, 50, 34, 'ecti');
    out += P('M4 13q4-2 8 0t8 0t8 0t8 0t8 0t8 0', 'ecln') + P('M4 46q6-3 12 0t13 0t13 0t12 0V60H4Z', 'ecmd');
    ([[11, 20], [30, 17], [44, 26], [16, 35], [38, 38]] as [number, number][]).forEach(([x, y]) => {
      out += C(x, y, 1.3, 'ecal') + C(x + 2.6, y + 0.8, 1.3, 'ecal') + C(x + 1.1, y + 2.6, 1.3, 'ecal');
    });
    ([[23, 27], [33, 31], [10, 28]] as [number, number][]).forEach(([x, y]) => {
      out += P(`M${x} ${y}q2.2 2.6 0 5q-2.2-2.4 0-5z`, 'ecan') + P(`M${x - 0.4} ${y + 0.4}l-1.6-2.2M${x + 0.4} ${y + 0.4}l1.6-2.2`, 'fn');
    });
    out += R(58, 4, 34, 56, 'o', 3) + R(64, 9, 8, 43, 'e') + L(64, 9, 64, 52, 'fn') + L(64, 52, 88, 52, 'fn');
    out += L(64, 30, 72, 30, 'k') + P('M72 30q5-14 16-13', 'mu ds');
    return out;
  },
  // Tones & Chords: a five-line staff fragment with two stacked noteheads a third apart on one stem and three sound-wave
  // arcs to their right; below, one octave of piano keys (7 white, 5 black) with two keys marked by dots. No text and no
  // clef glyph; not mirrored (pitch rises left to right in every locale).
  harmony: () =>
    [5, 10, 15, 20, 25].map((y) => L(6, y, 62, y, 'fn')).join('') +
    `<ellipse cx="30" cy="20" rx="3.1" ry="2.2" transform="rotate(-20 30 20)" class="i"/>` +
    `<ellipse cx="30" cy="15" rx="3.1" ry="2.2" transform="rotate(-20 30 15)" class="i"/>` +
    L(32.9, 19.4, 32.9, 2.5, 'fn') +
    [0, 1, 2].map((i) => P(`M${44 + i * 5} ${11 - i * 2}q${4 + i * 1.5} ${7 + i * 2} 0 ${14 + i * 4}`, 'ab')).join('') +
    [0, 1, 2, 3, 4, 5, 6].map((i) => R(6 + i * 12, 36, 12, 25, 'c', 1)).join('') +
    [0, 1, 3, 4, 5].map((i) => R(6 + (i + 1) * 12 - 3.6, 36, 7.2, 15, 'i', 0.8)).join('') +
    C(12, 55, 2.6, 'a') + C(36, 55, 2.6, 'a'),
  // Weight & Balance: the lever on its grey panel: a white bar with positions 4…0…4 above it, peg dots and the pivot,
  // the outlined triangle stand, and two weights hanging from rings.
  'balance-lab': () => {
    let out = R(4, 4, 88, 56, 'e', 3) + R(12, 21, 72, 5, 'o', 2.5);
    for (let i = -4; i <= 4; i++) out += T(48 + i * 8, 15.5, Math.abs(i), 't txs') + (i ? C(48 + i * 8, 23.5, 0.7, 'd') : '');
    out += poly([[48, 26], [37, 54], [59, 54]], 'o') + C(48, 23.5, 1.7, 'i');
    for (const [x, kg] of [[32, 4], [64, 4]] as const) {
      out += L(x, 26, x, 29, 'fn') + C(x, 30.2, 1.2, 'fn') + P(`M${x - 4.5} 41h9l-1.6-9h-5.8z`, 'blw') + T(x, 37, kg, 't txs');
    }
    return out;
  },
};

/** Pictures made only of text cards and lines: these follow the reading direction (flipped in RTL). */
export const MIRRORED: ReadonlySet<string> = new Set(['ambiguity-detector', 'audience-switch', 'deep-read', 'briefing-game', 'compression-challenge']);

/** Neutral glyph for a game without its own preview yet (circle, square, triangle). */
const FALLBACK = () => C(28, 34, 11, 'a') + R(40, 22, 22, 22, 'o', 3) + tri(74, 36, 11, 'i');

/** Games whose card shows a picture rendered by the game itself instead of a drawing (see the header comment). */
export const PHOTOS: ReadonlySet<string> = new Set(['relay-command', 'card-quest', 'tower-defense', 'hold-the-line', 'adventure-a', 'adventure-b', 'adventure-c', 'adventures', 'rc-racer', 'rc-flight', 'snow-glide']);

/** Same-origin URL of a game's preview photo, under the app's base URL (works at any deploy path and offline). */
export const photoUrl = (id: string, scheme: 'light' | 'dark'): string => `${import.meta.env.BASE_URL}previews/${id}-${scheme}.webp`;

export const hasPreview = (id: string): boolean => Object.hasOwn(PREVIEWS, id) || PHOTOS.has(id);
export const previewIds = (): string[] => [...Object.keys(PREVIEWS), ...PHOTOS];

const PHOTO_IMG = { alt: '', 'aria-hidden': 'true', width: '96', height: '64', decoding: 'async', loading: 'lazy', class: 'game-preview game-preview--photo' };

/** The markup of a game's preview: a `<picture>` for photo games, SVG for all others (the neutral glyph for unknown ids). */
export const previewMarkup = (id: string): string => {
  if (PHOTOS.has(id)) {
    const img = Object.entries({ src: photoUrl(id, 'light'), ...PHOTO_IMG }).map(([k, v]) => ` ${k}="${v}"`).join('');
    return `<picture class="game-preview-picture"><source media="(prefers-color-scheme: dark)" srcset="${photoUrl(id, 'dark')}"><img${img}></picture>`;
  }
  const body = (PREVIEWS[id] ?? FALLBACK)();
  const cls = `game-preview${MIRRORED.has(id) ? ' game-preview--flow' : ''}${hasPreview(id) ? '' : ' game-preview--generic'}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64" class="${cls}" aria-hidden="true" focusable="false">${body}</svg>`;
};

/**
 * The preview as a DOM element: a photo game's `<picture>` built element by element; otherwise the drawing, parsed
 * as SVG XML (a constant from this module, never user text);
 * if it ever failed to parse, the neutral glyph is used instead.
 */
export const gamePreview = (id: string): Element => {
  if (PHOTOS.has(id)) {
    const picture = document.createElement('picture');
    picture.className = 'game-preview-picture';
    const source = document.createElement('source');
    source.media = '(prefers-color-scheme: dark)';
    source.srcset = photoUrl(id, 'dark');
    const img = document.createElement('img');
    for (const [k, v] of Object.entries({ src: photoUrl(id, 'light'), ...PHOTO_IMG })) img.setAttribute(k, v);
    picture.append(source, img);
    return picture;
  }
  const parse = (markup: string) => {
    const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
    const root = doc.documentElement;
    return root.nodeName === 'svg' && !doc.querySelector('parsererror') ? root : undefined;
  };
  const root = parse(previewMarkup(id)) ?? parse(previewMarkup(''));
  return document.importNode(root!, true);
};
