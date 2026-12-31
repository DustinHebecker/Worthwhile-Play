import type { Figure, Kind } from '../rules';
import { COMMON } from './catalogue';

const known = new Map(COMMON.map((c) => [c.id, c]));

/**
 * One language's figures. A line is `id|name|hint`; the hint may be missing. A line `# history` or `# tales` starts the
 * language's own figures of that kind, where `+` before the id marks an easy one. Throws on a mistake (content tests load
 * every language).
 */
export function parseFigures(text: string): Figure[] {
  let own: Kind | null = null;
  return text.trim().split('\n').flatMap((line): Figure[] => {
    if (line.startsWith('# ')) {
      own = line.slice(2) as Kind;
      return [];
    }
    const [mark = '', name = '', hint = ''] = line.split('|');
    const id = mark.replace('+', '');
    const common = known.get(id);
    if (!name || (own ? !!common : !common)) throw new Error(`who-am-i content: "${line}"`);
    return [{ id, name, hint, kind: own ?? (common as Figure).kind, easy: own ? mark.startsWith('+') : (common as Figure).easy }];
  });
}
