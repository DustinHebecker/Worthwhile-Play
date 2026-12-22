import { HYDRO, RELAY, SPUR, TRAIL_SHAPES } from './trail';
import {
  AMBER,
  EDGE,
  LAMP,
  RIM,
  SEAM,
  SHADOW,
  STEEL_D,
  STEEL_L,
  box,
  defs,
  effectOf,
  ell,
  ellipse,
  g,
  grating,
  line,
  linear,
  objectState,
  panels,
  path,
  radial,
  range,
  rect,
  seg,
  standingYou,
  stripLight,
  type St
} from './art';

/**
 * Code-drawn scenes of chapter 9, the second traveller's trail, in the station-now style of chapter 4 (`art-now.ts`):
 * steel panels, strip lights, every light burning. Her effects are drawn as a worn diamond with a soft glow that dims as
 * it fades (two pips, one pip, an outline), never by colour alone. Time objects show their state by shape and position:
 * the blast hatch's leaf up, halfway or down, you outside, in the doorway, in the alcove, with or without the cradle;
 * the ice as a block, a smaller block with drips, a slush pile, gone (the node dry in the tray) or under a flood, the
 * drain's flap open, tilting, shut or tilting back; the fold as a slit, a half-open or a full eye, the relay's needle
 * low, high or the breaker down, the reel's spokes turned and the sound arcs it gives (none to three). A held thing gets
 * a dashed brace ring. Marks and effect glyphs are left to the engine view. No `<text>` and no randomness.
 */

const S = TRAIL_SHAPES;
const STONE = '#9a958a';
const STONE_D = '#6a665e';
const WORN = '#e6d7a8';
const LEAF = '#5d7a3c';
const ICE = '#cfe8f2';
const ICE_D = '#8fb6c6';
const WATER = '#3d6f8a';
const pick = <T>(table: Readonly<Record<string, T>>, key: string, fallback: T): T => table[key] ?? fallback;

/** A dashed brace ring: the art's sign of a held thing (the view draws the effect glyph). */
const brace = (cx: number, cy: number, rx: number, ry: number): SVGElement =>
  ellipse(cx, cy, rx, ry, 'none', { stroke: RIM, 'stroke-width': 4, 'stroke-dasharray': '30 16', class: 'advb-brace' });

/** A small diamond outline centred on (x, y) (path data). */
const diamond = (x: number, y: number, r: number): string => `M${x} ${y - r}L${x + r * 0.7} ${y}L${x} ${y + r}L${x - r * 0.7} ${y}Z`;

/** Her effect: a worn diamond whose glow and pips say how much is left (`level` 0 = faded … 2 = strong). */
function wornDiamond(cls: string, st: string, x: number, y: number, level: number, glowId: string): SVGGElement {
  return g(
    { class: cls, 'data-state': st },
    level > 0 ? ellipse(x, y, 40 + level * 14, 40 + level * 14, `url(#${glowId})`, { opacity: 0.4 + level * 0.25 }) : g({}),
    path(diamond(x, y, 26), level > 0 ? WORN : 'none', { stroke: WORN, 'stroke-width': 3, opacity: level > 0 ? 1 : 0.45 }),
    level > 0 ? path(range(level).map((i) => ell(x - 10 * (level - 1) + i * 20, y + 44, 5, 5)).join(''), WORN) : g({})
  );
}

// ---------------------------------------------------------------------------------------------------------
// Keel gallery (hub)

function keel(state: St): SVGGElement {
  const pl = S.keel.pylon;
  const sp = S.keel.speaker;
  const ga = S.keel.gauge;
  const sh = S.keel.shimmer;
  const hs = S.keel['spur-hatch'];
  const hd = S.keel['hydro-door'];
  const rd = S.keel['relay-door'];
  const open = (state.flags['ilo-knows'] ?? 0) > 0;
  const thawed = (state.time?.stages['spur'] ?? 0) > 0;
  const lit = (state.time?.stages['hydro'] ?? 0) > 0;
  const pcx = pl.x + pl.w / 2;
  // The trail: small worn diamonds on the frames, leading along the gallery.
  const trail = range(16)
    .map((i) => diamond(170 + i * 88, 150 + (i % 2) * 40, 9))
    .join('');
  return g(
    { class: 'advb-keel' },
    defs(
      linear('advb-kl-wall', [[0, '#19212d'], [0.6, '#263042'], [1, '#161d28']]),
      radial('advb-kl-glow', [[0, LAMP, 0.4], [1, LAMP, 0]]),
      radial('advb-kl-shim', [[0, '#f2fbff', 0.75], [0.5, '#a9e6f5', 0.35], [1, '#a9e6f5', 0]]),
      radial('advb-kl-green', [[0, '#cfe8b0', 0.9], [0.6, '#7fa35a', 0.45], [1, '#7fa35a', 0]]),
      linear('advb-kl-floor', [[0, '#1d2531'], [1, '#0c1017']])
    ),
    rect(0, 0, 1600, 900, 'url(#advb-kl-wall)'),
    stripLight(260, 44, 420, true, 'advb-kl-glow'),
    stripLight(1000, 44, 420, true, 'advb-kl-glow'),
    panels(0, 60, 1600, 660, 220, 91, '#2b3546'),
    grating(720, 800, 380, 93, 'url(#advb-kl-floor)'),
    // Frames down the gallery, each with its small worn diamond.
    line(range(8).map((i) => seg(110 + i * 200, 60, 110 + i * 200, 720)).join(''), STEEL_D, 12),
    path(trail, 'none', { stroke: WORN, 'stroke-width': 3, opacity: 0.8 }),
    // The ninth pylon's foot, with the port and the stone core: your diamond and a worn one beside it.
    rect(pl.x + 60, pl.y, pl.w - 120, pl.h, '#b8c0c9', { stroke: SEAM, 'stroke-width': 4 }),
    line(seg(pl.x + 60, pl.y + 120, pl.x + pl.w - 60, pl.y + 120) + seg(pl.x + 60, pl.y + 480, pl.x + pl.w - 60, pl.y + 480), SEAM, 4),
    ellipse(pcx, pl.y + 300, 70, 90, SEAM),
    ellipse(pcx, pl.y + 300, 56, 76, STONE, { stroke: STONE_D, 'stroke-width': 5 }),
    path(diamond(pcx - 18, pl.y + 290, 16), 'none', { stroke: LAMP, 'stroke-width': 3 }),
    path(diamond(pcx + 20, pl.y + 316, 14), 'none', { stroke: WORN, 'stroke-width': 3, opacity: 0.85 }),
    // Ilo's speaker and lens.
    rect(sp.x + 20, sp.y + 70, sp.w - 40, sp.h - 80, SEAM, { rx: 10 }),
    line(range(5).map((i) => seg(sp.x + 34, sp.y + 88 + i * 14, sp.x + sp.w - 34, sp.y + 88 + i * 14)).join(''), '#465469', 4),
    ellipse(sp.x + sp.w / 2, sp.y + 36, 26, 26, '#9fe3f2', { stroke: SEAM, 'stroke-width': 5 }),
    // The anchor gauge on the deck plates: its needle dead centre.
    rect(ga.x + 10, ga.y + 20, ga.w - 20, ga.h - 30, STEEL_D, { rx: 12, stroke: SEAM, 'stroke-width': 4 }),
    path(`M${ga.x + 30} ${ga.y + 120}A45 45 0 0 1 ${ga.x + ga.w - 30} ${ga.y + 120}Z`, '#dfe6ee', { stroke: SEAM, 'stroke-width': 3 }),
    line(seg(ga.x + ga.w / 2, ga.y + 120, ga.x + ga.w / 2, ga.y + 82), AMBER, 5),
    // The shimmer at the far end: shut (a pale heat haze), or opened by Ilo (green beyond).
    g(
      { class: 'advb-keel-shimmer', 'data-open': open ? 1 : 0 },
      ellipse(sh.x + sh.w / 2, sh.y + sh.h / 2, sh.w / 2, sh.h / 2, 'url(#advb-kl-shim)', { opacity: open ? 0.9 : 0.55 }),
      open
        ? ellipse(sh.x + sh.w / 2, sh.y + sh.h / 2, sh.w / 3, sh.h / 3, 'url(#advb-kl-green)')
        : line(range(4).map((i) => `M${sh.x + 40} ${sh.y + 80 + i * 60}q${sh.w / 4} -22 ${sh.w / 2} 0t${sh.w / 2 - 80} 0`).join(''), '#cfeef8', 3, { opacity: 0.5 }),
      open ? path(range(5).map((i) => ell(sh.x + 80 + i * 36, sh.y + 120 + (i % 2) * 70, 22, 12)).join(''), LEAF, { opacity: 0.8 }) : g({})
    ),
    // The hatch to the cargo spur (open), the hydroponics door (frosted until the spur is done) and the relay bay's door.
    rect(hs.x, hs.y, hs.w, hs.h, SEAM, { rx: 6 }),
    rect(hs.x + 24, hs.y + 24, hs.w - 48, hs.h - 24, '#3d5068'),
    rect(hd.x, hd.y, hd.w, hd.h, SEAM, { rx: 6 }),
    rect(hd.x + 14, hd.y + 14, hd.w - 28, hd.h - 14, STEEL_L),
    g(
      { class: 'advb-keel-hydro', 'data-thawed': thawed ? 1 : 0 },
      rect(hd.x + 50, hd.y + 50, hd.w - 100, 90, thawed ? '#9fd2a0' : ICE, { rx: 8, stroke: SEAM, 'stroke-width': 3 }),
      thawed ? g({}) : line(range(4).map((i) => seg(hd.x + 56 + i * 18, hd.y + 56, hd.x + 70 + i * 18, hd.y + 132)).join(''), '#ffffff', 2, { opacity: 0.8 })
    ),
    rect(rd.x, rd.y, rd.w, rd.h, SEAM, { rx: 6 }),
    rect(rd.x + 16, rd.y + 16, rd.w - 32, rd.h - 16, STEEL_L),
    line(seg(rd.x + rd.w / 2, rd.y + 16, rd.x + rd.w / 2, rd.y + rd.h), SEAM, 4),
    g({ class: 'advb-keel-relay', 'data-lit': lit ? 1 : 0 }, ellipse(rd.x + rd.w / 2, rd.y + 60, 18, 18, lit ? '#9fe3f2' : '#3a4352', { stroke: SEAM, 'stroke-width': 4 })),
    line(`M${hs.x} ${hs.y}H${hs.x + hs.w}M${hd.x} ${hd.y}H${hd.x + hd.w}M${rd.x} ${rd.y}H${rd.x + rd.w}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Cargo spur (hold + rewind)

const ECHO_LEVEL: Readonly<Record<string, number>> = { two: 2, one: 1, faded: 0 };
/** The hatch leaf's lower edge: up in the frame, halfway, down on the sill. */
const HATCH_DROP: Readonly<Record<string, number>> = { open: 0, closing: 190, shut: 400 };
/** Your place: outside on the spur's floor, in the doorway, deep in the alcove (smaller), and back. */
const FETCH_AT: Readonly<Record<string, readonly [number, number, number]>> = {
  outside: [520, 830, 1],
  'in-door': [930, 812, 0.94],
  inside: [1230, 800, 0.9],
  laden: [1230, 800, 0.9],
  'out-door': [930, 812, 0.94],
  out: [520, 830, 1]
};

function spur(state: St): SVGGElement {
  const echo = objectState(state, SPUR, 'echo-hatch');
  const hatch = objectState(state, SPUR, 'hatch');
  const fetcher = objectState(state, SPUR, 'fetcher');
  const held = effectOf(state, SPUR, 'hatch') === 'hold';
  const ht = S.spur.hatch;
  const al = S.spur.alcove;
  const cr = S.spur.cradle;
  const gl = S.spur.glint;
  const drop = pick(HATCH_DROP, hatch, 0);
  const [fx, fy, fk] = pick(FETCH_AT, fetcher, [520, 830, 1] as const);
  const carrying = fetcher === 'laden' || fetcher === 'out-door' || fetcher === 'out';
  const cradle = (x: number, y: number, k: number): string => box(x - 60 * k, y - 30 * k, 120 * k, 44 * k) + ell(x + 30 * k, y - 34 * k, 16 * k, 10 * k);
  return g(
    { class: 'advb-spur' },
    defs(
      linear('advb-su-wall', [[0, '#18202b'], [1, '#262f3e']]),
      radial('advb-su-glow', [[0, LAMP, 0.35], [1, LAMP, 0]]),
      radial('advb-su-worn', [[0, WORN, 0.8], [1, WORN, 0]]),
      linear('advb-su-floor', [[0, '#1d2531'], [1, '#0c1017']])
    ),
    rect(0, 0, 1600, 900, 'url(#advb-su-wall)'),
    stripLight(160, 30, 360, true, 'advb-su-glow'),
    panels(0, 50, 1600, 620, 200, 95, '#2a3443'),
    grating(680, 800, 380, 97, 'url(#advb-su-floor)'),
    // Cargo racks of strapped crates.
    path(range(8).map((i) => box(60 + (i % 3) * 130, 120 + Math.floor(i / 3) * 160, 110, 120)).join(''), '#3b4a5e', { stroke: SEAM, 'stroke-width': 3 }),
    line(seg(40, 250, 460, 250) + seg(40, 410, 460, 410) + seg(40, 570, 460, 570), STEEL_D, 10),
    // The alcove behind the hatch: its shelf, and the cradle on it until you lift it off.
    rect(ht.x, ht.y, ht.w, al.y + al.h - ht.y, SEAM),
    rect(ht.x + 30, ht.y + 30, ht.w - 60, al.y + al.h - ht.y - 30, '#141b25'),
    // The alcove beyond it, seen through its thick port: the shelf is out of reach from the spur.
    rect(1140, cr.y - 50, 360, al.y + al.h - cr.y + 50, '#1e2734', { stroke: SEAM, 'stroke-width': 14 }),
    line(seg(1140, al.y + al.h - 6, 1500, al.y + al.h - 6), STEEL_D, 12),
    rect(cr.x + 70, cr.y + 120, cr.w - 20, 16, STEEL_L),
    g({ class: 'advb-spur-cradle', 'data-taken': carrying ? 1 : 0 }, carrying ? g({}) : path(cradle(cr.x + cr.w / 2 + 60, cr.y + 112, 1), '#7a5a3a', { stroke: SEAM, 'stroke-width': 3 })),
    // The hatch leaf, coming down over the doorway.
    g(
      { class: 'advb-hatch', 'data-state': hatch },
      rect(ht.x + 30, ht.y + 30 - 360 + drop, ht.w - 60, 360 + 30, STEEL_L, { stroke: SEAM, 'stroke-width': 5 }),
      line(seg(ht.x + 30, ht.y + 40 + drop, ht.x + ht.w - 30, ht.y + 40 + drop), AMBER, 8, { 'stroke-dasharray': '30 20' }),
      held ? brace(ht.x + ht.w / 2, ht.y + 40 + drop, ht.w / 2 + 20, 70) : g({})
    ),
    rect(ht.x, ht.y, ht.w, 30, SEAM),
    // Her hold: the worn diamond on the frame.
    wornDiamond('advb-echo-hatch', echo, gl.x + gl.w / 2, gl.y + gl.h / 2 - 10, pick(ECHO_LEVEL, echo, 0), 'advb-su-worn'),
    // You (with the cradle in your arms once taken).
    g(
      { class: 'advb-fetcher', 'data-state': fetcher },
      ellipse(fx, fy, 50 * fk, 12 * fk, SHADOW, { opacity: 0.5 }),
      path(standingYou(fx, fy, fk), '#cfd8e2', { stroke: SEAM, 'stroke-width': 3 }),
      carrying ? path(cradle(fx - 10 * fk, fy - 80 * fk, 0.6 * fk), '#7a5a3a', { stroke: SEAM, 'stroke-width': 2 }) : g({})
    ),
    // The port's glass, over whoever stands behind it.
    line(`M1170 ${cr.y + 60}L1250 ${cr.y - 30}M1180 ${cr.y + 130}L1330 ${cr.y - 30}`, '#a9c4d6', 5, { opacity: 0.28 }),
    line(`M${al.x} ${al.y + al.h}H${al.x + al.w}`, RIM, 2.5),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Hydroponics (hold + hasten)

/** The drain's flap angle: open (up), tilting down, shut (flat), tilting up. */
const FLAP: Readonly<Record<string, number>> = { open: -70, closing: -35, shut: 0, opening: -20 };

function hydro(state: St): SVGGElement {
  const ice = objectState(state, HYDRO, 'ice');
  const drain = objectState(state, HYDRO, 'drain');
  const echo = objectState(state, HYDRO, 'echo-drain');
  const held = effectOf(state, HYDRO, 'drain') === 'hold';
  const ic = S.hydro.ice;
  const dr = S.hydro.drain;
  const gl = S.hydro.glint;
  const icx = ic.x + ic.w / 2;
  const trayY = 640;
  // The ice block's size by stage; slush is a low heap; then nothing.
  const block: Readonly<Record<string, readonly [number, number]>> = { frozen: [300, 300], thawing: [230, 220], slush: [260, 90], free: [0, 0], soaked: [0, 0] };
  const [bw, bh] = pick(block, ice, [300, 300] as const);
  const flap = pick(FLAP, drain, 0);
  const node = box(icx - 40, trayY - 70, 80, 50) + ell(icx, trayY - 70, 20, 8);
  return g(
    { class: 'advb-hydro' },
    defs(
      linear('advb-hy-wall', [[0, '#1a2330'], [1, '#273244']]),
      radial('advb-hy-lamp', [[0, '#ffffff', 0.45], [1, '#ffffff', 0]]),
      radial('advb-hy-worn', [[0, WORN, 0.8], [1, WORN, 0]]),
      linear('advb-hy-floor', [[0, '#1d2531'], [1, '#0c1017']])
    ),
    rect(0, 0, 1600, 900, 'url(#advb-hy-wall)'),
    stripLight(100, 30, 380, true, 'advb-hy-lamp'),
    stripLight(700, 30, 300, true, 'advb-hy-lamp'),
    panels(0, 50, 1600, 620, 200, 99, '#2a3443'),
    grating(700, 800, 380, 101, 'url(#advb-hy-floor)'),
    // Grow racks: shelves with pale leaves.
    line(range(4).map((i) => seg(60, 160 + i * 130, 500, 160 + i * 130)).join(''), STEEL_L, 10),
    path(range(48).map((i) => ell(80 + (i % 12) * 38, 146 - ((i * 7) % 5) * 9 + Math.floor(i / 12) * 130, 11 + ((i * 5) % 3) * 4, 17 - ((i * 3) % 4) * 2)).join(''), '#8fae7a', { opacity: 0.85 }),
    // The frost trap's tray, and the water in it (high when flooded).
    rect(ic.x - 40, trayY - 10, ic.w + 600, 40, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    g(
      { class: 'advb-ice', 'data-state': ice },
      ice === 'soaked' ? rect(ic.x - 30, trayY - 70, ic.w + 580, 70, WATER, { opacity: 0.8 }) : g({}),
      bw > 0 ? rect(icx - bw / 2, trayY - 10 - bh, bw, bh, ICE, { rx: ice === 'slush' ? 40 : 14, stroke: ICE_D, 'stroke-width': 4, opacity: 0.92 }) : g({}),
      path(node, '#6b7684', { stroke: SEAM, 'stroke-width': 3 }),
      ice === 'thawing' || ice === 'slush' ? line(range(5).map((i) => seg(icx - 80 + i * 40, trayY - 4, icx - 80 + i * 40 + 6, trayY + 20)).join(''), ICE_D, 4) : g({}),
      ice === 'thawing' || ice === 'slush' ? line(`M${icx + 160} ${trayY + 10}H${dr.x + 40}`, WATER, 10, { opacity: 0.8 }) : g({})
    ),
    // The drain in the tray: its flap up (open), tilting, flat (shut).
    rect(dr.x + 20, dr.y + 40, dr.w - 40, 80, SEAM, { rx: 10 }),
    g(
      { class: 'advb-drain', 'data-state': drain, transform: `rotate(${flap} ${dr.x + 60} ${dr.y + 70})` },
      rect(dr.x + 60, dr.y + 56, dr.w - 120, 28, STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
      line(range(6).map((i) => seg(dr.x + 80 + i * 38, dr.y + 58, dr.x + 80 + i * 38, dr.y + 82)).join(''), SEAM, 3)
    ),
    held ? brace(dr.x + dr.w / 2, dr.y + 70, dr.w / 2 + 10, 70) : g({}),
    // Her hold on the drain.
    wornDiamond('advb-echo-drain', echo, gl.x + gl.w / 2, gl.y + gl.h / 2 - 10, echo === 'one' ? 1 : 0, 'advb-hy-worn'),
    line(`M${dr.x} ${dr.y + 140}H${dr.x + dr.w}`, RIM, 2.5, { opacity: 0.8 }),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Relay bay (hold + slow + hasten at once)

/** The fold's half-height (an eye): a slit, half open, wide open, half shut (narrower). */
const FOLD_OPEN: Readonly<Record<string, number>> = { closed: 6, opening: 110, open: 220, closing: 70 };
/** The relay's needle angle by its hum. */
const NEEDLE: Readonly<Record<string, number>> = { quiet: -50, whine: 30, burst: 70 };
/** Her echo: far (dim), coming (brighter), gripping (bright). */
const GRIP_LEVEL: Readonly<Record<string, number>> = { far: 0, near: 1, grips: 2 };
/** The reel's spoke angle and the sound arcs it gives. */
const REEL: Readonly<Record<string, readonly [number, number]>> = { still: [0, 0], first: [40, 1], second: [80, 2], played: [120, 3] };

function relay(state: St): SVGGElement {
  const fold = objectState(state, RELAY, 'fold');
  const grip = objectState(state, RELAY, 'grip-fold');
  const hum = objectState(state, RELAY, 'hum');
  const reel = objectState(state, RELAY, 'reel');
  const held = effectOf(state, RELAY, 'fold') === 'hold';
  const rl = S.relay.relay;
  const fd = S.relay.fold;
  const gl = S.relay.glint;
  const re = S.relay.reel;
  const fcx = fd.x + fd.w / 2;
  const fcy = fd.y + fd.h / 2;
  const ry = pick(FOLD_OPEN, fold, 6);
  const [spin, arcs] = pick(REEL, reel, [0, 0] as const);
  const rcx = re.x + 90;
  const rcy = re.y + 110;
  const level = pick(GRIP_LEVEL, grip, 0);
  return g(
    { class: 'advb-relay' },
    defs(
      linear('advb-rl-wall', [[0, '#141b26'], [1, '#232c3b']]),
      radial('advb-rl-glow', [[0, LAMP, 0.3], [1, LAMP, 0]]),
      radial('advb-rl-fold', [[0, '#f2fbff', 0.9], [0.55, '#a9e6f5', 0.5], [1, '#a9e6f5', 0]]),
      radial('advb-rl-worn', [[0, WORN, 0.85], [1, WORN, 0]])
    ),
    rect(0, 0, 1600, 900, 'url(#advb-rl-wall)'),
    stripLight(600, 30, 400, true, 'advb-rl-glow'),
    panels(0, 50, 1600, 650, 200, 103, '#283243'),
    grating(700, 800, 380, 105, '#121821'),
    // Relays hanging in the shaft.
    line(range(6).map((i) => seg(480 + i * 110, 50, 480 + i * 110, 90)).join(''), '#5b6b80', 4),
    path(range(6).map((i) => box(455 + i * 110, 90, 50, 36)).join(''), STEEL_D, { stroke: SEAM, 'stroke-width': 3 }),
    // The relay cabinet: its needle, and the breaker (down once tripped).
    rect(rl.x, rl.y, rl.w, rl.h, STEEL_D, { rx: 10, stroke: SEAM, 'stroke-width': 5 }),
    path(`M${rl.x + 50} ${rl.y + 200}A115 115 0 0 1 ${rl.x + rl.w - 50} ${rl.y + 200}Z`, '#dfe6ee', { stroke: SEAM, 'stroke-width': 3 }),
    g(
      { class: 'advb-hum', 'data-state': hum },
      line(`M${rl.x + rl.w / 2} ${rl.y + 200}l${Math.sin((pick(NEEDLE, hum, -50) * Math.PI) / 180) * 100} ${-Math.cos((pick(NEEDLE, hum, -50) * Math.PI) / 180) * 100}`, AMBER, 6),
      rect(rl.x + rl.w / 2 - 30, rl.y + (hum === 'burst' ? 380 : 300), 60, 80, hum === 'burst' ? '#c9d2dc' : STEEL_L, { rx: 8, stroke: SEAM, 'stroke-width': 4 }),
      hum === 'whine' ? line(range(3).map((i) => `M${rl.x + rl.w + 10 + i * 22} ${rl.y + 160}q14 40 0 80`).join(''), RIM, 3, { opacity: 0.7 }) : g({})
    ),
    // The fold: an eye in the air; open, the other layer's bay shows through it.
    g(
      { class: 'advb-fold', 'data-state': fold },
      ellipse(fcx, fcy, fd.w / 2, ry, 'url(#advb-rl-fold)'),
      ellipse(fcx, fcy, fd.w / 2 - 30, Math.max(ry - 30, 2), '#2b3a4e', { opacity: ry > 60 ? 0.9 : 0 }),
      ry > 60 ? rect(fcx - 120, fcy + Math.min(ry - 80, 60), 240, 20, '#5a4632', { opacity: 0.9 }) : g({}),
      held ? brace(fcx, fcy, fd.w / 2 + 16, ry + 26) : g({})
    ),
    // Her echo at the fold's rim.
    wornDiamond('advb-grip-fold', grip, gl.x + gl.w / 2, gl.y + gl.h / 2 - 10, level, 'advb-rl-worn'),
    level === 2 ? line(`M${gl.x + 20} ${gl.y + 80}L${fcx + fd.w / 4} ${fcy - 40}`, WORN, 3, { 'stroke-dasharray': '10 8' }) : g({}),
    // Her recorder, half through the fold: the reel's spokes and its sound arcs.
    rect(re.x, re.y + 40, re.w, re.h - 60, '#3a3027', { rx: 12, stroke: SEAM, 'stroke-width': 4 }),
    g(
      { class: 'advb-reel', 'data-state': reel },
      ellipse(rcx, rcy, 56, 56, '#1b222c', { stroke: EDGE, 'stroke-width': 4 }),
      line(range(3).map((i) => `M${rcx} ${rcy}l${Math.sin(((spin + i * 120) * Math.PI) / 180) * 50} ${-Math.cos(((spin + i * 120) * Math.PI) / 180) * 50}`).join(''), '#c9d2dc', 6),
      arcs > 0 ? line(range(arcs).map((i) => `M${re.x + 170 + i * 22} ${rcy - 40}q18 40 0 80`).join(''), RIM, 4) : g({})
    ),
    line('M40 860L150 720', RIM, 2.5, { opacity: 0.85, 'stroke-dasharray': '18 12' }),
    ellipse(800, 880, 600, 20, SHADOW, { opacity: 0.4 })
  );
}

export const TRAIL_ART: Readonly<Record<string, (state: St) => SVGGElement>> = { keel, spur, hydro, relay };
