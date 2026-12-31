import { SUPPORTED_LOCALES } from '@wp/localization';
import { describe, expect, it } from 'vitest';
import { defaultsFor } from '../src/defaults';
import { cleanOptions } from '../src/rules';

describe('the usual cards of a language', () => {
  it('make a game that two can play', () => {
    for (const locale of SUPPORTED_LOCALES) expect(cleanOptions({}, 2, defaultsFor(locale))).toEqual(defaultsFor(locale));
    expect(defaultsFor('de')).toMatchObject({ signs: 'mau', deck: 32 });
    expect(defaultsFor('en')).toMatchObject({ signs: 'eights', deck: 52 });
  });
});
