// @vitest-environment jsdom
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { compile, initialState } from '@wp/adventure-engine';
import { prologueArt } from '../src/art';
import { ADVENTURE_A } from '../src/structure';
const Q = '/tmp/claude-0/-home-user-Worthwhile-Play/15ec67b4-8bd9-59e9-8b24-286c9bf10305/scratchpad/art-preview/late-c/';
it('renders', () => {
  const c = compile(ADVENTURE_A);
  const s0 = initialState(c, 1);
  const f = (flags: Record<string, number>, items: string[] = [], used: string[] = []) => ({ ...s0, items, used, flags: { ...s0.flags, ...flags } });
  const variants: Record<string, [string, typeof s0][]> = {
    'heart-core': [['initial', f({})], ['heard', f({ 'heard-venn': 1 })], ['taken', f({ 'heard-venn': 1 }, ['charter'])]],
    homecoming: [['closed', f({ choice: 1 }, ['charter'])], ['opened', f({ choice: 2 }, ['charter'])], ['closed-given', f({ choice: 1 }, [], ['charter'])], ['opened-given', f({ choice: 2 }, [], ['charter'])]]
  };
  const ids = (process.env.SCENES || 'heart-core,homecoming').split(',');
  for (const id of ids) for (const [n, st] of variants[id] ?? []) {
    const el = prologueArt.render(c.scenes.get(id)!, st);
    const ids2 = [...el.querySelectorAll('[id]')].map((e) => e.id);
    if (new Set(ids2).size !== ids2.length) throw new Error('dup ids ' + id);
    writeFileSync(Q + 'count-' + id + '-' + n + '.txt', String(el.querySelectorAll('*').length));
    writeFileSync(Q + id + '-' + n + '.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">' + el.outerHTML + '</svg>');
  }
});
