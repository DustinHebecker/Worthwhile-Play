// @vitest-environment jsdom
import { runGameContract } from '@wp/testing';
import { expect, it } from 'vitest';
import game from '../src/index';
import { ROW_LENGTHS_OK } from '../src/messages';

it('has as many texts as keys in every row', () => expect(ROW_LENGTHS_OK).toBe(true));

runGameContract(game, {
  interact: (root) => {
    const press = (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)?.click();
    press('add-player');
    press('deal');
    press('i-am');
    root.querySelector<HTMLElement>('.wp-hand-card')?.click();
    press('lay');
    press('as-7');
    press('doubt');
    press('doubter-2');
  }
});
