// node --test scripts/mutation-targets.test.mjs (run by the mutation workflow's plan job)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { coveredFiles, cutRange, isCovered, lineTargets, mergeRanges, parseUnifiedDiff, roundRobin, sample, shareOut } from './mutation-targets.mjs';

const script = fileURLToPath(new URL('./mutation-targets.mjs', import.meta.url));
const run = (args, input) => execFileSync(process.execPath, [script, ...args], { input, encoding: 'utf8' });

const diff = [
  'diff --git a/packages/games/chess/src/rules.ts b/packages/games/chess/src/rules.ts',
  'index 1111111..2222222 100644',
  '--- a/packages/games/chess/src/rules.ts',
  '+++ b/packages/games/chess/src/rules.ts',
  '@@ -10 +10 @@ export function a() {',
  '-  return 1;',
  '+  return 2;',
  '@@ -20,0 +21,2 @@ export function b() {',
  '+++ looks like a header but is content',
  '+@@ -1 +1 @@ also content',
  '@@ -40,3 +42,0 @@ export function c() {',
  '-  gone();',
  '-  gone();',
  '-  gone();',
  '@@ -60 +60 @@',
  '-  old',
  '+  new',
  '\\ No newline at end of file',
  'diff --git a/packages/games/chess/src/view.ts b/packages/games/chess/src/view.ts',
  '--- a/packages/games/chess/src/view.ts',
  '+++ b/packages/games/chess/src/view.ts',
  '@@ -1 +1 @@',
  '-a',
  '+b',
  'diff --git a/packages/game-core/src/new.ts b/packages/game-core/src/new.ts',
  'new file mode 100644',
  '--- /dev/null',
  '+++ b/packages/game-core/src/new.ts',
  '@@ -0,0 +1,3 @@',
  '+x',
  '+y',
  '+z',
  'diff --git a/packages/game-core/src/old.ts b/packages/game-core/src/old.ts',
  'deleted file mode 100644',
  '--- a/packages/game-core/src/old.ts',
  '+++ /dev/null',
  '@@ -1,2 +0,0 @@',
  '-x',
  '-y',
  ''
].join('\n');

test('covered files follow stryker.config.json', () => {
  assert.equal(isCovered('packages/games/chess/src/rules.ts'), true);
  assert.equal(isCovered('packages/games/chess/src/view.ts'), false);
  assert.equal(isCovered('packages/strategy-engine/src/types.ts'), false);
  assert.deepEqual(coveredFiles(['b/x.ts', ' packages/game-core/src/rng.ts ', 'packages/game-core/src/rng.ts']), ['packages/game-core/src/rng.ts']);
});

test('parses added and changed lines, skipping pure deletions and deleted files', () => {
  const ranges = parseUnifiedDiff(diff);
  assert.deepEqual([...ranges.keys()], ['packages/games/chess/src/rules.ts', 'packages/games/chess/src/view.ts', 'packages/game-core/src/new.ts']);
  assert.deepEqual(ranges.get('packages/games/chess/src/rules.ts'), [[10, 10], [21, 22], [60, 60]]);
  assert.deepEqual(ranges.get('packages/game-core/src/new.ts'), [[1, 3]]);
});

test('merges nearby ranges and widens them by the context, clamped to the file', () => {
  assert.deepEqual(mergeRanges([[30, 31], [10, 12], [18, 20]], { gap: 5, context: 2 }), [[8, 22], [28, 33]]);
  assert.deepEqual(mergeRanges([[1, 1], [7, 7]], { gap: 5, context: 2, lineCount: 8 }), [[1, 8]]);
  assert.deepEqual(mergeRanges([[1, 1], [8, 8]], { gap: 5, context: 2, lineCount: 9 }), [[1, 3], [6, 9]]);
  assert.deepEqual(mergeRanges([]), []);
});

test('one Stryker mutate entry per covered file', () => {
  assert.deepEqual(lineTargets(diff, { lineCount: () => 61 }), [
    'packages/game-core/src/new.ts:1-5',
    'packages/games/chess/src/rules.ts:8-12,packages/games/chess/src/rules.ts:19-24,packages/games/chess/src/rules.ts:58-61'
  ]);
});

test('rotating sample covers every file exactly once per cycle', () => {
  const files = Array.from({ length: 19 }, (_, i) => `f${String(i).padStart(2, '0')}`);
  const seen = Array.from({ length: 8 }, (_, w) => sample(files, w + 40, 8)).flat();
  assert.deepEqual([...seen].sort(), files);
  assert.deepEqual(sample(files, 9, 8), ['f01', 'f09', 'f17']);
});

test('round-robin groups', () => {
  assert.deepEqual(roundRobin(['a', 'b', 'c', 'd', 'e'], 3), ['a,d', 'b,e', 'c']);
  assert.deepEqual(roundRobin(['a'], 3), ['a']);
});

test('many changed lines are shared out to several jobs, in order and uncut', () => {
  assert.deepEqual(shareOut([[1, 10], [20, 29]], 20), [[[1, 10], [20, 29]]]);
  assert.deepEqual(shareOut([[1, 10], [20, 29], [40, 49], [60, 69]], 20), [[[1, 10], [20, 29]], [[40, 49], [60, 69]]]);
  // One long range stays whole, and no job is left empty.
  assert.deepEqual(shareOut([[1, 300]], 100), [[[1, 300]]]);
  assert.deepEqual(shareOut([], 100), []);
  for (let n = 1; n < 60; n++) {
    const ranges = Array.from({ length: n }, (_, i) => [i * 100 + 1, i * 100 + 1 + ((i * 37) % 45)]);
    const jobs = shareOut(ranges, 120);
    assert.deepEqual(jobs.flat(), ranges);
    // At most half a range too many at either end.
    for (const job of jobs) assert.ok(job.reduce((sum, [s, e]) => sum + e - s + 1, 0) <= 120 + 45);
  }
  assert.equal(lineTargets(diff, { lineCount: () => 60, perJob: 8 }).length, 3);
});

test('a long range is cut where declarations begin, and a long function stays whole', () => {
  const text = ['/** a */', 'const a = () => {', ...Array(40).fill('  x;'), '};', '', '/** b */', 'export function b() {', ...Array(50).fill('  y;'), '}', '', 'const c = 1;', 'const d = 2;'];
  // `b` begins with its comment in line 45.
  assert.deepEqual(cutRange([1, text.length], text, 60), [[1, 44], [45, text.length]]);
  assert.deepEqual(cutRange([1, text.length], text, 200), [[1, text.length]]);
  assert.deepEqual(cutRange([3, 42], text, 10), [[3, 42]]);
  const all = cutRange([1, text.length], text, 5);
  assert.deepEqual(all.flatMap(([s, e]) => Array.from({ length: e - s + 1 }, (_, i) => s + i)), text.map((_, i) => i + 1));
});

test('command line', () => {
  assert.equal(run(['packages/game-core/src/rng.ts', 'README.md']), 'packages/game-core/src/rng.ts');
  assert.deepEqual(JSON.parse(run(['--json', '--groups', '2'], 'packages/game-core/src/a.ts\npackages/game-core/src/b.ts\npackages/game-core/src/c.ts\n')), [
    'packages/game-core/src/a.ts,packages/game-core/src/c.ts',
    'packages/game-core/src/b.ts'
  ]);
  assert.deepEqual(JSON.parse(run(['--json', '--sample', '1', '--every', '2'], 'packages/game-core/src/a.ts\npackages/game-core/src/b.ts\npackages/game-core/src/c.ts\n')), ['packages/game-core/src/b.ts']);
  const lines = JSON.parse(run(['--lines', '--json'], diff));
  assert.equal(lines.length, 2);
  assert.match(lines[1], /^packages\/games\/chess\/src\/rules\.ts:8-12,packages\/games\/chess\/src\/rules\.ts:19-24,packages\/games\/chess\/src\/rules\.ts:58-62$/);
  assert.deepEqual(JSON.parse(run(['--lines', '--json'], '')), []);
});
