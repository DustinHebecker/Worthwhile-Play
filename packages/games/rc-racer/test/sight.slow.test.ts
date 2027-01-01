/**
 * Owner, 2026-12-28: "Das Parkhaus ist grundlegend gut, aber einige Hindernisse kommen nach Kurven wo man eigentlich kaum darauf
 * reagieren kann. Der Spieler sollte immer die möglichkeit haben mit normalen Reflexen auf Hindernisse zu reagieren."
 * Drives every way of every track and looks through the game's camera: minutes, so a slow suite (ADR 0021).
 */
import { describe, expect, it } from 'vitest';
import { RACE_TRACK_IDS, environmentOf, trackById } from '../src/rules';
import { blindsOf, lapOf, meetings } from './sight';

/** To notice something unexpected takes most people up to 0.7 s; a third of a second more is enough to steer a metre aside or to brake. */
const REFLEX = 1.05;
const [WIDE, TALL] = [844 / 390, 390 / 844];
/** Moments of its round each moving thing is tried at. */
const MOMENTS = 16;

describe('what stands or moves in the way', () => {
  it.each(RACE_TRACK_IDS)('%s: can be seen in time, on the road and on every other way', (id) => {
    const env = environmentOf(id);
    const place = blindsOf(env);
    const track = trackById(id);
    const solid = track.obstacles.length + track.movers.filter((m) => !m.soft).length;
    for (let way = 0; way <= track.ways.length; way++) {
      const met = meetings(env, lapOf(id, 'chase', WIDE, way || undefined), place, WIDE, way || undefined, MOMENTS);
      if (!way && solid) expect(met.length).toBeGreaterThan(0);
      for (const m of met) expect(m.sight, `way ${way}: ${m.what} at ${m.x.toFixed(1)}, ${m.y.toFixed(1)}`).toBeGreaterThanOrEqual(REFLEX);
    }
  }, 120_000);

  it('car-park-5: also on an upright phone', () => {
    const env = environmentOf('car-park-5');
    const met = meetings(env, lapOf('car-park-5', 'chase', TALL), blindsOf(env), TALL, undefined, MOMENTS);
    expect(met.length).toBeGreaterThan(5);
    for (const m of met) expect(m.sight, `${m.what} at ${m.x.toFixed(1)}, ${m.y.toFixed(1)}`).toBeGreaterThanOrEqual(REFLEX);
  }, 120_000);
});
