import type { AdventureState } from '@wp/adventure-engine';
import { BRASS, BRASS_DARK, BRASS_LIT, IRON, IRON_LIT, LAMP_GLOW, PAPER, RIM, SHADOW, VIGNETTE, boards, box, defs, ell, ellipse, g, has, hash, isSet, line, linear, masonry, path, r1, radial, range, rect, seg } from './art';
import {
  ASSESSOR, BELL_KEEPER, BLACK_LAKE, EMBER, ICE_DEEP, ICE_LIT, INNKEEPER, SMITH, SNOW, SNOW_BLUE, SNOW_LIT, STONE, STONE_D, STONE_L, WINDOW,
  apprentice, carvedRule, drift, folk, keepersSign, plankDoor, ridge, room, rose, snowHouse, vignette, windLines, type Folk
} from './art-north';
import { FINALE_SHAPES, POSTS, type HELPERS } from './finale';

/**
 * Chapters 22–26 of Adventure A: the older water, the yard and the moot, the night of the thaw, and spring, with the
 * figures and houses of `art-north.ts`. State shows by shape: the Singer's gesture (hands out, risen, drawn back; head up
 * or bent) and how far you have come; which proofs lie on the moot's table; the sign of the post each helper is sent to;
 * the dam or the open sky and the stream in spring; the line carved on the wall. Things you can use carry a warm rim. No
 * `<text>` and no randomness (scatter uses a hash). Ids start with `adva-n`.
 */

type S_ = Readonly<AdventureState>;
const S = FINALE_SHAPES;
const flag = (s: S_, f: string): number => s.flags[f] ?? 0;
const kept = (s: S_): boolean => flag(s, 'fate') === 1;
const GLOW = '#9fd6e6';
const GRASS = '#7f9a5a';
const GRASS_D = '#56703f';
const WOOD = '#6b4e36';
const WOOD_D = '#2a1d14';

/** Lines of light on black water. */
const glints = (x0: number, x1: number, y0: number, y1: number, n: number, seed: number): string =>
  range(n).map((i) => { const x = x0 + hash(i, seed) * (x1 - x0); const w = 30 + hash(i, seed + 2) * 90; return `M${r1(x)} ${r1(y0 + hash(i, seed + 1) * (y1 - y0))}q${r1(w / 4)} -7 ${r1(w / 2)} 0t${r1(w / 2)} 0`; }).join('');
/** The valley's flanks closing in on what stands (or stood) between x0 and x1 at height y. */
const flanks = (x0: number, x1: number, y: number, base: number, fill: string, lit: string): SVGElement[] => [
  path(`M${x0 - 330} ${base}L${x0 - 170} ${y + 40}L${x0 - 60} ${y - 70}L${x0 + 6} ${y + 10}L${x0 + 44} ${y + 96}H${x1 - 44}L${x1 - 6} ${y + 10}L${x1 + 60} ${y - 70}L${x1 + 170} ${y + 40}L${x1 + 330} ${base}Z`, fill),
  line(`M${x0 - 170} ${y + 40}L${x0 - 60} ${y - 70}L${x0 + 6} ${y + 10}M${x1 - 6} ${y + 10}L${x1 + 60} ${y - 70}L${x1 + 170} ${y + 40}`, lit, 6, { opacity: 0.8 })
];
/** The cave of the older water: rock vault, black lake to the far dark. */
const lakeCave = (id: string, seed: number, shore: number): SVGElement[] => [
  defs(linear(`${id}-rock`, [[0, '#141b22'], [1, '#34414c']]), linear(`${id}-lake`, [[0, '#0d1722'], [1, BLACK_LAKE]]), radial(`${id}-blue`, [[0, '#bdeeff', 0.42], [1, '#bdeeff', 0]]), radial(`${id}-lamp`, LAMP_GLOW), radial(`${id}-vig`, VIGNETTE)),
  rect(0, 0, 1600, 900, `url(#${id}-rock)`),
  path(`M0 0H1600V150Q1480 210 1370 150T1110 190T850 130T560 200T290 140T0 220Z`, '#0c1116'),
  path(range(18).map((i) => { const x = 30 + i * 90; const h = 40 + hash(i, seed) * 110; return `M${x} 130l${r1(12 + hash(i, seed + 1) * 10)} ${r1(h)}l14 ${r1(-h)}Z`; }).join(''), '#0c1116'),
  rect(0, 330, 1600, 570, `url(#${id}-lake)`),
  ellipse(860, 430, 620, 190, `url(#${id}-blue)`),
  line('M0 330H1600', '#2b4353', 3),
  line(glints(300, 1560, 350, shore, 26, seed + 3), GLOW, 3, { opacity: 0.45 })
];

// ---------------------------------------------------------------------------------------------------------
// Chapter 22

function lakeShore(state: S_): SVGGElement {
  const s = S['lake-shore'];
  const n = s.niche;
  const b = s.boots;
  const waxed = has(state, 'ear-wax');
  return g(
    { class: 'adva-lake-shore' },
    ...lakeCave('adva-nr', 9900, 620),
    // Voices: small lights under the water, one after the other like beads.
    path(range(22).map((i) => ell(600 + i * 27, 470 + Math.sin(i * 0.7) * 34, 5 + (i % 3) * 2, 3 + (i % 3))).join(''), '#e2f7ff', { opacity: 0.85 }),
    line('M600 470Q700 420 800 480T1000 460T1190 470', GLOW, 2, { opacity: 0.6 }),
    line('M560 420q70 -30 140 0t140 0t140 0t140 0', RIM, 2.5, { opacity: 0.75 }),
    // The near shore, and the wall the ledge follows.
    path('M0 220Q180 260 260 420T380 620Q520 660 640 700T980 760Q1160 780 1240 740V900H0Z', '#2b353e', { stroke: '#10161b', 'stroke-width': 5 }),
    path('M1600 60Q1440 200 1420 380T1300 640L1230 720V900H1600Z', '#2f3a44', { stroke: '#10161b', 'stroke-width': 5 }),
    line(masonry(1440, 180, 160, 420, 90, 90, 9907), '#1a2229', 3, { opacity: 0.7 }),
    // The ledge, out along the wall and round the rock.
    path('M1240 720Q1330 640 1400 560T1560 420L1600 430V470Q1490 540 1430 610T1290 760Z', STONE_L, { stroke: '#171d23', 'stroke-width': 5 }),
    line('M1240 720Q1330 640 1400 560T1560 420', RIM, 3.5),
    path('M1480 330Q1540 280 1600 300V430H1470Z', '#232d36'),
    // The niche with the little lumps of wax, two and two.
    path(`M${n.x} ${n.y + n.h}V${n.y + 90}Q${n.x + n.w / 2} ${n.y - 50} ${n.x + n.w} ${n.y + 90}V${n.y + n.h}Z`, '#0e1418', { stroke: STONE_L, 'stroke-width': 10 }),
    path(range(7).map((i) => ell(n.x + 36 + i * 32, n.y + 196 - (i % 2) * 5, 12, 9) + ell(n.x + 50 + i * 32, n.y + 212, 12, 9)).join(''), '#d9b65c', { stroke: '#7a6126', 'stroke-width': 2.5 }),
    path(range(5).map((i) => ell(n.x + 52 + i * 36, n.y + 176, 11, 8)).join(''), '#c7a24a', { stroke: '#7a6126', 'stroke-width': 2.5 }),
    line(`M${n.x} ${n.y + n.h}V${n.y + 90}Q${n.x + n.w / 2} ${n.y - 50} ${n.x + n.w} ${n.y + 90}`, RIM, 2.5),
    // The boots, side by side, toes to the water.
    ellipse(b.x + 100, b.y + 132, 100, 11, SHADOW, { opacity: 0.6 }),
    path([0, 1].map((i) => `M${b.x + 36 + i * 74} ${b.y + 16}h40v66q34 6 36 40h-80q-4 -50 4 -106Z`).join(''), '#6d4a30', { stroke: '#1f130b', 'stroke-width': 4 }),
    path([0, 1].map((i) => box(b.x + 34 + i * 74, b.y + 10, 44, 16) + box(b.x + 30 + i * 74, b.y + 118, 86, 10)).join(''), '#c9b58d', { stroke: '#1f130b', 'stroke-width': 2 }),
    line([0, 1].map((i) => `M${b.x + 34 + i * 74} ${b.y + 10}h44`).join(''), RIM, 3),
    ellipse(720, 740, 260, 170, 'url(#adva-nr-lamp)'),
    apprentice(720, 868, 290),
    waxed ? g({ class: 'adva-n-wax' }, path(ell(690, 606, 9, 8) + ell(750, 606, 9, 8), '#d9b65c', { stroke: '#7a6126', 'stroke-width': 2 })) : g({}),
    vignette('adva-nr')
  );
}

/** The Singer's gestures: with stopped ears you watch its hands, with open ears its head. */
const TIDE_POSES = ['beckon', 'surge', 'ebb'] as const;
const SONG_POSES = ['verse', 'breath', 'chorus', 'silence'] as const;
type Pose = (typeof TIDE_POSES)[number] | (typeof SONG_POSES)[number] | 'calm';
export function singerPose(state: S_): Pose {
  if (isSet(state, 'singer-calm')) return 'calm';
  return flag(state, 'tide-crossed') < 2 ? (TIDE_POSES[flag(state, 'tide-step')] ?? 'beckon') : (SONG_POSES[flag(state, 'song-step')] ?? 'verse');
}

function singer(pose: Pose): SVGGElement {
  if (pose === 'calm') return g({ class: 'adva-n-singer', 'data-pose': pose }, ellipse(800, 560, 250, 34, GLOW, { opacity: 0.35 }), line('M600 560q50 -16 100 0t100 0t100 0t100 0M660 590q40 -12 80 0t80 0t80 0', '#e2f7ff', 4, { opacity: 0.8 }), path(range(9).map((i) => ell(640 + i * 40, 540 - (i % 3) * 14, 5, 4)).join(''), '#e2f7ff'));
  const low = pose === 'ebb';
  const bent = pose === 'breath' || pose === 'silence';
  const top = low ? 300 : pose === 'surge' || pose === 'chorus' ? 130 : 200;
  const hx = bent ? 742 : 800;
  const hy = bent ? top + 70 : top + 40;
  const arms: Record<Exclude<Pose, 'calm'>, string> = {
    beckon: `M700 ${top + 150}Q600 ${top + 190} 560 ${top + 290}M900 ${top + 150}Q1000 ${top + 190} 1040 ${top + 290}`,
    surge: `M700 ${top + 150}Q580 ${top + 90} 540 ${top - 10}M900 ${top + 150}Q1020 ${top + 90} 1060 ${top - 10}`,
    ebb: `M730 ${top + 130}Q690 ${top + 200} 740 ${top + 240}M870 ${top + 130}Q910 ${top + 200} 860 ${top + 240}`,
    verse: `M700 ${top + 150}Q620 ${top + 240} 720 ${top + 260}M900 ${top + 150}Q1000 ${top + 120} 1040 ${top + 40}`,
    breath: `M700 ${top + 150}Q640 ${top + 230} 690 ${top + 310}M900 ${top + 150}Q960 ${top + 230} 910 ${top + 310}`,
    chorus: `M700 ${top + 150}Q560 ${top + 160} 500 ${top + 80}M900 ${top + 150}Q1040 ${top + 160} 1100 ${top + 80}`,
    silence: `M700 ${top + 150}Q720 ${top + 240} 790 ${top + 250}M900 ${top + 150}Q880 ${top + 240} 810 ${top + 250}`
  };
  const mouth = pose === 'verse' || pose === 'chorus' ? ell(hx, hy + 22, 12, pose === 'chorus' ? 20 : 13) : `M${hx - 12} ${hy + 24}h24v5h-24Z`;
  return g(
    { class: 'adva-n-singer', 'data-pose': pose },
    ellipse(800, top + 220, 360, 340, 'url(#adva-nx-blue)'),
    path(`M560 660Q640 ${top + 330} 690 ${top + 170}Q730 ${top + 100} 800 ${top + 100}Q870 ${top + 100} 910 ${top + 170}Q960 ${top + 330} 1040 660Z`, '#16384a', { stroke: GLOW, 'stroke-width': 4 }),
    line(arms[pose], '#16384a', 46),
    line(arms[pose], GLOW, 5, { opacity: 0.8 }),
    ellipse(hx, hy, 58, 72, '#1c4458', { stroke: GLOW, 'stroke-width': 4 }),
    path(ell(hx - 20, hy - 8, 8, bent ? 3 : 10) + ell(hx + 20, hy - 8, 8, bent ? 3 : 10) + mouth, '#e2f7ff'),
    line(range(7).map((i) => { const x = 660 + i * 46; return `M${x} ${top + 240 + (i % 2) * 20}q${i % 2 === 0 ? 12 : -12} 60 0 ${low ? 60 : 130}t0 ${low ? 60 : 130}`; }).join(''), GLOW, 3.5, { opacity: 0.55 }),
    path('M520 664Q560 640 620 650T740 648T860 650T980 648T1080 664V700H520Z', '#0f2432'),
    line('M520 664Q560 640 620 650T740 648T860 650T980 648T1080 664M560 684q40 -10 80 0t80 0t80 0t80 0t80 0', GLOW, 4, { opacity: 0.8 }),
    pose === 'surge' || pose === 'chorus' ? g({}, path('M420 670Q470 560 560 580T700 560T860 580T1030 560T1180 670V740H420Z', '#1d4a60'), line('M420 670Q470 560 560 580T700 560T860 580T1030 560T1180 670M500 640q30 -30 70 -20M760 620q40 -24 80 -10M980 630q40 -30 80 -14', '#e2f7ff', 5)) : g({}),
    pose === 'verse' || pose === 'chorus' ? line(`M${hx + 90} ${hy - 20}q26 30 0 60M${hx + 124} ${hy - 40}q40 50 0 100` + (pose === 'chorus' ? `M${hx - 90} ${hy - 20}q-26 30 0 60M${hx - 124} ${hy - 40}q-40 50 0 100` : ''), '#e2f7ff', 5) : g({})
  );
}

function singerRock(state: S_): SVGGElement {
  const pose = singerPose(state);
  const crossed = flag(state, 'tide-crossed');
  const x = pose === 'calm' ? 1090 : ([300, 460, 620][crossed] as number);
  const wet = pose === 'surge' || pose === 'chorus';
  const st = S['singer-rock'].stair;
  return g(
    { class: 'adva-singer-rock' },
    ...lakeCave('adva-nx', 9920, 640),
    singer(pose),
    // The ledge from the near wall over the rock in the middle to the stair on the far side.
    path('M0 740Q240 700 460 716L560 670Q640 640 720 676L820 726Q1100 750 1260 700L1600 660V900H0Z', '#39454f', { stroke: '#10161b', 'stroke-width': 5 }),
    path('M0 740Q240 700 460 716L560 670Q640 640 720 676L820 726Q1100 750 1260 700L1600 660V700L1260 742Q1080 792 800 768L700 716Q640 690 580 712L470 760Q240 744 0 784Z', wet ? '#285064' : STONE_L),
    wet ? line(glints(60, 1240, 716, 780, 12, 9925), '#e2f7ff', 5) : line('M0 740Q240 700 460 716L560 670Q640 640 720 676L820 726Q1100 750 1260 700', pose === 'ebb' ? RIM : '#c4ccd3', 4),
    // The stair up in the rock.
    path(`M${st.x} ${st.y + st.h}V${st.y + 130}Q${st.x + 150} ${st.y - 60} ${st.x + 300} ${st.y + 130}V${st.y + st.h}Z`, '#0c1318', { stroke: STONE_L, 'stroke-width': 11 }),
    path(range(9).map((i) => box(st.x + 34 + i * 12, st.y + st.h - 40 - i * 42, 232 - i * 24, 36)).join(''), '#52626f', { stroke: '#141b21', 'stroke-width': 3 }),
    path(`M${st.x + 120} ${st.y + 120}L${st.x + 150} ${st.y + 60}L${st.x + 180} ${st.y + 120}Z`, '#dbe9f2', { opacity: 0.75 }),
    line(`M${st.x} ${st.y + st.h}V${st.y + 130}Q${st.x + 150} ${st.y - 60} ${st.x + 300} ${st.y + 130}`, RIM, pose === 'calm' ? 4 : 2),
    ellipse(x, 640, 190, 170, 'url(#adva-nx-lamp)'),
    g({ class: 'adva-n-you-far', 'data-crossed': crossed }, apprentice(x, x > 1000 ? 752 : x > 560 ? 690 : 738, 250)),
    // How much it has heard: lights that have come to rest on the rock.
    path(range(flag(state, 'song-told')).map((i) => ell(700 + i * 34, 716 + i * 12, 9, 7)).join('') || 'M0 0', '#ffe3a6', { class: 'adva-n-told', 'data-told': flag(state, 'song-told') }),
    vignette('adva-nx')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 23

function sledYard(state: S_): SVGGElement {
  const s = S['sled-yard'];
  const p = s['seal-press'];
  const m = s['mail-sack'];
  const known = state.clues.includes('valley-letter');
  return g(
    { class: 'adva-sled-yard' },
    defs(linear('adva-ny-sky', [[0, '#1c2438'], [0.6, '#4a4f6a'], [1, '#a37f74']]), radial('adva-n-win', WINDOW), radial('adva-n-ember', EMBER), radial('adva-ny-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-ny-sky)'),
    path(ridge(-20, 1620, 330, 130, 640, 10, 9940), '#3f4a60'),
    path('M560 250H900L870 360H590Z', '#a9c6d6', { stroke: ICE_DEEP, 'stroke-width': 2 }),
    line('M566 276H894M574 304H886M660 250v26M790 250v26M720 276v28', STONE, 3, { opacity: 0.7 }),
    ...flanks(560, 900, 250, 760, '#39445a', '#8d9ab0'),
    // The toll house from behind, and the inn's gable over the lane.
    snowHouse(-60, 520, 270, 760, 110, '#4b5563', 9942, [[350, 340]], 60),
    snowHouse(1010, 270, 390, 740, 280, '#5e4334', 9944, [[1060, 470], [1170, 470]], 1210),
    plankDoor(s['back-door'].x + 30, 380, 170, 372, '#3c4c6b', 9946),
    path(drift(736, 16, 6, 9947), '#a9b7c8'),
    line(windLines(16, 770, 890, 9948), SNOW_LIT, 4, { opacity: 0.7 }),
    // The sled with its load.
    line('M420 838H1010Q1060 838 1066 786M500 838V772M940 838V772', '#3f2c1f', 15),
    path(box(440, 744, 590, 30), '#7d5a3a', { stroke: WOOD_D, 'stroke-width': 4 }),
    line('M1030 764L1080 720', '#3f2c1f', 9),
    // Two bags; the mail sack, still knotted; the press in its straw.
    path('M446 744V640Q490 616 534 640V744Z', '#6d4a30', { stroke: '#2a1a10', 'stroke-width': 4 }),
    line('M446 684h88M474 634q16 -26 32 0', '#2a1a10', 6),
    path(`M${m.x + 26} ${m.y + 274}Q${m.x} ${m.y + 130} ${m.x + 76} ${m.y + 80}L${m.x + 62} ${m.y + 40}H${m.x + 134}L${m.x + 122} ${m.y + 80}Q${m.x + 200} ${m.y + 130} ${m.x + 176} ${m.y + 274}Z`, '#b8a37a', { stroke: '#4e4128', 'stroke-width': 5 }),
    line(`M${m.x + 66} ${m.y + 78}q32 14 62 0`, '#7a2a22', 10),
    line(`M${m.x + 60} ${m.y + 130}q-10 70 4 120M${m.x + 140} ${m.y + 130}q14 60 0 110`, '#8a7650', 4),
    known ? g({ class: 'adva-n-letter' }, path(`M${m.x + 58} ${m.y + 200}l70 -26l22 52l-70 26Z`, PAPER, { stroke: '#6e5f42', 'stroke-width': 3 }), path(ell(m.x + 106, m.y + 212, 9, 9), '#33476b')) : g({}),
    line(`M${m.x + 62} ${m.y + 40}H${m.x + 134}`, RIM, 3.5),
    path(`M${p.x - 10} 744Q${p.x + 20} 690 ${p.x + 60} 716T${p.x + 140} 706T${p.x + 220} 744Z`, '#c9a95e', { stroke: '#7a6126', 'stroke-width': 3 }),
    path(box(p.x + 40, p.y + 170, 120, 130), IRON, { stroke: '#0f1114', 'stroke-width': 4 }),
    path(box(p.x + 62, p.y + 60, 20, 130) + box(p.x + 118, p.y + 60, 20, 130) + box(p.x + 50, p.y + 44, 100, 22), IRON_LIT, { stroke: '#0f1114', 'stroke-width': 3 }),
    line(`M${p.x + 100} ${p.y + 50}V${p.y + 130}M${p.x + 56} ${p.y + 18}L${p.x + 150} ${p.y + 34}`, '#aeb6bf', 12),
    ellipse(p.x + 100, p.y + 236, 40, 40, '#aeb6bf', { stroke: '#0f1114', 'stroke-width': 4 }),
    path(rose(p.x + 100, p.y + 236, 30), '#2b3036'),
    path(`M${p.x + 100} ${p.y + 200}l-6 12h12Z`, '#aeb6bf', { class: 'adva-n-nick' }),
    line(`M${p.x + 50} ${p.y + 44}H${p.x + 150}M${p.x + 40} ${p.y + 300}V${p.y + 170}`, RIM, 3),
    // The lane with torches, people at its end.
    path('M1290 780L1370 520H1500L1600 780V900H1260Z', '#c7d2dd'),
    path('M1280 790Q1330 600 1376 520L1340 470Q1260 560 1230 770ZM1600 760Q1530 600 1494 520L1530 470H1600Z', SNOW, { stroke: SNOW_BLUE, 'stroke-width': 4 }),
    line('M1370 520V430M1500 520V430', WOOD, 9),
    ellipse(1436, 430, 190, 170, 'url(#adva-n-ember)'),
    path('M1370 432q-18 -26 0 -56q18 30 0 56ZM1500 432q-18 -26 0 -56q18 30 0 56Z', '#ffb04a', { stroke: '#ffe08a', 'stroke-width': 3 }),
    path(range(5).map((i) => ell(1396 + i * 21, 500 - (i % 2) * 5, 9, 11) + `M${1385 + i * 21} 546q0 -36 11 -36t11 36Z`).join(''), '#231f26'),
    line('M1290 780Q1334 610 1376 520', RIM, 3),
    // The horse, waiting.
    g({ transform: 'translate(-40 40)' }, path('M1060 690Q1070 600 1160 604L1250 596Q1262 540 1300 520L1312 500L1322 520Q1360 548 1366 580L1340 592L1306 584Q1300 640 1284 670L1290 800H1262L1252 700H1130L1112 800H1084L1090 700Q1064 740 1052 760Q1050 720 1060 690Z', '#4a3728', { stroke: '#1a120c', 'stroke-width': 4 }), path('M1290 520Q1262 550 1254 600L1278 604Q1284 560 1304 528Z', '#231811'), path(ell(1328, 548, 4, 4), '#0d0906')),
    apprentice(330, 884, 280),
    rect(0, 0, 1600, 900, 'url(#adva-ny-vig)', { opacity: 0.7 })
  );
}

function backRoom(state: S_): SVGGElement {
  const s = S['back-room'];
  const here = !has(state, 'hand-mirror');
  const read = state.clues.includes('guild-order');
  const m = s.mirror;
  const b = s.blotter;
  const k = s['blue-books'];
  return g(
    { class: 'adva-back-room' },
    ...room('adva-nz', '#68665f', '#43382f', 9960),
    // The washstand, bowl and jug under the hook.
    path('M120 600H420L436 636H104Z', '#7d5a3a', { stroke: WOOD_D, 'stroke-width': 4 }),
    path(box(130, 636, 22, 210) + box(392, 636, 22, 210), '#3e2c1f'),
    path('M180 560Q190 604 260 604T340 560Z', '#d8dfe4', { stroke: '#59636c', 'stroke-width': 4 }),
    path('M366 596Q352 540 372 500H400Q418 540 404 596Z', '#d8dfe4', { stroke: '#59636c', 'stroke-width': 4 }),
    path(ell(m.x + 85, m.y - 14, 8, 8), IRON_LIT),
    here
      ? g({ class: 'adva-n-mirror' }, line(seg(m.x + 85, m.y - 10, m.x + 85, m.y + 60), BRASS_DARK, 12), ellipse(m.x + 85, m.y + 120, 74, 80, '#b9d2dc', { stroke: BRASS, 'stroke-width': 11 }), line(`M${m.x + 50} ${m.y + 130}l50 -60M${m.x + 74} ${m.y + 156}l52 -62`, '#ffffff', 6, { opacity: 0.7 }), line(ell(m.x + 85, m.y + 120, 82, 88), RIM, 2.5))
      : g({}),
    // The bed, made to the millimetre.
    path(box(1040, 560, 18, 190) + box(1300, 600, 18, 150), '#4a3626', { stroke: WOOD_D, 'stroke-width': 4 }),
    path('M1058 650H1300V720H1058Z', '#8d96a3', { stroke: '#3a424c', 'stroke-width': 4 }),
    path('M1064 612H1140V652H1064Z', '#dfe4e8', { stroke: '#7d8790', 'stroke-width': 3 }),
    line('M1058 674H1300', '#c8d0d8', 5),
    // The desk with the blotter: writing the wrong way round; and what the mirror made of it.
    path('M540 640H980L1010 690H510Z', '#7d5a3a', { stroke: WOOD_D, 'stroke-width': 4 }),
    path(box(530, 690, 460, 170), '#5a3f29', { stroke: WOOD_D, 'stroke-width': 4 }),
    path(box(560, 716, 190, 54) + box(770, 716, 190, 54), '#6d4d33', { stroke: WOOD_D, 'stroke-width': 3 }),
    path(`M${b.x - 10} ${b.y + 138}L${b.x + 20} ${b.y + 98}H${b.x + 260}L${b.x + 290} ${b.y + 138}Z`, '#e4d9c4', { stroke: '#8a7650', 'stroke-width': 3 }),
    line(range(4).map((i) => `M${b.x + 252 + i * 6} ${b.y + 106 + i * 8}` + range(8 - (i % 2)).map(() => 'q-7 -6 -13 0t-13 0').join('')).join(''), '#33476b', 2.6),
    read ? g({ class: 'adva-n-read' }, path(`M${b.x + 40} ${b.y + 92}V${b.y - 60}H${b.x + 210}V${b.y + 92}Z`, PAPER, { stroke: '#6e5f42', 'stroke-width': 3 }), line(range(7).map((i) => seg(b.x + 58, b.y - 40 + i * 18, b.x + 190 - (i % 3) * 22, b.y - 40 + i * 18)).join(''), '#33476b', 3)) : g({}),
    line(`M${b.x - 10} ${b.y + 138}L${b.x + 20} ${b.y + 98}H${b.x + 260}`, RIM, 2.5),
    path(box(560, 604, 30, 38), '#1c2230', { stroke: '#0c0f16', 'stroke-width': 3 }),
    line('M578 604L612 540', '#e8e4da', 5),
    // The shelf: two books in blue, side by side, alike.
    path(box(k.x - 20, k.y + 190, k.w + 40, 16), '#3a2f26', { stroke: '#17110d', 'stroke-width': 3 }),
    path(box(k.x + 20, k.y + 20, 100, 170) + box(k.x + 140, k.y + 20, 100, 170), '#33476b', { stroke: '#1a2438', 'stroke-width': 5 }),
    path(rose(k.x + 70, k.y + 80, 30) + rose(k.x + 190, k.y + 80, 30), BRASS_LIT),
    line([0, 1].map((i) => range(3).map((r) => seg(k.x + 44 + i * 120, k.y + 134 + r * 15, k.x + 96 + i * 120, k.y + 134 + r * 15)).join('')).join(''), '#d8ccb0', 4),
    line(`M${k.x + 20} ${k.y + 190}V${k.y + 20}H${k.x + 120}M${k.x + 140} ${k.y + 190}V${k.y + 20}H${k.x + 240}`, RIM, 2.5),
    // A candle on the desk.
    ellipse(900, 560, 330, 270, 'url(#adva-nz-lamp)'),
    path(box(922, 588, 16, 54), '#efe0ae'),
    path('M930 586q-11 -16 0 -34q11 18 0 34Z', '#ffcf6a'),
    plankDoor(s.out.x, s.out.y, s.out.w, s.out.h, '#3c4c6b', 9966),
    apprentice(450, 888, 300),
    vignette('adva-nz')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 24

const VILLAGERS = ['#6d5a4a', '#54606d', '#7a5648', '#5d6350', '#6a5468', '#4f5a55'] as const;
/** People on benches, seen from the front: heads and shoulders in rows. */
const row = (x: number, y: number, n: number, step: number, k: number, seed: number, up = false): SVGElement[] =>
  range(n).map((i) => {
    const cx = x + i * step + hash(i, seed) * 8;
    const cy = y - hash(i, seed + 1) * 12;
    return g(
      {},
      path(`M${r1(cx - 34 * k)} ${r1(cy + 96 * k)}Q${r1(cx - 32 * k)} ${r1(cy + 34 * k)} ${r1(cx)} ${r1(cy + 32 * k)}T${r1(cx + 34 * k)} ${r1(cy + 96 * k)}Z` + (up ? `M${r1(cx + 20 * k)} ${r1(cy + 46 * k)}l${r1(8 * k)} ${r1(-90 * k)}h${r1(14 * k)}l${r1(-2 * k)} ${r1(96 * k)}Z` : ''), VILLAGERS[(i + seed) % VILLAGERS.length] as string, { stroke: '#1c1714', 'stroke-width': 2.5 }),
      path(ell(cx, cy + 6 * k, 19 * k, 22 * k), '#d5b093'),
      path(`M${r1(cx - 20 * k)} ${r1(cy + 4 * k)}Q${r1(cx - 22 * k)} ${r1(cy - 24 * k)} ${r1(cx)} ${r1(cy - 24 * k)}T${r1(cx + 20 * k)} ${r1(cy + 4 * k)}Q${r1(cx)} ${r1(cy - 14 * k)} ${r1(cx - 20 * k)} ${r1(cy + 4 * k)}Z`, ['#4a3626', '#8d8478', '#6d3a24'][(i + seed) % 3] as string)
    );
  });

function mootHall(state: S_): SVGGElement {
  const s = S['moot-hall'];
  const n = flag(state, 'claim');
  const v = s.survey;
  return g(
    { class: 'adva-moot-hall' },
    ...room('adva-nj', '#6a4c33', '#553c28', 9980),
    ellipse(800, 330, 700, 330, 'url(#adva-nj-lamp)'),
    path('M770 100h60l16 70h-92Z', '#e8b45c', { stroke: IRON, 'stroke-width': 6 }),
    line(seg(800, 60, 800, 100), IRON, 6),
    // The stove behind the bell keeper's chair.
    path(box(596, 70, 36, 300), '#2c2e33', { stroke: '#121315', 'stroke-width': 3 }),
    path(box(556, 370, 116, 250), '#3b3f46', { stroke: '#121315', 'stroke-width': 5 }),
    path(box(576, 420, 76, 60), '#ff9a3c', { stroke: '#121315', 'stroke-width': 5 }),
    // The village on its benches, on both sides.
    ...row(56, 396, 4, 66, 0.9, 1),
    ...row(40, 500, 4, 72, 1, 2),
    path(box(-10, 596, 320, 22), '#4a3423', { stroke: WOOD_D, 'stroke-width': 3 }),
    ...row(1270, 396, 5, 66, 0.9, 3),
    ...row(1260, 500, 5, 72, 1, 4),
    path(box(1226, 596, 390, 22), '#4a3423', { stroke: WOOD_D, 'stroke-width': 3 }),
    // The bell keeper in her chair.
    path('M348 760V450Q440 400 532 450V760H508V640H372V760Z', '#4a3423', { stroke: WOOD_D, 'stroke-width': 5 }),
    folk(440, 748, 370, BELL_KEEPER, 'adva-n-bell-keeper'),
    folk(1070, 760, 440, ASSESSOR, 'adva-n-assessor'),
    path(rose(1048, 434, 11), BRASS_LIT),
    // The table: the survey open at its last page, and one proof after the other beside it.
    path('M600 690H1000L1040 740H560Z', '#8a6440', { stroke: WOOD_D, 'stroke-width': 4 }),
    path(box(584, 740, 26, 130) + box(990, 740, 26, 130), '#3e2c1f'),
    path(`M${v.x} ${v.y + 172}L${v.x + 26} ${v.y + 136}H${v.x + 206}L${v.x + 230} ${v.y + 172}Z`, '#33476b', { stroke: '#1a2438', 'stroke-width': 3 }),
    path(`M${v.x + 16} ${v.y + 166}L${v.x + 38} ${v.y + 140}H${v.x + 194}L${v.x + 214} ${v.y + 166}Z`, '#efe8d4'),
    line(range(3).map((i) => seg(v.x + 46 - i * 5, v.y + 146 + i * 7, v.x + 150, v.y + 146 + i * 7)).join(''), '#4a4a52', 2.5),
    line(seg(v.x + 196, v.y + 162, v.x + 238, v.y + 118), '#e8e4da', 7),
    line(`M${v.x} ${v.y + 172}L${v.x + 26} ${v.y + 136}H${v.x + 206}`, RIM, n === 4 ? 4 : 2.5),
    g(
      { class: 'adva-n-proofs', 'data-claim': n },
      n >= 1 ? g({}, path('M606 716l34 -22h60l-30 26Z', '#efe8d4', { stroke: '#6a5a3c', 'stroke-width': 3 }), line('M640 700l10 6l8 -4l10 6', '#8a2a24', 4)) : g({}),
      n >= 2 ? g({}, ellipse(900, 706, 20, 11, '#8d949c', { stroke: '#3a4047', 'stroke-width': 3 }), path(rose(900, 705, 11), '#dfe4e8')) : g({}),
      n >= 3 ? path('M924 726l20 -26h54l-14 28Z', PAPER, { stroke: '#33476b', 'stroke-width': 4 }) : g({}),
      n >= 4 ? g({}, path('M610 736l16 -16h70l-12 18ZM700 738l10 -16h60l-8 18Z', PAPER, { stroke: '#8a2a24', 'stroke-width': 3 })) : g({})
    ),
    apprentice(545, 892, 260),
    vignette('adva-nj')
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 25

/** The sign of a post: a bell, a pipe with a flame, a wave. */
const postSign = (post: (typeof POSTS)[number], x: number, y: number, k = 1): string =>
  post === 'bell'
    ? `M${x - 22 * k} ${y + 16 * k}Q${x - 14 * k} ${y - 26 * k} ${x} ${y - 26 * k}T${x + 22 * k} ${y + 16 * k}ZM${x} ${y + 16 * k}v${10 * k}`
    : post === 'pipe'
      ? `M${x - 28 * k} ${y + 14 * k}H${x + 28 * k}M${x - 28 * k} ${y + 26 * k}H${x + 28 * k}M${x} ${y + 6 * k}q${-18 * k} ${-16 * k} 0 ${-38 * k}q${18 * k} ${22 * k} 0 ${38 * k}Z`
      : [-8, 8, 24].map((dy) => `M${x - 28 * k} ${y + dy * k}q${14 * k} ${-14 * k} ${28 * k} 0t${28 * k} 0`).join('');

function nightSquare(state: S_): SVGGElement {
  const s = S['night-square'];
  const p = s['snow-plan'];
  const lamp = s.lantern;
  const figures: Record<keyof typeof HELPERS, readonly [number, number, number, Folk]> = { smith: [350, 770, 360, SMITH], innkeeper: [570, 628, 270, INNKEEPER], 'bell-keeper': [1055, 628, 265, BELL_KEEPER] };
  return g(
    { class: 'adva-night-square' },
    defs(linear('adva-nu-sky', [[0, '#0c1220'], [0.7, '#27324a'], [1, '#4b566e']]), linear('adva-nu-ground', [[0, '#8193a8'], [1, '#4f6077']]), radial('adva-n-win', WINDOW), radial('adva-n-ember', EMBER), radial('adva-nu-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-nu-sky)'),
    path(ridge(-20, 1620, 330, 120, 600, 11, 9991), '#2b3750'),
    path('M620 230H1010L988 312H642Z', '#86a9bb', { stroke: ICE_DEEP, 'stroke-width': 2 }),
    line('M760 232l16 34l-12 40M880 232l-10 40l18 38', '#1d3d50', 5),
    ...flanks(620, 1010, 230, 640, '#202b40', '#5b6c88'),
    snowHouse(-20, 300, 310, 640, 190, '#543c2e', 9992, [[60, 410], [180, 410]], 30),
    snowHouse(300, 210, 340, 610, 250, '#48505c', 9994, [[380, 420]], 450),
    path(box(1190, 170, 150, 430), '#4a423b', { stroke: '#1a1512', 'stroke-width': 3 }),
    line(masonry(1190, 170, 150, 430, 34, 54, 9995), '#2a2420', 2),
    path('M1172 174L1265 70L1358 174Z', SNOW_BLUE),
    path('M1222 270V214Q1265 178 1308 214V270Z', '#100d0c'),
    path('M1244 262Q1246 220 1265 216Q1284 220 1286 262Z', BRASS),
    path(drift(600, 12, 7, 9996), 'url(#adva-nu-ground)'),
    // Water dripping from every roof.
    path(range(26).map((i) => { const x = hash(i, 9997) * 500; return `M${r1(x)} ${r1(360 + hash(i, 9998) * 220)}q-5 12 0 16q5 -4 0 -16Z`; }).join(''), GLOW),
    ellipse(250, 780, 140, 20, '#2c4a5e'),
    ellipse(1220, 850, 170, 20, '#2c4a5e'),
    // Torches.
    line('M200 760V560M1130 600V440', WOOD, 11),
    ellipse(200, 540, 240, 210, 'url(#adva-n-ember)'),
    ellipse(1130, 420, 190, 170, 'url(#adva-n-ember)'),
    path('M200 562q-24 -34 0 -74q24 40 0 74ZM1130 442q-20 -28 0 -62q20 34 0 62Z', '#ffb04a', { stroke: '#ffe08a', 'stroke-width': 3 }),
    // The plan drawn into the snow: dam, lake, houses, three crosses.
    path(`M${p.x - 20} ${p.y + 170}L${p.x + 40} ${p.y}H${p.x + p.w - 40}L${p.x + p.w + 20} ${p.y + 170}Z`, '#a9bacb', { opacity: 0.8 }),
    line(`M${p.x + 60} ${p.y + 60}Q${p.x + 165} ${p.y + 30} ${p.x + 270} ${p.y + 60}M${p.x + 76} ${p.y + 40}q24 -10 48 0t48 0t48 0t48 0`, '#2e3f55', 6),
    line([0, 1, 2, 3].map((i) => { const x = p.x + 66 + i * 58; return `M${x} ${p.y + 144}v-18l16 -14l16 14v18Z`; }).join(''), '#2e3f55', 5),
    line([[270, 110], [150, 74], [230, 34]].map(([dx, dy]) => `M${p.x + dx! - 11} ${p.y + dy! - 9}l22 18M${p.x + dx! + 11} ${p.y + dy! - 9}l-22 18`).join(''), '#a5352c', 7),
    line(`M${p.x - 20} ${p.y + 170}L${p.x + 40} ${p.y}H${p.x + p.w - 40}`, RIM, 2.5),
    // The three, each with the sign of the post they have been given.
    ...(Object.keys(figures) as (keyof typeof HELPERS)[]).map((h) => {
      const [x, foot, tall, f] = figures[h];
      const post = POSTS[flag(state, `post-${h}`) - 1];
      const top = foot - tall - 40;
      return g(
        { class: `adva-n-helper-${h}`, 'data-post': post ?? 'none' },
        folk(x, foot, tall, f, `adva-n-${h}`),
        post === undefined ? g({}) : g({}, ellipse(x, top, 46, 42, '#1b2536', { stroke: RIM, 'stroke-width': 4 }), line(postSign(post, x, top, 0.85), '#ffe3a6', 5))
      );
    }),
    // The assessor, a little apart, with his bags and the sawn-off wheel.
    folk(1270, 768, 350, ASSESSOR, 'adva-n-assessor'),
    path('M1330 780V716Q1362 700 1394 716V780Z', '#6d4a30', { stroke: '#2a1a10', 'stroke-width': 4 }),
    line(ell(1222, 662, 30, 30) + seg(1192, 662, 1252, 662) + seg(1222, 632, 1222, 692), '#c57a45', 8),
    // The lantern by the gate.
    path(box(1560, 300, 40, 480), '#33261c'),
    line(`M${lamp.x + 92} 760V400h70`, WOOD, 13),
    line(seg(lamp.x + 92, 400, lamp.x + 92, 440), IRON_LIT, 5),
    path(`M${lamp.x + 58} 460h68l12 110h-92ZM${lamp.x + 66} 460l26 -30l26 30Z`, '#2c3036', { stroke: '#0d0f12', 'stroke-width': 4 }),
    path(box(lamp.x + 66, 478, 52, 74), '#46546a'),
    line(`M${lamp.x + 58} 460h68l12 110`, RIM, 3),
    apprentice(560, 892, 220),
    rect(0, 0, 1600, 900, 'url(#adva-nu-vig)', { opacity: 0.7 })
  );
}

const MARIT_LIGHT: Folk = { coat: '#8fb7c6', trim: '#e6f4f8', hair: '#d7ecf2' };
/** A big wheel on its post: spokes, rim, hub. */
const wheel = (x: number, y: number, r: number, base: number, rim: string, spoke: string): SVGElement[] => [
  path(box(x - 26, y, 52, base - y), STONE_D, { stroke: '#161b20', 'stroke-width': 4 }),
  line(ell(x, y, r, r), '#161b20', 30),
  line(ell(x, y, r, r), rim, 22),
  line(range(4).map((i) => { const a = (i * Math.PI) / 4; return seg(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r); }).join(''), spoke, 12),
  ellipse(x, y, 26, 26, rim, { stroke: '#161b20', 'stroke-width': 4 }),
  line(`M${r1(x - r * 0.98)} ${r1(y - 20)}A${r + 11} ${r + 11} 0 0 1 ${r1(x + r * 0.5)} ${r1(y - r * 0.94)}`, RIM, 3.5)
];

function nightCrown(): SVGGElement {
  return g(
    { class: 'adva-night-crown' },
    defs(linear('adva-nv-sky', [[0, '#0a0f1b'], [1, '#33405a']]), linear('adva-nv-ice', [[0, '#a9cddb'], [1, '#456d82']]), radial('adva-nv-blue', [[0, '#c8f0ff', 0.6], [1, '#c8f0ff', 0]]), radial('adva-n-win', WINDOW), radial('adva-nv-lamp', LAMP_GLOW), radial('adva-nv-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-nv-sky)'),
    path(range(4).map((i) => `M${-60 + i * 420} ${150 + (i % 2) * 60}q90 -80 210 -40q120 -60 220 20q90 0 90 50H${-60 + i * 420}Z`).join(''), '#28344b', { opacity: 0.9 }),
    path(ridge(-20, 1620, 330, 170, 560, 10, 10001), '#1b2536'),
    // The valley on the one side: a bell-house light, the glow of the smith's flame, far lights.
    path('M-10 440L480 520L420 760H-10Z', '#141c2a'),
    path([[90, 600], [160, 640], [230, 600], [300, 650], [130, 690], [250, 700]].map(([x, y]) => ell(x!, y!, 46, 40)).join(''), 'url(#adva-n-win)'),
    path([[90, 600], [160, 640], [230, 600], [300, 650], [130, 690], [250, 700]].map(([x, y]) => box(x! - 6, y! - 7, 12, 14)).join(''), '#ffcf7d'),
    path(box(340, 556, 26, 84) + 'M332 558l21 -34l21 34Z', '#2c3446'),
    path(box(347, 572, 12, 14), '#ffe08a'),
    ellipse(410, 716, 80, 50, 'url(#adva-nv-blue)'),
    path(ell(410, 716, 9, 7), '#bdeeff'),
    line('M60 540q20 -14 40 0M50 560q30 -20 60 0', RIM, 2.5, { opacity: 0.7 }),
    // The lake on the other: stars in it, though the sky is overcast; a small light by the ledge.
    path('M1610 430L1130 510L1190 760H1610Z', BLACK_LAKE),
    path(range(34).map((i) => ell(1180 + hash(i, 10003) * 410, 500 + hash(i, 10004) * 230, 2 + hash(i, 10005) * 3, 2 + hash(i, 10005) * 3)).join(''), '#f4fbff'),
    path(ell(1500, 520, 8, 7), '#ffe08a'),
    line('M1130 510L1610 430', RIM, 2.5, { opacity: 0.7 }),
    // The crown, wet; meltwater in its furrows.
    path('M-10 900V790Q380 690 480 520L1130 510Q1220 690 1610 780V900Z', 'url(#adva-nv-ice)', { stroke: ICE_LIT, 'stroke-width': 4 }),
    line('M560 540L520 900M760 530V900M1000 530L1050 900', '#4f7f95', 5, { opacity: 0.6 }),
    line(glints(420, 1300, 620, 880, 14, 10007), SNOW_LIT, 5),
    // The two wheels: iron with its rope, stone with the wave.
    ...wheel(520, 460, 88, 664, IRON_LIT, IRON),
    line('M520 548V700Q516 760 470 800', '#b99a68', 11),
    ...wheel(1070, 460, 94, 664, STONE_L, STONE),
    line(keepersSign('wave', 1070, 604, 0.8), '#e6eef2', 6),
    // Marit Holm between them, with the last of the candle.
    ellipse(750, 600, 220, 260, 'url(#adva-nv-blue)'),
    g({ opacity: 0.88, class: 'adva-n-marit' }, folk(750, 790, 360, MARIT_LIGHT, 'adva-n-marit-figure')),
    ellipse(806, 640, 130, 120, 'url(#adva-nv-lamp)'),
    path(box(796, 648, 16, 24), '#efe0ae'),
    path('M804 646q-11 -16 0 -34q11 18 0 34Z', '#ffcf6a'),
    line('M640 690q-40 30 -30 90M868 660q44 50 24 110', SNOW_LIT, 3, { opacity: 0.8 }),
    apprentice(910, 880, 260),
    rect(0, 0, 1600, 900, 'url(#adva-nv-vig)', { opacity: 0.7 })
  );
}

// ---------------------------------------------------------------------------------------------------------
// Chapter 26

/** A house in spring: the snow is gone, moss on the shingles, the windows open. */
function springHouse(x: number, w: number, eave: number, base: number, peak: number, wall: string, seed: number, windows: readonly (readonly [number, number])[]): SVGGElement {
  const b = boards(x, eave, w, base - eave, 26, seed, false);
  const cx = x + w / 2;
  return g(
    {},
    path(`M${x} ${base}V${eave}L${cx} ${peak + 24}L${x + w} ${eave}V${base}Z`, wall, { stroke: '#2a2320', 'stroke-width': 3 }),
    line(b.seams, '#3a2f2a', 2, { opacity: 0.5 }),
    path(`M${x - 30} ${eave + 14}L${cx} ${peak}L${x + w + 30} ${eave + 14}V${eave - 12}L${cx} ${peak - 30}L${x - 30} ${eave - 12}Z`, '#6d5a48', { stroke: '#2a2320', 'stroke-width': 3 }),
    path(range(6).map((i) => ell(x + w * 0.1 + (i * w) / 6.5, eave - 4 - Math.min(i, 5 - i) * ((eave - peak) / 3), 14, 5)).join(''), GRASS),
    path(windows.map(([wx, wy]) => box(wx, wy, 46, 56)).join(''), '#46586a', { stroke: '#3a2c20', 'stroke-width': 6 }),
    path(windows.map(([wx, wy]) => `M${wx - 4} ${wy}l-26 8v52l26 -4ZM${wx + 50} ${wy}l26 8v52l-26 -4Z` + box(wx - 8, wy + 58, 62, 12)).join(''), '#8d6a4a', { stroke: '#3a2c20', 'stroke-width': 3 }),
    path(windows.map(([wx, wy]) => range(4).map((i) => ell(wx + 2 + i * 14, wy + 54, 7, 6)).join('')).join(''), '#d8705a')
  );
}
const flowers = (n: number, x0: number, x1: number, y0: number, y1: number, seed: number): string => range(n).map((i) => ell(x0 + hash(i, seed) * (x1 - x0), y0 + hash(i, seed + 1) * (y1 - y0), 6, 5)).join('');

function springSquare(state: S_): SVGGElement {
  const s = S['spring-square'];
  const keep = kept(state);
  const b = s.board;
  return g(
    { class: 'adva-spring-square', 'data-fate': keep ? 'kept' : 'released' },
    defs(linear('adva-nw-sky', [[0, '#6fa3cf'], [1, '#e8f1f2']]), linear('adva-nw-ground', [[0, '#a4ad78'], [1, '#7d8a55']]), radial('adva-nw-sun', [[0, '#fff3c4', 0.9], [0.3, '#fff3c4', 0.35], [1, '#fff3c4', 0]]), radial('adva-nw-vig', VIGNETTE)),
    rect(0, 0, 1600, 900, 'url(#adva-nw-sky)'),
    ellipse(1180, 130, 420, 330, 'url(#adva-nw-sun)'),
    path(ridge(-20, 1620, 330, 120, 700, 11, 10021), '#8fa6b0'),
    // The valley's head: the dam, straight; or a gap full of sky and the bed the lake has left.
    keep
      ? g({ class: 'adva-n-dam' }, path('M340 200H700L664 310H376Z', ICE_LIT, { stroke: ICE_DEEP, 'stroke-width': 3 }), line('M346 228H694M356 256H684M366 284H674M430 200v28M560 200v28M490 228v28M620 228v28M430 256v28M560 256v28', STONE, 4, { opacity: 0.7 }), line('M340 200H700', SNOW_LIT, 5))
      : g({ class: 'adva-n-gap' }, path('M410 300L500 180L560 240L610 200L668 300Z', '#a9bfca'), path('M500 180l-26 36l22 -6l18 18l14 -14ZM610 200l-22 22l22 2l20 14Z', SNOW_LIT)),
    ...flanks(340, 700, 200, 700, GRASS_D, GRASS),
    keep ? g({}) : line('M520 300Q500 350 580 390T760 470T1100 560', '#a9d6e6', 15),
    springHouse(-30, 330, 300, 690, 170, '#8a6246', 10030, [[30, 400], [210, 400]]),
    // The door of the inn, open.
    path(box(110, 470, 100, 220), '#2a1d14', { stroke: WOOD, 'stroke-width': 10 }),
    springHouse(700, 300, 360, 660, 250, '#6b7480', 10032, [[740, 440], [900, 440]]),
    // The bell house, its bell in the sun.
    path(box(1090, 180, 170, 500), '#8a7c6c', { stroke: '#2a2320', 'stroke-width': 3 }),
    line(masonry(1090, 180, 170, 500, 34, 58, 10034), '#5b5046', 2),
    path('M1070 184L1175 60L1280 184Z', '#6d5a48', { stroke: '#2a2320', 'stroke-width': 3 }),
    path('M1124 300V232Q1175 188 1226 232V300Z', '#2a2320'),
    path('M1150 290Q1152 238 1175 232Q1200 238 1202 290Z', BRASS, { stroke: BRASS_DARK, 'stroke-width': 3 }),
    path(box(1110, 480, 80, 200), '#5a4232', { stroke: '#2a1d14', 'stroke-width': 5 }),
    path(drift(660, 10, 6, 10035), 'url(#adva-nw-ground)'),
    path(ell(470, 790, 120, 20) + ell(930, 850, 160, 22) + ell(1080, 740, 70, 12), '#a9cfe2', { stroke: '#6a7a4c', 'stroke-width': 3 }),
    path(flowers(26, 20, 1580, 700, 890, 10036), '#f3e27a'),
    path(flowers(22, 20, 1580, 700, 890, 10038), '#f4f4f0'),
    keep
      ? // The slate with seven lines: who rings, and when.
        g({ class: 'adva-n-roster' }, path(box(1200, 400, 78, 130), '#2c343c', { stroke: WOOD, 'stroke-width': 7 }), line(range(7).map((i) => seg(1212, 416 + i * 16, 1244 + (i % 3) * 8, 416 + i * 16)).join(''), '#e8edf0', 4))
      : // The new stream past the last house, and chairs beside it.
        g({ class: 'adva-n-stream' }, path('M1262 640Q1400 660 1380 740T1300 900H1400Q1450 800 1450 730T1262 612Z', '#8fc6dc', { stroke: '#5d8da0', 'stroke-width': 4 }), line('M1290 632q90 20 116 70M1420 760q-10 60 -50 120M1400 700q16 20 14 44', '#f0fbff', 5), path([1130, 1206].map((x) => box(x, 820, 46, 8) + box(x, 828, 6, 34) + box(x + 40, 828, 6, 34) + box(x - 4, 770, 8, 58)).join(''), WOOD, { stroke: WOOD_D, 'stroke-width': 2 })),
    // The board: the charter, and beside it the fresh sheet with a small picture of the first valley.
    path(box(b.x + 14, b.y + 30, 14, 270) + box(b.x + b.w - 28, b.y + 30, 14, 270), '#4f3f30'),
    path(`M${b.x - 14} ${b.y + 24}L${b.x + 85} ${b.y - 20}L${b.x + b.w + 14} ${b.y + 24}Z`, '#6d5a48', { stroke: '#2a2320', 'stroke-width': 3 }),
    path(box(b.x, b.y + 24, b.w, 180), '#6d563f', { stroke: '#2c2119', 'stroke-width': 5 }),
    path(box(b.x + 14, b.y + 44, 62, 130), '#d9c79c', { stroke: BRASS, 'stroke-width': 4 }),
    path(box(b.x + 90, b.y + 40, 66, 140), '#f7f3e6', { stroke: '#8d8064', 'stroke-width': 2 }),
    g(
      { class: 'adva-n-news', 'data-valley': flag(state, 'choice') === 1 ? 'lake' : 'archive' },
      line(flag(state, 'choice') === 1 ? `M${b.x + 98} ${b.y + 86}h50l-8 14h-34ZM${b.x + 123} ${b.y + 86}v-30l16 22M${b.x + 96} ${b.y + 108}q7 -6 14 0t14 0t14 0t14 0` : `M${b.x + 100} ${b.y + 106}V${b.y + 78}L${b.x + 123} ${b.y + 56}L${b.x + 146} ${b.y + 78}V${b.y + 106}ZM${b.x + 116} ${b.y + 106}v-18h14v18`, '#33476b', 4),
      line(range(4).map((i) => seg(b.x + 98, b.y + 126 + i * 12, b.x + 148 - (i % 2) * 12, b.y + 126 + i * 12)).join(''), '#5a5242', 3)
    ),
    line(`M${b.x} ${b.y + 204}V${b.y + 24}H${b.x + b.w}`, RIM, 2.5),
    // The people: the innkeeper on a chair, the assessor in boots, the smith at the window, the bell keeper on her bench.
    path(box(222, 640, 130, 16) + box(226, 656, 12, 110) + box(336, 656, 12, 110) + box(340, 520, 14, 130), WOOD, { stroke: WOOD_D, 'stroke-width': 3 }),
    folk(286, 764, 330, INNKEEPER, 'adva-n-innkeeper'),
    line('M276 477h8M288 477h8', '#1c1a1b', 3),
    folk(680, 764, 320, ASSESSOR, 'adva-n-assessor'),
    path(box(648, 706, 26, 56) + box(686, 706, 26, 56), '#3f5a3a', { stroke: '#1f2c1c', 'stroke-width': 3 }),
    path('M716 640l44 -10l8 40l-44 10Z', '#c98a4a', { stroke: '#4e3218', 'stroke-width': 3 }),
    folk(930, 784, 350, SMITH, 'adva-n-smith'),
    has(state, 'chisel') ? g({}) : g({ class: 'adva-n-chisel' }, line('M982 660L1010 606', IRON_LIT, 10), line('M982 660L992 640', '#8a6440', 16), line('M988 654L1014 604', RIM, 2.5)),
    path(box(1186, 690, 190, 18) + box(1200, 708, 16, 70) + box(1346, 708, 16, 70), WOOD, { stroke: WOOD_D, 'stroke-width': 3 }),
    folk(1280, 776, 340, BELL_KEEPER, 'adva-n-bell-keeper'),
    // The track up to the pass.
    path('M1600 900V560Q1530 520 1500 440Q1480 380 1530 330L1556 340Q1520 390 1546 440Q1580 510 1600 520Z', '#cbb98e'),
    path('M1420 900Q1540 760 1500 640T1512 420L1546 430Q1530 520 1570 640T1600 900Z', '#cbb98e', { stroke: '#8d7a50', 'stroke-width': 3 }),
    path([[1480, 700, 1], [1560, 470, 0.7]].map(([x, y, k]) => ell(x!, y!, 24 * k!, 9 * k!) + ell(x!, y! - 14 * k!, 18 * k!, 8 * k!) + ell(x!, y! - 27 * k!, 12 * k!, 7 * k!)).join(''), STONE_L, { stroke: STONE_D, 'stroke-width': 3 }),
    line('M1420 900Q1540 760 1500 640T1512 420', RIM, 3),
    apprentice(520, 890, 250),
    rect(0, 0, 1600, 900, 'url(#adva-nw-vig)', { opacity: 0.35 })
  );
}

/** You, for once without the coat (it lies on the table): seen from behind, in shirt and braces. */
function withoutCoat(x: number, foot: number, h: number): SVGGElement {
  const k = h / 300;
  const X = (v: number): number => r1(x + v * k);
  const Y = (v: number): number => r1(foot - v * k);
  return g(
    { class: 'adva-n-you' },
    ellipse(x, foot + 2, 66 * k, 9 * k, SHADOW, { opacity: 0.3 }),
    path(`M${X(-26)} ${Y(0)}L${X(-30)} ${Y(126)}H${X(30)}L${X(26)} ${Y(0)}H${X(5)}L${X(0)} ${Y(92)}L${X(-5)} ${Y(0)}Z`, '#3a3d46', { stroke: '#1e2026', 'stroke-width': 2 }),
    line(`M${X(-34)} ${Y(206)}Q${X(-58)} ${Y(160)} ${X(-44)} ${Y(118)}M${X(34)} ${Y(206)}Q${X(58)} ${Y(160)} ${X(44)} ${Y(118)}`, '#d9d2bf', r1(20 * k)),
    path(`M${X(-34)} ${Y(118)}Q${X(-38)} ${Y(180)} ${X(-32)} ${Y(222)}Q${X(0)} ${Y(238)} ${X(32)} ${Y(222)}Q${X(38)} ${Y(180)} ${X(34)} ${Y(118)}Z`, '#e4dccb', { stroke: '#6a6252', 'stroke-width': 2 }),
    line(`M${X(-22)} ${Y(226)}L${X(16)} ${Y(120)}M${X(22)} ${Y(226)}L${X(-16)} ${Y(120)}`, '#6b4a30', r1(6 * k)),
    path(ell(X(-43), Y(112), 9 * k, 10 * k) + ell(X(43), Y(112), 9 * k, 10 * k), '#c99f80'),
    path(ell(x, Y(262), 26 * k, 32 * k), '#5a4636', { stroke: '#2a1f17', 'stroke-width': 2 }),
    line(`M${X(33)} ${Y(216)}Q${X(40)} ${Y(170)} ${X(35)} ${Y(122)}`, RIM, 2, { opacity: 0.6 })
  );
}

function springHut(state: S_): SVGGElement {
  const s = S['spring-hut'];
  const w = s.wall;
  const carved = isSet(state, 'reason-carved');
  const d = s.door;
  return g(
    { class: 'adva-spring-hut' },
    ...room('adva-ne', '#6a6c70', '#5a4836', 10050, true),
    // The small window with green behind it.
    rect(620, 170, 200, 170, '#241c18'),
    rect(634, 184, 172, 142, '#a9d3ea'),
    path('M634 326V280L690 240L740 274L806 230V326Z', GRASS),
    line('M720 184V326M634 255H806', '#241c18', 9),
    ellipse(740, 440, 520, 380, 'url(#adva-ne-day)'),
    // The carved wall: the rule of the pass, and below it room for one more line.
    path(box(w.x, w.y, w.w, w.h + 130), '#7a8089', { stroke: STONE_D, 'stroke-width': 5 }),
    line(carvedRule(w.x + 10, w.y - 4), '#20242b', 7),
    line(carvedRule(w.x + 10, w.y - 4), '#bfc7d0', 2, { transform: 'translate(3 3)', opacity: 0.8 }),
    g(
      { class: 'adva-n-reason', 'data-sign': carved ? (kept(state) ? 'bell' : 'wave') : 'none' },
      carved
        ? g(
            {},
            line(kept(state) ? `M${w.x + 46} ${w.y + 398}Q${w.x + 58} ${w.y + 332} ${w.x + 84} ${w.y + 328}Q${w.x + 110} ${w.y + 332} ${w.x + 122} ${w.y + 398}ZM${w.x + 84} ${w.y + 398}v14` : keepersSign('wave', w.x + 84, w.y + 366, 1.1), '#f7f1df', 7),
            line(range(4).map((i) => `M${w.x + 156} ${w.y + 330 + i * 24}` + range(5 - (i % 2)).map(() => 'q9 -8 18 0t18 0').join('')).join(''), '#f7f1df', 4.5),
            path(range(12).map((i) => ell(w.x + 60 + hash(i, 10055) * 280, w.y + 436 + hash(i, 10056) * 14, 5, 3)).join(''), '#d9d3c4')
          )
        : line(`M${w.x + 40} ${w.y + 410}H${w.x + w.w - 40}`, '#8f959d', 3, { 'stroke-dasharray': '10 14' })
    ),
    line(`M${w.x} ${w.y + w.h + 130}V${w.y}H${w.x + w.w}`, RIM, 2.5, { opacity: 0.85 }),
    // Stove and firewood.
    path(box(960, 300, 34, 260) + box(912, 540, 130, 170), '#26282c', { stroke: '#121315', 'stroke-width': 4 }),
    path(box(938, 590, 78, 50), '#0c0d0f', { stroke: IRON_LIT, 'stroke-width': 3 }),
    path(range(9).map((i) => ell(1090 + (i % 3) * 42, 790 - Math.floor(i / 3) * 34, 21, 17)).join(''), '#a8794c', { stroke: '#3e2817', 'stroke-width': 4 }),
    path(range(9).map((i) => ell(1090 + (i % 3) * 42, 790 - Math.floor(i / 3) * 34, 9, 7)).join(''), '#d3a671'),
    // The table with the coat, the rose on its collar.
    path('M560 640H900L930 680H530Z', WOOD, { stroke: WOOD_D, 'stroke-width': 4 }),
    path(box(556, 680, 24, 160) + box(880, 680, 24, 160), '#3e2c1f'),
    path('M604 664Q556 730 572 806l44 -4Q612 740 650 674ZM876 664Q922 730 908 800l-44 -2Q868 740 830 674Z', '#4c5462', { stroke: '#23262d', 'stroke-width': 4 }),
    path('M596 652L626 596H856L886 652L872 776Q740 800 610 776Z', '#5b6472', { stroke: '#23262d', 'stroke-width': 4 }),
    line('M741 640V786M600 660H880', '#3d4450', 4),
    path('M660 600Q740 560 822 600L800 648Q741 622 682 648Z', '#7b8696', { stroke: '#23262d', 'stroke-width': 4 }),
    path(rose(692, 616, 17), BRASS_LIT, { stroke: BRASS_DARK, 'stroke-width': 1.5 }),
    line('M660 600Q740 560 822 600', RIM, 3),
    // The open door: sun, meadow, and the road south.
    path(box(d.x, d.y, d.w, d.h), '#241c18'),
    path(box(d.x + 14, d.y + 14, d.w - 28, d.h - 14), '#bfe0ef'),
    path(`M${d.x + 14} ${d.y + 300}L${d.x + 90} ${d.y + 220}L${d.x + 140} ${d.y + 270}L${d.x + d.w - 14} ${d.y + 200}V${d.y + d.h}H${d.x + 14}Z`, '#8fb0a0'),
    path(`M${d.x + 14} ${d.y + 380}Q${d.x + 110} ${d.y + 330} ${d.x + d.w - 14} ${d.y + 370}V${d.y + d.h}H${d.x + 14}Z`, GRASS),
    path(`M${d.x + 60} ${d.y + d.h}Q${d.x + 150} ${d.y + 480} ${d.x + 110} ${d.y + 360}H${d.x + 126}Q${d.x + 190} ${d.y + 480} ${d.x + 180} ${d.y + d.h}Z`, '#dcc99a'),
    line(`M${d.x + 30} ${d.y + 540}q50 -40 40 -90t40 -80`, '#dff3fb', 7),
    path(flowers(14, d.x + 24, d.x + d.w - 24, d.y + 420, d.y + 540, 10057), '#f3e27a'),
    path(`M${d.x + 14} ${d.y + 14}L${d.x - 60} ${d.y + 50}V${d.y + d.h + 40}L${d.x + 14} ${d.y + d.h}Z`, '#5d4632', { stroke: '#241811', 'stroke-width': 4 }),
    path(`M${d.x - 60} ${d.y + d.h + 40}L${d.x + 14} ${d.y + d.h}H${d.x + d.w - 14}L${d.x + 120} 900H${d.x - 260}Z`, '#fff3c4', { opacity: 0.28 }),
    line(`M${d.x} ${d.y + d.h}V${d.y}H${d.x + d.w}`, RIM, 3),
    withoutCoat(330, 892, 260),
    vignette('adva-ne')
  );
}

/** Scenes of Adventure A drawn in this module (registered in `art.ts`); helpers come from `./art` and `./art-north`. */
export const ART_FINALE: Readonly<Record<string, (state: S_) => SVGGElement>> = {
  'lake-shore': lakeShore,
  'singer-rock': singerRock,
  'sled-yard': sledYard,
  'back-room': backRoom,
  'moot-hall': mootHall,
  'night-square': nightSquare,
  'night-crown': nightCrown,
  'spring-square': springSquare,
  'spring-hut': springHut
};
