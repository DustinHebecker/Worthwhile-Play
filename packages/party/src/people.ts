/** The people around one device (pure). Names are typed by them, stay on the device and are read back as untrusted data. */
export const NAME_LENGTH = 16;

/** Control signs, and those that turn the direction of the text around a name; joiners stay, some scripts need them. */
const UNSEEN = /[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff\s]+/gu;
/** One typed name as it is kept: single spaces, no control signs, at most `NAME_LENGTH` signs as people count them. */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const text = raw.slice(0, 400).normalize('NFC').replace(UNSEEN, ' ').trim();
  return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].slice(0, NAME_LENGTH).map((s) => s.segment).join('').trim();
}

/**
 * The seats of a game: between `min` and `max`, empty ones filled by `fallback(seat)` ("Player 2"), and equal names told
 * apart by a number, because everybody must know who is meant when the device is handed on.
 */
export function seatNames(raw: unknown, min: number, max: number, fallback: (seat: number) => string): string[] {
  const given = (Array.isArray(raw) ? raw : []).slice(0, max).map(cleanName);
  while (given.length < min) given.push('');
  const taken = new Set<string>();
  return given.map((name, i) => {
    const wanted = name || fallback(i + 1);
    let free = wanted;
    for (let n = 2; taken.has(free.toLocaleLowerCase()); n++) free = `${wanted} ${n}`;
    taken.add(free.toLocaleLowerCase());
    return free;
  });
}

/** Are these names of a save? For `isValidState`; never throws. */
export const areNames = (v: unknown, min: number, max: number): v is string[] =>
  Array.isArray(v) && v.length >= min && v.length <= max && v.every((n) => typeof n === 'string' && n.length > 0 && n.length <= 200) && new Set(v).size === v.length;
