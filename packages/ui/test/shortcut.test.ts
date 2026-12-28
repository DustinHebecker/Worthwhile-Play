import { describe, expect, it } from 'vitest';
import { shortcutKey, steeringKey } from '../src/dom';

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

describe('steeringKey', () => {
  it('works on layouts without Latin letters and with an input method, and follows the label on Latin ones', () => {
    // Russian, Arabic and Korean W; a Japanese input method; French AZERTY, where the W label sits on another key.
    for (const key of ['ц', 'Ц', 'ص', 'ㅈ', 'Process']) expect(steeringKey({ key, code: 'KeyW' })).toBe('w');
    expect(steeringKey({ key: 'w', code: 'KeyZ' })).toBe('w');
    expect(steeringKey({ key: 'z', code: 'KeyW' })).toBe('z');
    expect(steeringKey({ key: 'P', code: 'KeyP' })).toBe('p');
    for (const key of ['ArrowUp', ' ', 'Escape', 'Enter']) expect(steeringKey({ key, code: key === ' ' ? 'Space' : key })).toBe(key);
    expect(steeringKey({ key: 'Process', code: 'Space' })).toBe('Process');
  });
});
