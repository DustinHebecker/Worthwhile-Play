import { describe, expect, it } from 'vitest';
import { shortcutKey } from '../src/dom';

describe('shortcutKey', () => {
  it('returns a typed Latin letter in lower case (the layout decides: AZERTY "a" sits on KeyQ)', () => {
    expect(shortcutKey({ key: 'u', code: 'KeyU' })).toBe('u');
    expect(shortcutKey({ key: 'U', code: 'KeyU' })).toBe('u');
    expect(shortcutKey({ key: 'a', code: 'KeyQ' })).toBe('a');
  });
  it('falls back to the physical key when the layout types a non-Latin letter', () => {
    expect(shortcutKey({ key: 'г', code: 'KeyU' })).toBe('u');
    expect(shortcutKey({ key: 'ش', code: 'KeyA' })).toBe('a');
    expect(shortcutKey({ key: 'ㅕ', code: 'KeyU' })).toBe('u');
  });
  it('leaves named keys, digits and symbols alone', () => {
    expect(shortcutKey({ key: 'Enter', code: 'Enter' })).toBe('Enter');
    expect(shortcutKey({ key: 'Escape', code: 'Escape' })).toBe('Escape');
    expect(shortcutKey({ key: '1', code: 'Digit1' })).toBe('1');
    expect(shortcutKey({ key: ' ', code: 'Space' })).toBe(' ');
    expect(shortcutKey({ key: 'ArrowUp', code: 'ArrowUp' })).toBe('ArrowUp');
  });
});
