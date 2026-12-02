const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/dynamic-programming-fundamentals.js');
const {
  fibTable,
  fib,
  climbStairs,
  fibCallCount,
  knapsackTable,
  knapsack01,
  lcsTable,
  lcsLength,
  lcsString,
  lcsFrames
} = Lab.lessons.dynamicProgramming;

test('tabulated Fibonacci and stairs match the closed recurrence', () => {
  assert.deepEqual(fibTable(0), [0]);
  assert.deepEqual(fibTable(1), [0, 1]);
  assert.deepEqual(fibTable(10), [0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55]);
  assert.equal(fib(30), 832040);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(climbStairs), [1, 1, 2, 3, 5, 8]);
  for (let n = 0; n <= 20; n += 1) assert.equal(climbStairs(n), fib(n + 1));
});

test('naive Fibonacci call counts grow faster than the values', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(fibCallCount),
    [1, 1, 3, 5, 9, 15, 25, 41, 67, 109, 177]);
});

test('0/1 knapsack table carries the exact take-or-skip values', () => {
  assert.deepEqual(knapsackTable([1, 2, 3], [1, 3, 4], 3), [
    [0, 0, 0, 0],
    [0, 1, 1, 1],
    [0, 1, 3, 4],
    [0, 1, 3, 4]
  ]);
  assert.equal(knapsackTable([1, 2, 3], [1, 3, 4], 3)[3][3], 4);
});

test('rolling knapsack agrees with the full table', () => {
  const cases = [
    {w: [1, 2, 3], v: [1, 3, 4], c: 3},
    {w: [1, 3, 4, 5], v: [1, 4, 5, 7], c: 7},
    {w: [2, 2, 3], v: [3, 4, 5], c: 5},
    {w: [5], v: [9], c: 4},
    {w: [], v: [], c: 10}
  ];
  for (const item of cases) {
    const table = knapsackTable(item.w, item.v, item.c);
    assert.equal(knapsack01(item.w, item.v, item.c), table[table.length - 1][item.c]);
  }
  assert.equal(knapsack01([1, 3, 4, 5], [1, 4, 5, 7], 7), 9);
  assert.equal(knapsack01([5], [9], 4), 0);
});

test('LCS table for ABC and AC has the documented recurrence values', () => {
  assert.deepEqual(lcsTable('ABC', 'AC'), [
    [0, 0, 0],
    [0, 1, 1],
    [0, 1, 1],
    [0, 1, 2]
  ]);
  assert.equal(lcsLength('ABC', 'AC'), 2);
  assert.equal(lcsLength('', 'ABC'), 0);
  assert.equal(lcsLength('ABC', 'ABC'), 3);
});

test('LCS length and reconstruction agree on the classic pair', () => {
  assert.deepEqual(lcsTable('ABCBDAB', 'BDCABA')[7], [0, 1, 2, 2, 3, 4, 4]);
  assert.equal(lcsLength('ABCBDAB', 'BDCABA'), 4);
  assert.equal(lcsString('ABCBDAB', 'BDCABA'), 'BCBA');
  assert.equal(lcsString('AGGTAB', 'GXTXAYB'), 'GTAB');
  assert.equal(lcsString('ABC', 'DEF'), '');
});

test('LCS frames fill row-major and end at the full table', () => {
  const frames = lcsFrames('ABCBDAB', 'BDCABA');
  assert.equal(frames.length, 1 + 7 * 6);
  assert.equal(frames[0].kind, 'base');
  assert.equal(frames[0].filled, 0);
  assert.equal(frames[0].table[1][1], null);
  assert.equal(frames[0].table[0][6], 0);
  assert.deepEqual([frames[1].row, frames[1].col], [1, 1]);
  assert.equal(frames[1].deps.length, 2);
  assert.equal(frames[4].kind, 'match');
  assert.deepEqual([frames[4].row, frames[4].col], [1, 4]);
  assert.deepEqual(frames[4].deps, [[0, 3]]);
  const last = frames[frames.length - 1];
  assert.equal(last.filled, 42);
  assert.equal(last.final, true);
  assert.deepEqual(last.table, lcsTable('ABCBDAB', 'BDCABA'));
  assert.equal(last.value, 4);
});

test('empty strings still produce a usable base frame', () => {
  const frames = lcsFrames('', 'ABC');
  assert.equal(frames.length, 1);
  assert.equal(frames[0].total, 0);
  assert.equal(frames[0].table[0][2], 0);
  assert.equal(lcsString('', 'ABC'), '');
});

test('inputs are validated', () => {
  assert.throws(() => fibTable(-1), RangeError);
  assert.throws(() => lcsTable(1, 'A'), TypeError);
  assert.throws(() => knapsack01([1], [1, 2], 3), RangeError);
  assert.throws(() => knapsack01([1.5], [1], 3), RangeError);
});
