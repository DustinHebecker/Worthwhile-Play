// @vitest-environment jsdom
import { MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createRider } from '../src/gfx/rider';
import { mountainOf } from '../src/mountains';
import { at, away } from './run';

const m = mountainOf('lights');
const body = at(away({ help: 'free' }), 100, 0, { v: [12, 0, -3] }).body;
const pose = { pace: 0, tumbling: false, seconds: 1, calm: false, dt: 1 / 60 };

describe('the others in the picture', () => {
  const rider = createRider(m, { figure: 'odo', gear: 'board', name: 'Odo' }, 0xffffff, () => new MeshBasicMaterial(), (x) => x);
  const own = new Vector3(100, body.p[2], -body.p[1]);
  const eye = own.clone().add(new Vector3(-7, 2.7, 0));
  /** Drawn at this place, m ahead of the player and beside: is it seen, and its name? */
  const seen = (ahead: number, side: number) => {
    const y = body.p[1] + side;
    const b = { ...body, p: [100 + ahead, y, m.height(100 + ahead, y)] as const };
    rider.pose(b, b, 1, pose);
    rider.group.visible = true;
    rider.see(eye, own);
    return { figure: rider.group.visible, name: rider.group.children.at(-1)!.visible };
  };
  it('are there with their names in front, without beside and behind', () => {
    expect(seen(12, 0)).toEqual({ figure: true, name: true });
    expect(seen(0, 3)).toEqual({ figure: true, name: false });
    expect(seen(-1.5, 3)).toEqual({ figure: true, name: false });
  });
  it('never stand between the eye and the player, and do not flicker at the border', () => {
    expect(seen(-1.5, 0).figure).toBe(false);
    // Hidden already, it stays so a little further out …
    expect(seen(-1.5, 1.5).figure).toBe(false);
    expect(seen(-1.5, 3).figure).toBe(true);
    // … where it would still be seen coming from outside.
    expect(seen(-1.5, 1.5).figure).toBe(true);
    expect(seen(-5, 2).figure).toBe(false);
  });
});
