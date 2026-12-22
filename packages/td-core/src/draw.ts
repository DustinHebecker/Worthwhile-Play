import { archetypeOf, type Entity, type World } from '@wp/strategy-engine';
import { drawIcon, drawTerrainMap, type TerrainColours } from '@wp/strategy-art';
import type { Placed } from './motion';
import { drawBuilding } from './buildings';
import { isDefenderKind, isStructureKind, TD_RULESET, TOWERS, type Family } from './ruleset';
import { drawPennant, drawPosed, gaitOf, poseOf } from './units';

/**
 * Canvas painting of the map (view only, floats allowed), in the look of the strategy game
 * (owner, 2026-10-31): its terrain renderer and its unit and structure pictures from
 * @wp/strategy-art. Own towers are filled in the player colour and face right; wave units are a
 * pale tint with an outline in the opponent colour and face the other way. Level and branch are
 * drawn as pips, status effects as rings, crosses, a shield hexagon and a mark diamond: nothing
 * depends on colour alone.
 */

export interface Palette {
  surface: string;
  ink: string;
  muted: string;
  own: string;
  enemy: string;
  focus: string;
  grid: string;
  /** Lines that carry meaning, such as the outlines of free build pads (`--wp-line`, at least 3:1 against the ground); absent: `muted`. */
  line?: string;
  terrain: TerrainColours & { key: string };
}

const TERRAIN_FALLBACK: Readonly<Record<string, string>> = { plain: '#e7e3d4', road: '#cfc8b4', ridge: '#c4bfb3', water: '#a9c7dd' };
const TERRAIN_FALLBACK_DARK: Readonly<Record<string, string>> = { plain: '#3a3a32', road: '#4a473d', ridge: '#5a5650', water: '#2a4356' };

export function readPalette(el: Element): Palette {
  const css = typeof getComputedStyle === 'function' ? getComputedStyle(el) : undefined;
  const v = (name: string, fallback: string): string => css?.getPropertyValue(name).trim() || fallback;
  const surface = v('--wp-surface', '#ffffff');
  const dark = isDark(surface);
  const fallback = dark ? TERRAIN_FALLBACK_DARK : TERRAIN_FALLBACK;
  const ground = Object.fromEntries(Object.keys(TERRAIN_FALLBACK).map((n) => [n, v(`--td-${n}`, fallback[n]!)]));
  return {
    surface,
    ink: v('--wp-text', '#1d1d1b'),
    muted: v('--wp-muted', '#5c5b55'),
    own: v('--wp-p1', '#24508f'),
    enemy: v('--wp-p2', '#9a3412'),
    focus: v('--wp-focus', '#b4530a'),
    grid: v('--td-grid', dark ? 'rgba(236, 235, 228, 0.14)' : 'rgba(29, 29, 27, 0.14)'),
    line: v('--wp-line', v('--wp-muted', '#5c5b55')),
    terrain: { base: (n) => ground[n] ?? ground.plain!, dark, key: Object.values(ground).join() }
  };
}

function isDark(colour: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(colour);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16));
  return r! + g! + b! < 3 * 110;
}

/** TD terrain codes → the strategy terrain they look like (a build pad is open ground). */
const LOOKS: Readonly<Record<string, string>> = { b: '.', '=': '=', '^': '^', '~': '~' };

/** The terrain of a map drawn once into `g` (the view caches it per size and theme). */
export function drawTerrain(g: CanvasRenderingContext2D, world: World, cell: number, palette: Palette): void {
  const { map } = world;
  const terrain = [...map.terrain].map((c) => LOOKS[c] ?? '.').join('');
  drawTerrainMap(g, { w: map.w, h: map.h, terrain }, cell, palette.terrain, 'profile', 'fine');
  // Cell grid, so every build pad reads as a cell.
  g.strokeStyle = palette.grid;
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 1; x < map.w; x++) {
    g.moveTo(x * cell + 0.5, 0);
    g.lineTo(x * cell + 0.5, map.h * cell);
  }
  for (let y = 1; y < map.h; y++) {
    g.moveTo(0, y * cell + 0.5);
    g.lineTo(map.w * cell, y * cell + 0.5);
  }
  g.stroke();
}

/** Strategy pictures for the tower families. */
export const TOWER_ICON: Readonly<Record<Family, string>> = {
  gun: 'tower-gun',
  artillery: 'tower-artillery',
  laser: 'tower-laser',
  support: 'tower-support',
  specialist: 'tower-emp'
};

/** Strategy pictures for the wave units, and their size (one cell = 1). */
export const ENEMY_ICON: Readonly<Record<string, readonly [string, number]>> = {
  walker: ['rifles', 0.85],
  runner: ['outrider', 0.8],
  swarm: ['rifles', 0.55],
  brute: ['warden', 0.95],
  glider: ['kite', 0.8],
  raider: ['lancer', 0.85],
  crawler: ['warden', 1.35],
  shielder: ['tracer', 0.85],
  mender: ['mast-truck', 0.85],
  // Defenders (§ 18.3), in their side's colour and with a pennant.
  picket: ['rifles', 0.75],
  'picket-shield': ['rifles', 0.8],
  medic: ['mast-truck', 0.75],
  scout: ['outrider', 0.75],
  'gun-car': ['tracer', 0.8],
  bulwark: ['warden', 0.9],
  skimmer: ['kite', 0.75],
  'mortar-team': ['howitzer', 0.85]
};

/**
 * How far a tower kind reaches (cells, from its cell's centre): its weapon's range and dead zone, or
 * an aura's radius (UX review 2026-12-22: shown as a circle when a pad or tower is aimed at).
 * `null`: it reaches nothing (production and economy buildings).
 */
export function reachOf(kind: string): { r: number; min: number } | null {
  const a = archetypeOf(TD_RULESET, kind);
  if (a?.weapon) return { r: a.weapon.range, min: a.weapon.minRange };
  if (a?.aura) return { r: a.aura.radius, min: 0 };
  return null;
}

export interface Frame {
  world: World;
  /**
   * Where to draw a moving unit (cells, fractional) and how far through its step it is (0..1),
   * e.g. from `Motion`; absent: on its cell.
   */
  place?: ((e: Entity) => Placed) | undefined;
  /** Beams fired in the last tick: shooter id → target id (drawn between where both are drawn). */
  beams: readonly (readonly [number, number])[];
  /** Units hit in the last tick (a short flash). */
  hits?: ReadonlySet<number>;
  /** Shells that landed in the last tick. */
  blasts: readonly (readonly [number, number, number])[];
  selected: { x: number; y: number } | null;
  /** Road entries (spawn cells) and the cores at the ends of the roads, with their side. */
  entries: readonly (readonly [number, number])[];
  goals: readonly { readonly x: number; readonly y: number; readonly side: number }[];
  /** The side whose pieces are drawn as own (filled, facing right); default 0. */
  viewer?: number;
  /** Two-side maps: the row between the halves (drawn as a dashed line along its middle). */
  split?: number;
  /**
   * Wave units belong to an outside force (hybrid External modes): all of them are drawn alike, as
   * the opponent's would be but in ink, whichever side they count for.
   */
  neutralUnits?: boolean;
  hpMax: (kind: string) => number;
  splashOf: (kind: string) => number;
  /** Free build pads, outlined so they read as places to build (UX review 2026-12-22). */
  pads?: readonly (readonly [number, number])[];
  /** A reach to show: a circle of `r` cells around the cell (and the dead zone `min`, dashed). */
  range?: { readonly x: number; readonly y: number; readonly r: number; readonly min: number } | null;
  /** The roads the next wave will take, before it starts: a dashed line with an arrow at the end. */
  routes?: readonly { readonly points: readonly (readonly [number, number])[]; readonly air: boolean }[];
}

const TAU = Math.PI * 2;
const has = (e: Entity, kind: 'slowed' | 'disabled' | 'marked'): boolean => e.status.some((s) => s.kind === kind && s.ticks > 0);

/** Draws one frame; `terrain` is the cached terrain layer (or null to draw plain cells). */
export function drawFrame(g: CanvasRenderingContext2D, width: number, palette: Palette, f: Frame, terrain: CanvasImageSource | null): void {
  const { map } = f.world;
  const cell = width / map.w;
  g.clearRect(0, 0, width, cell * map.h);
  if (terrain) g.drawImage(terrain, 0, 0, width, cell * map.h);
  const k = cell / 44;
  const own = { own: true, colour: palette.own, surface: palette.surface, view: 'profile' as const };
  const foe = { own: false, colour: palette.enemy, surface: palette.surface, view: 'profile' as const };

  // Free build pads: a thin inset frame in the meaning line colour, so every place to build reads at a glance.
  if (f.pads?.length) {
    g.strokeStyle = palette.line ?? palette.muted;
    g.lineWidth = Math.max(1.5, cell * 0.03);
    const inset = cell * 0.12;
    for (const [x, y] of f.pads) g.strokeRect(x * cell + inset, y * cell + inset, cell - 2 * inset, cell - 2 * inset);
  }
  // The next wave's roads: a dashed line along the waypoints, an arrowhead where it ends; air routes dotted.
  if (f.routes?.length) {
    g.strokeStyle = palette.enemy;
    g.lineWidth = Math.max(2, cell * 0.07);
    for (const route of f.routes) {
      const pts = route.points.map(([x, y]) => [(x + 0.5) * cell, (y + 0.5) * cell] as const);
      if (pts.length < 2) continue;
      g.setLineDash(route.air ? [2, cell * 0.12] : [cell * 0.22, cell * 0.12]);
      g.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      g.stroke();
      g.setLineDash([]);
      const [ax, ay] = pts.at(-2)!;
      const [bx, by] = pts.at(-1)!;
      const a = Math.atan2(by - ay, bx - ax);
      const head = cell * 0.3;
      g.beginPath();
      g.moveTo(bx - Math.cos(a - 0.5) * head, by - Math.sin(a - 0.5) * head);
      g.lineTo(bx, by);
      g.lineTo(bx - Math.cos(a + 0.5) * head, by - Math.sin(a + 0.5) * head);
      g.stroke();
    }
  }

  const viewer = f.viewer ?? 0;
  const styleOf = (side: number) => (side === viewer ? own : foe);
  const colourOf = (side: number) => (side === viewer ? palette.own : palette.enemy);
  if (f.split !== undefined) {
    g.strokeStyle = palette.ink;
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(0, (f.split + 0.5) * cell);
    g.lineTo(width, (f.split + 0.5) * cell);
    g.stroke();
    g.setLineDash([]);
  }
  // Entry: a chevron into the road. Each core: its side's Command Post.
  g.strokeStyle = palette.ink;
  g.lineWidth = Math.max(2, cell * 0.05);
  for (const [x, y] of f.entries) {
    const cx = (x + 0.5) * cell;
    const cy = (y + 0.5) * cell;
    g.beginPath();
    g.moveTo(cx - cell * 0.22, cy - cell * 0.12);
    g.lineTo(cx, cy + cell * 0.1);
    g.lineTo(cx + cell * 0.22, cy - cell * 0.12);
    g.stroke();
  }
  for (const goal of f.goals) {
    if (drawIcon(g, 'command-post', goal.x * cell, goal.y * cell, k, styleOf(goal.side))) continue;
    for (const r of [0.36, 0.22]) {
      g.beginPath();
      g.arc((goal.x + 0.5) * cell, (goal.y + 0.5) * cell, cell * r, 0, TAU);
      g.stroke();
    }
  }

  const placeOf = (e: Entity): Placed => f.place?.(e) ?? { x: e.x, y: e.y, progress: 1, dx: 0, dy: 0 };
  const pos = (e: Entity): [number, number] => {
    const p = placeOf(e);
    return [(p.x + 0.5) * cell, (p.y + 0.5) * cell];
  };
  const byId = new Map(f.world.entities.map((e) => [e.id, e]));

  // Incoming shells: a dashed ring on the landing cell, as large as the blast.
  g.strokeStyle = palette.ink;
  g.lineWidth = 1.5;
  g.setLineDash([3, 3]);
  for (const p of f.world.projectiles) {
    g.beginPath();
    g.arc((p.x + 0.5) * cell, (p.y + 0.5) * cell, Math.max(3, cell * (0.2 + f.splashOf(p.kind))), 0, TAU);
    g.stroke();
  }
  g.setLineDash([]);

  // Towers.
  for (const e of f.world.entities) {
    const def = Object.hasOwn(TOWERS, e.kind) ? TOWERS[e.kind] : undefined;
    if (!def) continue;
    const [cx, cy] = pos(e);
    if (!drawIcon(g, TOWER_ICON[def.family], cx - cell / 2, cy - cell / 2, k, styleOf(e.side))) fallbackShape(g, cx, cy, cell * 0.3, colourOf(e.side), palette.surface);
    // Level pips along the bottom edge: filled dots for branch A, hollow dots for B, squares for C,
    // each on a halo of the surface colour so it stands out from the picture below.
    g.lineWidth = 2;
    for (let i = 0; i < def.level; i++) {
      const px = cx - cell * 0.2 + i * cell * 0.2;
      const py = cy + cell * 0.36;
      const shape = (r: number): void => {
        g.beginPath();
        if (def.branch === 'c') g.rect(px - r, py - r, 2 * r, 2 * r);
        else g.arc(px, py, r, 0, TAU);
      };
      g.fillStyle = palette.surface;
      shape(cell * 0.11);
      g.fill();
      g.fillStyle = colourOf(e.side);
      g.strokeStyle = colourOf(e.side);
      shape(cell * 0.075);
      if (def.branch === 'b') g.stroke();
      else g.fill();
    }
    const max = f.hpMax(e.kind);
    if (e.hp < max) bar(g, cx, cy - cell * 0.44, cell * 0.6, e.hp / max, colourOf(e.side), palette.muted);
  }

  // Economy and production structures (hybrid): their own picture, no pips.
  for (const e of f.world.entities) {
    if (!isStructureKind(e.kind)) continue;
    const [cx, cy] = pos(e);
    const drawn = drawBuilding(g, e.kind, cx, cy, cell * 0.92, { colour: colourOf(e.side), ink: palette.ink, surface: palette.surface }) || drawIcon(g, e.kind, cx - cell / 2, cy - cell / 2, k, styleOf(e.side));
    if (!drawn) fallbackShape(g, cx, cy, cell * 0.25, colourOf(e.side), palette.surface);
    const max = f.hpMax(e.kind);
    if (e.hp < max) bar(g, cx, cy - cell * 0.44, cell * 0.6, e.hp / max, colourOf(e.side), palette.muted);
  }

  // Beams.
  g.lineWidth = Math.max(2, cell * 0.05);
  g.strokeStyle = palette.focus;
  for (const [from, to] of f.beams) {
    const a = byId.get(from);
    const b = byId.get(to);
    if (!a || !b) continue;
    const [sx, sy] = pos(a);
    const [tx, ty] = pos(b);
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(tx, ty);
    g.stroke();
  }

  // Wave units.
  const outside = { own: false, colour: palette.ink, surface: palette.surface, view: 'profile' as const };
  // An outside force is drawn in ink; defenders (§ 18.3) always in their side's colour, with a pennant.
  const unitStyle = (side: number, kind: string) => (f.neutralUnits && !isDefenderKind(kind) ? outside : styleOf(side));
  const unitColour = (side: number, kind: string) => (f.neutralUnits && !isDefenderKind(kind) ? palette.ink : colourOf(side));
  for (const e of f.world.entities) {
    if (Object.hasOwn(TOWERS, e.kind) || isStructureKind(e.kind)) continue;
    const [cx, cy] = pos(e);
    // The strategy picture, posed by its gait while it moves (standing in reduced motion: then
    // nothing glides either), facing the way it goes.
    const placed = placeOf(e);
    const { progress } = placed;
    const [icon, size] = ENEMY_ICON[e.kind] ?? ['rifles', 0.8];
    const s = cell * size;
    const style = unitStyle(e.side, e.kind);
    const facing: 1 | -1 = placed.dx < 0 ? -1 : placed.dx > 0 ? 1 : style.own ? 1 : -1;
    if (!drawPosed(g, icon, cx, cy, s, style, facing, poseOf(gaitOf(icon), progress < 1 ? progress : null))) {
      g.beginPath();
      g.arc(cx, cy, s * 0.3, 0, TAU);
      g.fillStyle = unitColour(e.side, e.kind);
      g.fill();
    }
    if (isDefenderKind(e.kind)) drawPennant(g, cx, cy - s / 2, s, facing, unitColour(e.side, e.kind), palette.ink);
    // A holding defender (§ 18.3) stands on a bar across the road: the hold line, readable without colour.
    if (isDefenderKind(e.kind) && e.order.type === 'hold') {
      g.strokeStyle = palette.ink;
      g.lineWidth = Math.max(2, cell * 0.06);
      g.beginPath();
      g.moveTo(cx - s * 0.42, cy + s * 0.5);
      g.lineTo(cx + s * 0.42, cy + s * 0.5);
      g.stroke();
    }
    if (e.kind === 'crawler') {
      g.strokeStyle = unitColour(e.side, e.kind);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, s * 0.55, 0, TAU);
      g.stroke();
    }
    if (has(e, 'slowed')) {
      g.setLineDash([2, 3]);
      g.strokeStyle = palette.ink;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(cx, cy, cell * 0.42, 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
    if ((e.shield ?? 0) > 0) {
      // Shield: a hexagon around the unit, as long as any shield is left.
      g.strokeStyle = unitColour(e.side, e.kind);
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i * TAU) / 6 + Math.PI / 6;
        const hx = cx + Math.cos(a) * cell * 0.46;
        const hy = cy + Math.sin(a) * cell * 0.46;
        if (i === 0) g.moveTo(hx, hy);
        else g.lineTo(hx, hy);
      }
      g.stroke();
    }
    if (has(e, 'marked')) {
      // Mark: a small diamond at the top right.
      const mx = cx + cell * 0.3;
      const my = cy - cell * 0.3;
      const d = cell * 0.09;
      g.fillStyle = palette.ink;
      g.beginPath();
      g.moveTo(mx, my - d);
      g.lineTo(mx + d, my);
      g.lineTo(mx, my + d);
      g.lineTo(mx - d, my);
      g.closePath();
      g.fill();
    }
    if (has(e, 'disabled')) {
      g.strokeStyle = palette.ink;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx - cell * 0.3, cy - cell * 0.3);
      g.lineTo(cx + cell * 0.3, cy + cell * 0.3);
      g.moveTo(cx + cell * 0.3, cy - cell * 0.3);
      g.lineTo(cx - cell * 0.3, cy + cell * 0.3);
      g.stroke();
    }
    if (f.hits?.has(e.id)) {
      // Hit: a short spark of four strokes around the unit.
      g.strokeStyle = palette.focus;
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4 + Math.PI / 4;
        g.moveTo(cx + Math.cos(a) * s * 0.35, cy + Math.sin(a) * s * 0.35);
        g.lineTo(cx + Math.cos(a) * s * 0.55, cy + Math.sin(a) * s * 0.55);
      }
      g.stroke();
    }
    const max = f.hpMax(e.kind);
    if (e.hp < max) bar(g, cx, cy - s * 0.5, cell * 0.5, e.hp / max, unitColour(e.side, e.kind), palette.muted);
  }

  // Blasts.
  g.strokeStyle = palette.ink;
  g.lineWidth = 2;
  for (const [x, y] of f.blasts) {
    g.beginPath();
    g.arc((x + 0.5) * cell, (y + 0.5) * cell, cell * 0.35, 0, TAU);
    g.stroke();
  }
  if (f.selected) {
    g.strokeStyle = palette.focus;
    g.lineWidth = 3;
    g.strokeRect(f.selected.x * cell + 2, f.selected.y * cell + 2, cell - 4, cell - 4);
  }
  // Reach: a solid circle (the cells whose centres it covers are in reach), the dead zone dashed.
  if (f.range && f.range.r > 0) {
    const cx = (f.range.x + 0.5) * cell;
    const cy = (f.range.y + 0.5) * cell;
    g.strokeStyle = palette.focus;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, f.range.r * cell, 0, TAU);
    g.stroke();
    if (f.range.min > 0) {
      g.setLineDash([4, 4]);
      g.beginPath();
      g.arc(cx, cy, f.range.min * cell, 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
  }
}

function fallbackShape(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string, edge: string): void {
  g.beginPath();
  g.rect(cx - r, cy - r, 2 * r, 2 * r);
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = edge;
  g.stroke();
}

function bar(g: CanvasRenderingContext2D, cx: number, y: number, w: number, share: number, fill: string, frame: string): void {
  g.fillStyle = frame;
  g.fillRect(cx - w / 2, y - 2, w, 4);
  g.fillStyle = fill;
  g.fillRect(cx - w / 2, y - 2, w * Math.max(0, Math.min(1, share)), 4);
}
