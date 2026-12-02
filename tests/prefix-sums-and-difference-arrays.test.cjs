const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/prefix-sums-and-difference-arrays.js');
const {
  prefixSums,
  rangeSum,
  prefixFrames,
  diffArray,
  applyRangeUpdates,
  buildPrefix2D,
  rectSum
} = Lab.lessons.prefixSums;

test('prefix arrays use the leading zero convention', () => {
  assert.deepEqual(prefixSums([3, 1, 4, 1, 5, 9, 2, 6]), [0, 3, 4, 8, 9, 14, 23, 25, 31]);
  assert.deepEqual(prefixSums([-2, 5, -1]), [0, -2, 3, 2]);
  assert.deepEqual(prefixSums([]), [0]);
  assert.deepEqual(prefixSums([7]), [0, 7]);
});

test('range sums subtract two prefix values', () => {
  const prefix = prefixSums([3, 1, 4, 1, 5, 9, 2, 6]);
  assert.equal(rangeSum(prefix, 2, 5), 19);
  assert.equal(rangeSum(prefix, 0, 0), 3);
  assert.equal(rangeSum(prefix, 7, 7), 6);
  assert.equal(rangeSum(prefix, 0, 7), 31);
  assert.equal(rangeSum(prefix, 5, 5), 9);

  const negative = prefixSums([-2, 5, -1]);
  assert.equal(rangeSum(negative, 0, 2), 2);
  assert.equal(rangeSum(negative, 1, 2), 4);
});

test('range sums reject empty and reversed ranges', () => {
  const prefix = prefixSums([3, 1, 4]);
  assert.throws(() => rangeSum(prefix, 2, 1), /left/);
  assert.throws(() => rangeSum(prefix, 0, 3), /left/);
  assert.throws(() => rangeSum(prefix, -1, 1), /left/);
  assert.throws(() => rangeSum(prefix, 0.5, 1), /integers/);
  assert.throws(() => rangeSum([], 0, 0), /prefix/);
});

test('prefix build frames carry exact before and after values', () => {
  const frames = prefixFrames([3, 1, 4, 1, 5, 9, 2, 6]);
  assert.equal(frames.length, 8);
  assert.deepEqual(
    frames.map(frame => [frame.index, frame.value, frame.before, frame.after]),
    [
      [0, 3, 0, 3],
      [1, 1, 3, 4],
      [2, 4, 4, 8],
      [3, 1, 8, 9],
      [4, 5, 9, 14],
      [5, 9, 14, 23],
      [6, 2, 23, 25],
      [7, 6, 25, 31]
    ]
  );
  assert.equal(frames[7].prefixUpTo, 8);
  assert.match(frames[2].message, /P\[3\] = P\[2\] \+ a\[2\] = 4 \+ 4 = 8/);
  const empty = prefixFrames([]);
  assert.equal(empty.length, 1);
  assert.equal(empty[0].index, -1);
  assert.deepEqual(empty[0].prefix, [0]);
});

test('difference arrays apply inclusive range updates', () => {
  const diff = diffArray(5, [
    {left: 1, right: 3, delta: 5},
    {left: 2, right: 4, delta: -2}
  ]);
  assert.deepEqual(diff, [0, 5, -2, 0, -5, 2]);

  const result = applyRangeUpdates(5, [
    {left: 1, right: 3, delta: 5},
    {left: 2, right: 4, delta: -2}
  ]);
  assert.deepEqual(result.values, [0, 5, 3, 3, -2]);
  assert.deepEqual(result.diff, diff);

  assert.deepEqual(applyRangeUpdates(4, [{left: 0, right: 3, delta: 2}]).values, [2, 2, 2, 2]);
  assert.deepEqual(applyRangeUpdates(3, []).values, [0, 0, 0]);
  assert.deepEqual(applyRangeUpdates(0, []).values, []);
});

test('difference arrays reject invalid updates', () => {
  assert.throws(() => diffArray(3, [{left: 1, right: 3, delta: 1}]), /range/);
  assert.throws(() => diffArray(3, [{left: 2, right: 1, delta: 1}]), /range/);
  assert.throws(() => diffArray(3, [{left: -1, right: 1, delta: 1}]), /range/);
  assert.throws(() => diffArray(3, [{left: 0, right: 1, delta: Infinity}]), /delta/);
  assert.throws(() => diffArray(-1, []), /non-negative/);
});

test('2-D prefix tables and rectangle sums use inclusion-exclusion', () => {
  const matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  const prefix = buildPrefix2D(matrix);
  assert.deepEqual(prefix, [
    [0, 0, 0, 0],
    [0, 1, 3, 6],
    [0, 5, 12, 21],
    [0, 12, 27, 45]
  ]);
  assert.equal(prefix[3][3], 45);
  assert.equal(rectSum(prefix, 0, 1, 1, 2), 16);
  assert.equal(rectSum(prefix, 1, 0, 2, 1), 24);
  assert.equal(rectSum(prefix, 1, 1, 1, 1), 5);
  assert.equal(rectSum(prefix, 2, 2, 2, 2), 9);
  assert.equal(rectSum(prefix, 0, 0, 2, 2), 45);
});

test('2-D helpers handle empty and ragged inputs', () => {
  assert.deepEqual(buildPrefix2D([]), [[0]]);
  assert.deepEqual(buildPrefix2D([[]]), [[0], [0]]);
  assert.throws(() => buildPrefix2D([[1, 2], [3]]), /rectangular/);
  const prefix = buildPrefix2D([[1, 2], [3, 4]]);
  assert.throws(() => rectSum(prefix, 0, 0, 2, 1), /r1/);
  assert.throws(() => rectSum(prefix, 1, 1, 0, 1), /r1/);
  assert.throws(() => rectSum(prefix, 0, 1, 1, 0), /r1/);
});
