import { NIGHT_DUCT, NIGHT_LAB, NIGHT_RIG, NIGHT_SHAPES } from './night';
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
  crawlingYou,
  effectOf,
  ell,
  ellipse,
  g,
  grating,
  hash,
  line,
  linear,
  objectState,
  panels,
  path,
  polar,
  poly,
  radial,
  range,
  rect,
  sector,
  seg,
  turned,
  type St
} from './art';

/**
 * Code-drawn scenes of chapter 5, the calibration night — the chapter-1 places (bay, duct, outer ring, shear lab) hours
 * before the accident, in the same station style (steel panels, seams, strip lights, a pale cyan rim on the things you
 * can use), but whole and bright: no scorch on the rig, no loose panels, no folded ghost. Each scene stays within 70
 * elements. Time objects show their state by shape and position — the fan's gap, the brass cap's place on the duct
 * floor (gone through the grate), you, crawling along the duct; the frost on the cover by its crystals, the key under the
 * cover, on the bench or gone, the shutter's height; the sight glass by how much of it is still frosted, the inner
 * ring's gap at the glass or turned away, the vent's puff by its size — never by colour alone; a held thing gets a
 * dashed brace ring. Marks and effect glyphs are left to the engine view. No `<text>` and no randomness.
 */

const S = NIGHT_SHAPES;
const pick = <T>(table: Readonly<Record<string, T>>, key: string, fallback: T): T => table[key] ?? fallback;
const WARM = '#fff3d8';
const FROST = '#eef8fc';

/** A dashed brace ring: the art's sign of a held thing (the view draws the effect glyph). */
const brace = (cx: number, cy: number, rx: number, ry: number): SVGElement =>
  ellipse(cx, cy, rx, ry, 'none', { stroke: RIM, 'stroke-width': 4, 'stroke-dasharray': '30 16', class: 'advb-brace' });

/** A person seen from the front, standing (`s` scales). */
const person = (x: number, base: number, s = 1): string =>
  ell(x, base - 150 * s, 22 * s, 25 * s) + poly([[x - 34 * s, base], [x - 28 * s, base - 120 * s], [x + 28 * s, base - 120 * s], [x + 34 * s, base]]);

/** Ceiling strip lights, all lit, as one path with one glow band (the night is whole). */
const lights = (xs: readonly number[], y: number, w: number, glowId: string): SVGGElement =>
  g({}, rect(0, y - 10, 1600, 90, `url(#${glowId})`), path(xs.map((x) => box(x, y, w, 9)).join(''), LAMP));

// ---------------------------------------------------------------------------------------------------------
// The calibration bay, that night (hub)

function nightBay(state: St): SVGGElement {
  const s = S['night-bay'];
  const open = (state.flags['rig-open'] ?? 0) > 0;
  const cx = s.rig.x + s.rig.w / 2;
  const cy = 360;
  const lg = s.log;
  const lk = s.locker;
  const c = s.console;
  const dr = s.door;
  const gr = s.grille;
  const il = s.interlock;
  const ch = s.chief;
  const hcx = ch.x + ch.w / 2;
  return g(
    { class: 'advb-night-bay' },
    defs(linear('advb-nb-wall', [[0, '#1a2230'], [0.6, '#2a3547'], [1, '#1a2230']]), linear('advb-nb-glow', [[0, LAMP, 0.25], [1, LAMP, 0]]), linear('advb-nb-floor', [[0, '#222b38'], [1, '#0e1219']])),
    rect(0, 0, 1600, 900, 'url(#advb-nb-wall)'),
    rect(0, 0, 1600, 100, '#121821'),
    lights([120, 430, 760, 1090, 1400], 86, 150, 'advb-nb-glow'),
    panels(0, 100, 1600, 560, 160, 13, '#303c4e'),
    grating(660, 800, 380, 23, 'url(#advb-nb-floor)'),
    // The rig, whole: no scorch; nine small grey stones in its base; its service hatch, shut or open.
    ellipse(cx, cy, 200, 240, 'none', { stroke: '#4a5a70', 'stroke-width': 46 }),
    ellipse(cx, cy, 200, 240, 'none', { stroke: '#232c39', 'stroke-width': 10, 'stroke-dasharray': '22 30' }),
    line(`M${cx - 210} ${cy - 40}A200 240 0 0 1 ${cx + 30} ${cy - 240}`, RIM, 3, { opacity: 0.7 }),
    path(`M${cx - 170} 690L${cx - 120} 590H${cx + 120}L${cx + 170} 690Z`, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    path(range(9).map((i) => ell(cx - 96 + i * 24, 606, 8, 6)).join(''), '#9a958a'),
    g(
      { class: 'advb-rig-hatch', 'data-open': open ? 1 : 0 },
      rect(cx - 44, 624, 88, 58, open ? '#05080c' : STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
      open ? path(poly([[cx + 44, 624], [cx + 96, 600], [cx + 96, 660], [cx + 44, 682]]), STEEL_L, { stroke: SEAM, 'stroke-width': 3 }) : line(seg(cx - 30, 653, cx + 30, 653), SEAM, 4)
    ),
    // The interlock: a key switch under its lamp, lit (the interlock is on).
    rect(il.x + 18, il.y + 30, il.w - 36, il.h - 40, STEEL_D, { rx: 8, stroke: SEAM, 'stroke-width': 4 }),
    ellipse(il.x + il.w / 2, il.y + 70, 22, 22, AMBER, { class: 'advb-interlock-lamp', 'data-lit': 1, stroke: SEAM, 'stroke-width': 3 }),
    path(box(il.x + il.w / 2 - 10, il.y + 120, 20, 50) + ell(il.x + il.w / 2, il.y + 118, 16, 10), '#c9d2dc', { stroke: SEAM, 'stroke-width': 2 }),
    // The live log: one bar (setting 2) and the bay's clock, a beat ahead of the recording's stamp.
    rect(lg.x - 8, lg.y - 8, lg.w + 16, lg.h + 16, SEAM, { rx: 8 }),
    rect(lg.x, lg.y, lg.w, lg.h, '#0c2630', { rx: 4 }),
    path(box(lg.x + 40, lg.y + 136, 30, 24), '#7fd4ea'),
    path(range(5).map((i) => box(lg.x + 110 + i * 24, lg.y + 30, 16, 30)).join('') + box(lg.x + 110, lg.y + 80, 120, 6), '#a9e6f5', { class: 'advb-night-clock' }),
    // The tool locker, every clip full (the driver among them).
    rect(lk.x + 10, lk.y, lk.w - 30, lk.h - 10, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    path(range(4).map((i) => box(lk.x + 30, lk.y + 60 + i * 64, lk.w - 70, 14)).join(''), '#5b6b80'),
    line(seg(lk.x + 50, lk.y + 150, lk.x + 130, lk.y + 136) + seg(lk.x + 44, lk.y + 214, lk.x + 140, lk.y + 206), AMBER, 10),
    // Ilo's console, new and bright.
    path(`M${c.x} ${c.y + 120}L${c.x + 40} ${c.y + 30}L${c.x + c.w - 40} ${c.y + 30}L${c.x + c.w} ${c.y + 120}V${c.y + c.h}H${c.x}Z`, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    rect(c.x + 70, c.y + 210, c.w - 140, 80, '#0c2630', { rx: 6 }),
    ellipse(c.x + c.w / 2, c.y + 68, 30, 20, '#7fd4ea', { stroke: '#e8fbff', 'stroke-width': 3 }),
    // The chief, the station's tuner in her hand.
    path(person(hcx, ch.y + ch.h, 1.9), '#3d5368', { stroke: SEAM, 'stroke-width': 3 }),
    rect(hcx + 30, ch.y + ch.h - 210, 34, 22, '#c9d2dc', { rx: 6, stroke: SEAM, 'stroke-width': 2 }),
    // The bulkhead, straight and sealed for the run.
    rect(dr.x, dr.y, dr.w, dr.h, SEAM),
    rect(dr.x + 22, dr.y + 24, dr.w - 44, dr.h - 24, STEEL_L),
    line(seg(dr.x + 22, dr.y + 200, dr.x + dr.w - 22, dr.y + 200), AMBER, 8),
    // The vent grille stands open; its four screws lie in a row on the floor.
    rect(gr.x + 14, gr.y + 14, gr.w - 28, gr.h - 28, '#05080c'),
    path(poly([[gr.x - 90, gr.y + gr.h], [gr.x - 60, gr.y + 30], [gr.x + 10, gr.y + 30], [gr.x - 10, gr.y + gr.h]]), STEEL_L, { stroke: SEAM, 'stroke-width': 3 }),
    path(range(4).map((i) => ell(gr.x - 260 + i * 30, 860, 7, 5)).join(''), '#c9d2dc', { class: 'advb-screws' }),
    line(`M${lg.x - 8} ${lg.y - 8}H${lg.x + lg.w + 8}M${lk.x + 10} ${lk.y}H${lk.x + lk.w - 20}M${dr.x} ${dr.y}H${dr.x + dr.w}M${gr.x} ${gr.y}H${gr.x + gr.w}M${il.x + 18} ${il.y + 30}H${il.x + il.w - 18}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// The vent duct, that night (hold + rewind)

const GAP: Readonly<Record<string, number>> = { top: 0, falling: 90, open: 180, rising: 270 };
/** The brass cap's place on the duct floor (it drops through the grate). */
const LENS_X: Readonly<Record<string, number>> = { floor: 860, rolling: 1040, grate: 1230 };
const CRAWL_X: Readonly<Record<string, number>> = { mouth: 250, pushed: 210, 'in-fan': 560, past: 800 };

function nightDuct(state: St): SVGGElement {
  // Once solved, the room stays in its finished state: you are past the fan, the cap in your hand.
  const done = (state.time?.stages['night-duct'] ?? 0) > 0;
  const fan = objectState(state, NIGHT_DUCT, 'night-fan');
  const lens = done ? 'taken' : objectState(state, NIGHT_DUCT, 'lens');
  const me = done ? 'past' : objectState(state, NIGHT_DUCT, 'night-crawler');
  const held = effectOf(state, NIGHT_DUCT, 'night-fan') === 'hold';
  const f = S['night-duct'].fan;
  const fx = f.x + f.w / 2;
  const fy = 420;
  const r = 250;
  const gap = pick(GAP, fan, 0);
  const px = pick(CRAWL_X, me, 250);
  const lx = pick(LENS_X, lens, 860);
  // Blades: three wide sectors around the gap.
  const blades = range(3).map((i) => sector(fx, fy, r * 0.2, r * 0.94, 90 * (i + 1) - 40, 90 * (i + 1) + 40)).join('');
  return g(
    { class: 'advb-night-duct' },
    defs(linear('advb-nd-back', [[0, '#202a38'], [1, '#141b25']]), radial('advb-nd-end', [[0, '#f4fbff'], [0.5, '#bfe7f3', 0.7], [1, '#9fd8ea', 0]]), radial('advb-nd-hand', [[0, '#e8fbff', 0.95], [1, '#7fd4ea', 0]])),
    rect(0, 0, 1600, 900, '#0b0f15'),
    rect(0, 150, 1600, 540, 'url(#advb-nd-back)'),
    path('M0 150H1600V200H0Z', '#10161e'),
    path('M0 620H1600V690H0Z', '#3e4c5f'),
    line(range(16).map((i) => seg(i * 100 + 40, 200, i * 100 + 40, 620)).join(''), '#0c1117', 4),
    ellipse(1460, 420, 260, 330, 'url(#advb-nd-end)'),
    rect(1330, 190, 230, 460, '#e2f4fa', { rx: 10, opacity: 0.9 }),
    // The open grille behind you, and the floor grate onto the cooling shaft.
    rect(50, 280, 130, 280, '#05070a', { rx: 6 }),
    rect(1180, 626, 120, 40, '#05070a'),
    line(range(5).map((i) => seg(1190 + i * 24, 628, 1190 + i * 24, 664)).join(''), STEEL_L, 4),
    // The fan in its frame; its gap shows the light beyond. A held fan gets a dashed brace.
    path(`M${fx - 40} 150V690H${fx + 40}V150Z` + ell(fx, fy, r * 0.5 + 10, r + 10), '#2c3646', { stroke: SEAM, 'stroke-width': 4, 'fill-rule': 'evenodd' }),
    g(
      { class: 'advb-night-fan', 'data-state': fan, 'data-gap': gap, transform: `translate(${fx} ${fy}) scale(0.5 1) translate(${-fx} ${-fy})` },
      ellipse(fx, fy, r, r, '#06090d'),
      turned(gap, fx, fy, path(sector(fx, fy, r * 0.2, r * 0.94, -40, 40), '#cfeaf3', { opacity: 0.75 }), path(blades, '#4d5d72', { stroke: SEAM, 'stroke-width': 4 })),
      ellipse(fx, fy, r * 0.22, r * 0.22, STEEL_D, { stroke: SEAM, 'stroke-width': 5 })
    ),
    held ? brace(fx, fy, 150, 270) : g({}),
    // The brass cap on the floor, rolling, or gone through the grate (only a glint below it); or in your hand.
    lens === 'taken'
      ? g({ class: 'advb-lens', 'data-state': lens })
      : g({ class: 'advb-lens', 'data-state': lens }, ellipse(lx, lens === 'grate' ? 700 : 640, 22, lens === 'rolling' ? 10 : 14, '#d6a64a', { stroke: '#6b5232', 'stroke-width': 3, opacity: lens === 'grate' ? 0.4 : 1 })),
    // You, crawling, the tuner's light in your front hand (the cap beside it once taken); a push back shows the draught.
    ellipse(px + 70, 606, 80, 60, 'url(#advb-nd-hand)', { class: 'advb-you', 'data-at': me }),
    path(crawlingYou(px, 620, 1.25), '#3a4a5e', { stroke: '#9fe3f3', 'stroke-width': 3, 'stroke-linejoin': 'round' }),
    lens === 'taken' ? ellipse(px + 118, 604, 12, 8, '#d6a64a') : g({}),
    me === 'pushed' ? line(range(4).map((i) => seg(px + 50 + i * 10, 540 + i * 26, px + 150 + i * 12, 520 + i * 24)).join(''), '#c8e4ee', 4, { opacity: 0.7 }) : g({}),
    line('M0 620H1600', '#56677d', 2)
  );
}

// ---------------------------------------------------------------------------------------------------------
// The outer ring, that night

function nightRing(state: St): SVGGElement {
  const s = S['night-ring'];
  const w = s.window;
  const j = s.jacket;
  const ld = s['lab-door'];
  const labDone = (state.time?.stages['night-lab'] ?? 0) > 0;
  return g(
    { class: 'advb-night-ring' },
    defs(linear('advb-nr-wall', [[0, '#1a2230'], [1, '#283244']]), linear('advb-nr-glow', [[0, LAMP, 0.25], [1, LAMP, 0]]), linear('advb-nr-floor', [[0, '#1e2632'], [1, '#0b0e14']])),
    rect(0, 0, 1600, 900, 'url(#advb-nr-wall)'),
    path('M0 60Q900 150 1600 40V0H0Z', '#0d1118'),
    lights([260, 1000], 70, 120, 'advb-nr-glow'),
    panels(0, 90, 1600, 540, 140, 33, '#2e394a'),
    grating(630, 800, 330, 63, 'url(#advb-nr-floor)'),
    // The long window: the hull and the stars, nothing folded — and your reflection, a beat late.
    rect(w.x - 14, w.y - 14, w.w + 28, w.h + 28, SEAM, { rx: 22 }),
    rect(w.x, w.y, w.w, w.h, '#060a12', { rx: 14 }),
    path(range(28).map((i) => box(w.x + 20 + hash(i, 5) * (w.w - 40), w.y + 14 + hash(i, 6) * (w.h - 110), 2 + (i % 3), 2 + (i % 3))).join(''), '#e8eef4'),
    path(`M${w.x} ${w.y + w.h - 60}Q${w.x + w.w / 2} ${w.y + w.h - 110} ${w.x + w.w} ${w.y + w.h - 50}V${w.y + w.h}H${w.x}Z`, '#3a4658'),
    path(person(w.x + 640, w.y + w.h - 6, 0.9), '#a9e6f5', { opacity: 0.18, class: 'advb-reflection' }),
    line(`M${w.x - 14} ${w.y - 14}H${w.x + w.w + 14}`, RIM, 2.5),
    // The chief's jacket on its hook (tomorrow it will hang from a loose panel), her card at the pocket.
    path(ell(j.x + 100, j.y + 10, 12, 12) + box(j.x + 96, j.y + 10, 8, 30), STEEL_L),
    path(`M${j.x + 34} ${j.y + 40}L${j.x + 78} ${j.y + 24}L${j.x + 100} ${j.y + 70}L${j.x + 122} ${j.y + 24}L${j.x + 166} ${j.y + 40}L${j.x + 172} ${j.y + 300}L${j.x + 28} ${j.y + 300}Z`, '#3d5368', { stroke: SEAM, 'stroke-width': 4 }),
    rect(j.x + 112, j.y + 170, 34, 46, '#e8eef4', { rx: 3 }),
    line(`M${j.x + 34} ${j.y + 40}L${j.x + 78} ${j.y + 24}M${j.x + 122} ${j.y + 24}L${j.x + 166} ${j.y + 40}`, RIM, 2.5),
    // The shear lab's door; its port shows the shutter down once you are back out.
    rect(ld.x, ld.y, ld.w, ld.h, SEAM),
    rect(ld.x + 16, ld.y + 16, ld.w - 32, ld.h - 16, STEEL_L),
    rect(ld.x + 50, ld.y + 90, ld.w - 100, 120, '#0c141c', { rx: 10 }),
    labDone ? line(range(6).map((i) => seg(ld.x + 56, ld.y + 100 + i * 18, ld.x + ld.w - 56, ld.y + 100 + i * 18)).join(''), '#7c8ea4', 6, { class: 'advb-lab-shut' }) : path(box(ld.x + 56, ld.y + 96, ld.w - 112, 24), '#7c8ea4'),
    line(`M${ld.x} ${ld.y}H${ld.x + ld.w}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// The shear lab, that night (slow + hasten)

const SHUTTER_BOTTOM: Readonly<Record<string, number>> = { open: 440, lowering: 560, low: 700, shut: 846 };
/** Frost crystals on the cover: many, few, none. */
const CRYSTALS: Readonly<Record<string, number>> = { iced: 9, thawing: 4, clear: 0 };

function nightLab(state: St): SVGGElement {
  const s = S['night-lab'];
  const done = (state.time?.stages['night-lab'] ?? 0) > 0;
  const frost = done ? 'clear' : objectState(state, NIGHT_LAB, 'frost');
  const shutter = done ? 'shut' : objectState(state, NIGHT_LAB, 'night-shutter');
  const key = done ? 'carried' : objectState(state, NIGHT_LAB, 'spare-key');
  const you = done ? 'out' : objectState(state, NIGHT_LAB, 'lab-you');
  const cv = s.cover;
  const c = s.core;
  const sh = s.shutter;
  const dw = s.doorway;
  const ccx = c.x + c.w / 2;
  const bottom = pick(SHUTTER_BOTTOM, shutter, 440);
  const n = pick(CRYSTALS, frost, 0);
  const lifted = key !== 'covered';
  const benchY = cv.y + 160;
  // The cover sits over the key, or stands lifted off at the far end of the bench.
  const dx = lifted ? 220 : 0;
  const dome = `M${cv.x + 60 + dx} ${benchY}Q${cv.x + 150 + dx} ${cv.y + 10} ${cv.x + 240 + dx} ${benchY}Z`;
  return g(
    { class: 'advb-night-lab' },
    defs(linear('advb-nl-wall', [[0, '#151c27'], [1, '#232d3b']]), radial('advb-nl-core', [[0, '#bff0ff', 0.55], [1, '#bff0ff', 0]]), linear('advb-nl-floor', [[0, '#1b232e'], [1, '#0a0d13']])),
    rect(0, 0, 1600, 900, 'url(#advb-nl-wall)'),
    rect(0, 0, 1600, 70, '#0b0f15'),
    panels(0, 70, 1140, 560, 190, 43, '#2a3442'),
    grating(630, 700, 300, 53, 'url(#advb-nl-floor)'),
    // The core in its cradle, writing (its lamp a beat behind the bay's clock).
    ellipse(ccx, c.y + 40, 195, 195, 'none', { stroke: '#1a212c', 'stroke-width': 50 }),
    path(`M${ccx - 90} ${c.y + c.h}L${ccx - 60} ${c.y + 190}H${ccx + 60}L${ccx + 90} ${c.y + c.h}Z`, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    ellipse(ccx, c.y + 100, 130, 120, 'url(#advb-nl-core)'),
    rect(ccx - 48, c.y + 40, 96, 140, '#8fa3b9', { rx: 20, stroke: SEAM, 'stroke-width': 4 }),
    ellipse(ccx, c.y + 70, 10, 10, AMBER),
    // The bench with its glass cover, the frost on it as crystals, the spare key under it, beside it or gone.
    rect(cv.x, benchY, 460, 30, STEEL_L, { stroke: SEAM, 'stroke-width': 4 }),
    line(seg(cv.x + 30, benchY + 30, cv.x + 30, 680) + seg(cv.x + 430, benchY + 30, cv.x + 430, 680), STEEL_D, 14),
    g(
      { class: 'advb-spare-key', 'data-state': key },
      key === 'carried' ? g({}) : path(ell(cv.x + 130, benchY - 12, 14, 12) + box(cv.x + 142, benchY - 16, 56, 8), '#d6a64a', { stroke: '#6b5232', 'stroke-width': 2 })
    ),
    g(
      { class: 'advb-frost', 'data-state': frost },
      path(dome, FROST, { opacity: 0.35, stroke: EDGE, 'stroke-width': 3 }),
      n > 0 ? line(range(n).map((i) => { const x = cv.x + 90 + dx + i * 16; return seg(x, benchY - 10 - (i % 3) * 16, x + 10, benchY - 30 - (i % 3) * 16); }).join(''), FROST, 4) : g({})
    ),
    line(`M${cv.x} ${benchY}H${cv.x + 460}`, RIM, 2.5),
    // The doorway and the run's heat shutter coming down into it; you inside, or out beyond it.
    rect(sh.x, sh.y, sh.w, dw.y + dw.h - sh.y, SEAM),
    rect(sh.x + 20, dw.y - 20, sh.w - 40, dw.h + 14, '#2c384a'),
    rect(sh.x, sh.y, sh.w, 140, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    g({ class: 'advb-night-shutter', 'data-state': shutter }, rect(sh.x + 20, sh.y + 130, sh.w - 40, bottom - sh.y - 130, '#6e8199', { stroke: SEAM, 'stroke-width': 4 })),
    path(person(you === 'out' ? sh.x + 250 : 760, you === 'out' ? 840 : 860, you === 'out' ? 0.8 : 1.1), '#0b0f15', { class: 'advb-lab-you', 'data-state': you, opacity: you === 'out' ? 0.6 : 1 }),
    line(`M${sh.x} ${sh.y}H${sh.x + sh.w}`, RIM, 2.5)
  );
}

// ---------------------------------------------------------------------------------------------------------
// Inside the rig (hold + slow + hasten, capacity 3)

/** How far the frost still covers the sight glass (its height from the bottom, in scene units). */
const FROST_H: Readonly<Record<string, number>> = { frosted: 220, misted: 165, thin: 110, thinner: 55, clear: 0 };
const VENT_R: Readonly<Record<string, number>> = { still: 0, filling: 40, puff: 110 };

function nightRig(state: St): SVGGElement {
  const s = S['night-rig'];
  const done = (state.time?.stages['night-rig'] ?? 0) > 0;
  const glass = done ? 'clear' : objectState(state, NIGHT_RIG, 'glass');
  const inner = done ? 'aligned' : objectState(state, NIGHT_RIG, 'inner');
  const vent = done ? 'still' : objectState(state, NIGHT_RIG, 'vent');
  const held = effectOf(state, NIGHT_RIG, 'inner') === 'hold';
  const gl = s.glass;
  const vt = s.vent;
  const rcx = 760;
  const rcy = 400;
  // The gap in the inner ring points at the glass (east), or has turned away (west).
  const deg = inner === 'aligned' ? 90 : 270;
  const fh = pick(FROST_H, glass, 220);
  const vr = pick(VENT_R, vent, 0);
  const [gx, gy] = polar(rcx, rcy, 240, 0);
  const sx = gl.x + gl.w / 2;
  const sy = gl.y + gl.h / 2;
  return g(
    { class: 'advb-night-rig' },
    defs(linear('advb-nx-wall', [[0, '#121822'], [1, '#1e2735']]), radial('advb-nx-heart', [[0, '#e8fbff', 0.7], [0.5, '#7fd4ea', 0.25], [1, '#7fd4ea', 0]])),
    rect(0, 0, 1600, 900, 'url(#advb-nx-wall)'),
    // The rig's inside: its outer wall curving round, the gallery floor.
    ellipse(rcx, rcy, 420, 420, 'none', { stroke: '#2c3646', 'stroke-width': 60 }),
    ellipse(rcx, rcy, 300, 300, 'url(#advb-nx-heart)'),
    rect(0, 760, 1600, 140, '#1b222c'),
    line(range(16).map((i) => seg(i * 100, 760, i * 100 + 40, 900)).join(''), '#2c3746', 4),
    // The inner ring, its gap at the glass or turned away; a held ring gets a dashed brace.
    g(
      { class: 'advb-inner', 'data-state': inner },
      turned(deg, rcx, rcy, path(sector(rcx, rcy, 210, 270, 20, 340), '#4a5a70', { stroke: SEAM, 'stroke-width': 5 }), ellipse(gx, gy, 30, 30, 'none', { stroke: RIM, 'stroke-width': 3 })),
      held ? brace(rcx, rcy, 300, 300) : g({})
    ),
    // The coolant vent and its puff (a cloud by size).
    rect(vt.x + 60, vt.y + 20, 160, 90, STEEL_D, { rx: 12, stroke: SEAM, 'stroke-width': 4 }),
    line(range(4).map((i) => seg(vt.x + 80 + i * 36, vt.y + 110, vt.x + 80 + i * 36, vt.y + 130)).join(''), SEAM, 6),
    g({ class: 'advb-vent', 'data-state': vent }, vr > 0 ? ellipse(vt.x + 140, vt.y + 150 + vr / 2, vr * 1.2, vr * 0.7, FROST, { opacity: 0.5 }) : g({})),
    // The interlock's housing and its sight glass: the switch and its lamp behind, frost over the glass from below.
    rect(gl.x - 20, gl.y - 20, gl.w + 40, gl.h + 60, STEEL_D, { rx: 14, stroke: SEAM, 'stroke-width': 5 }),
    rect(gl.x, gl.y, gl.w, gl.h, '#0c1620', { rx: 10 }),
    ellipse(sx, gl.y + 70, 24, 24, done ? '#3a3020' : AMBER, { class: 'advb-rig-lamp', 'data-lit': done ? 0 : 1 }),
    g(
      { class: 'advb-switch', 'data-flipped': done ? 1 : 0, transform: `rotate(${done ? 40 : -40} ${sx} ${sy + 60})` },
      rect(sx - 10, sy - 10, 20, 70, '#c9d2dc', { stroke: SEAM, 'stroke-width': 2 }),
      done ? path(poly([[sx, sy - 34], [sx + 14, sy - 18], [sx, sy - 2], [sx - 14, sy - 18]]), WARM, { class: 'advb-switch-mark' }) : g({})
    ),
    g({ class: 'advb-glass', 'data-state': glass }, fh > 0 ? rect(gl.x, gl.y + gl.h - fh * (gl.h / 220), gl.w, fh * (gl.h / 220), FROST, { opacity: 0.85 }) : g({})),
    line(`M${gl.x} ${gl.y}H${gl.x + gl.w}`, RIM, 2.5),
    // The run's dial: its needle at 5, climbing (at 6 once watched).
    ellipse(s.dial.x + 160, s.dial.y + 120, 90, 60, STEEL_D, { stroke: SEAM, 'stroke-width': 4 }),
    line(seg(s.dial.x + 160, s.dial.y + 130, s.dial.x + (done ? 220 : 200), s.dial.y + (done ? 90 : 80)), AMBER, 6),
    // The service hatch back out to the bay; you on the gallery.
    rect(s.back.x + 20, s.back.y + 20, s.back.w - 40, s.back.h - 40, '#05080c', { rx: 8 }),
    path(person(980, 780, 0.9), '#0b0f15'),
    line(`M${s.back.x + 20} ${s.back.y + 20}H${s.back.x + s.back.w - 20}`, RIM, 2.5),
    ellipse(rcx, 790, 300, 16, SHADOW, { opacity: 0.4 })
  );
}

export const NIGHT_ART: Readonly<Record<string, (state: St) => SVGGElement>> = {
  'night-bay': nightBay,
  'night-duct': nightDuct,
  'night-ring': nightRing,
  'night-lab': nightLab,
  'night-rig': nightRig
};
