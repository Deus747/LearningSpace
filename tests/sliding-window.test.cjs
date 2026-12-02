const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/sliding-window.js');
const {maxWindowSum, longestUnique, minWindow} = Lab.lessons.slidingWindow;

test('fixed windows slide by subtracting the old left value', () => {
  const result = maxWindowSum([2, 1, 5, 1, 3, 2], 3);
  assert.equal(result.best, 9);
  assert.equal(result.bestStart, 2);
  assert.equal(result.bestEnd, 4);
  assert.deepEqual(result.windows, [
    {start: 0, end: 2, sum: 8},
    {start: 1, end: 3, sum: 7},
    {start: 2, end: 4, sum: 9},
    {start: 3, end: 5, sum: 6}
  ]);
});

test('fixed windows handle k equal to n and k equal to 1', () => {
  assert.deepEqual(maxWindowSum([4, -2, 7], 3).windows, [{start: 0, end: 2, sum: 9}]);
  const single = maxWindowSum([4, -2, 7], 1);
  assert.equal(single.best, 7);
  assert.equal(single.bestStart, 2);
  assert.deepEqual(single.windows.map(window => window.sum), [4, -2, 7]);
  assert.throws(() => maxWindowSum([1, 2], 3), /exceed/);
  assert.throws(() => maxWindowSum([1, 2], 0), /positive/);
  assert.throws(() => maxWindowSum([1, 2], 1.5), /integer/);
});

test('longest unique substring follows the exact left jumps', () => {
  const result = longestUnique('abcabcbb');
  assert.equal(result.best, 3);
  assert.equal(result.start, 0);
  assert.equal(result.end, 2);
  assert.deepEqual(
    result.steps.map(step => [step.right, step.left, step.duplicateAt, step.length]),
    [
      [0, 0, null, 1],
      [1, 0, null, 2],
      [2, 0, null, 3],
      [3, 1, 0, 3],
      [4, 2, 1, 3],
      [5, 3, 2, 3],
      [6, 5, 4, 2],
      [7, 7, 6, 1]
    ]
  );
  assert.deepEqual(
    result.steps.map(step => step.window),
    ['a', 'ab', 'abc', 'bca', 'cab', 'abc', 'cb', 'b']
  );
});

test('an earlier duplicate left of the window does not move the left pointer', () => {
  const result = longestUnique('abba');
  assert.equal(result.best, 2);
  assert.deepEqual(result.steps.map(step => [step.right, step.left, step.duplicateAt]), [
    [0, 0, null],
    [1, 0, null],
    [2, 2, 1],
    [3, 2, null]
  ]);
  assert.equal(result.steps[3].window, 'ba');
  assert.equal(result.steps[3].length, 2);
});

test('longest unique handles empty, repeated and mixed strings', () => {
  assert.deepEqual(longestUnique('').steps, []);
  assert.equal(longestUnique('').best, 0);
  assert.equal(longestUnique('').start, 0);
  assert.equal(longestUnique('').end, -1);

  const repeated = longestUnique('bbbbb');
  assert.equal(repeated.best, 1);
  assert.equal(repeated.steps[4].left, 4);

  const mixed = longestUnique('pwwkew');
  assert.equal(mixed.best, 3);
  assert.equal(mixed.start, 2);
  assert.equal(mixed.end, 4);
  assert.equal(mixed.steps[5].window, 'kew');
  assert.equal(longestUnique('dvdf').best, 3);
  assert.throws(() => longestUnique(42), /string/);

  const emoji = longestUnique('a😀a');
  assert.equal(emoji.best, 2);
  assert.equal(emoji.start, 0);
  assert.equal(emoji.end, 1);
  assert.equal(emoji.bestText, 'a😀');
  assert.equal(emoji.steps.length, 3);
  assert.equal(emoji.steps[2].duplicateAt, 0);
  assert.equal(emoji.steps[2].window, '😀a');
});

test('minimum window respects multiplicities', () => {
  assert.equal(minWindow('ADOBECODEBANC', 'ABC'), 'BANC');
  assert.equal(minWindow('a', 'a'), 'a');
  assert.equal(minWindow('a', 'aa'), null);
  assert.equal(minWindow('aa', 'aa'), 'aa');
  assert.equal(minWindow('ab', 'b'), 'b');
  assert.equal(minWindow('abc', ''), '');
  assert.equal(minWindow('', 'a'), null);
  assert.equal(minWindow('abc', 'abcd'), null);
});

test('minimum window keeps the shortest window when lengths tie', () => {
  assert.equal(minWindow('abba', 'ab'), 'ab');
  assert.equal(minWindow('xyzyx', 'xyz'), 'xyz');
  assert.throws(() => minWindow(1, 'a'), /strings/);
});
