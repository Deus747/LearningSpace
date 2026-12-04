const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-trees-range.js');
const R = Lab.dsa.range;

function brute(a, l, r) {
  let sum = 0;
  for (let i = l; i < r; i += 1) sum += a[i];
  return sum;
}

test('the worked segment tree answers [2, 6) with two nodes', () => {
  const a = [5, 3, 8, 1, 9, 2, 7, 4];
  const result = R.segmentQuery(a, 2, 6);
  assert.equal(result.sum, 20);
  assert.equal(result.nodes.length, 2);
  assert.ok(result.nodes.length <= 2 * Math.ceil(Math.log2(a.length)));
  assert.equal(R.segmentQuery(a, 0, 8).sum, 39);
  assert.equal(R.segmentQuery(a, 0, 8).nodes.length, 1);
  assert.equal(R.segmentQuery(a, 3, 3).sum, 0);
});

test('segment queries match brute force on seeded arrays', () => {
  const rnd = Lab.rng(2026);
  for (let trial = 0; trial < 100; trial += 1) {
    const n = rnd.int(1, 24);
    const a = Array.from({length: n}, () => rnd.int(-9, 15));
    for (let q = 0; q < 8; q += 1) {
      const l = rnd.int(0, n + 1);
      const r = rnd.int(l, n + 1);
      assert.equal(R.segmentQuery(a, l, r).sum, brute(a, l, r), '[' + l + ',' + r + ')');
    }
  }
});

test('the query decomposition uses at most 2 log2 n selected nodes', () => {
  const rnd = Lab.rng(77);
  for (let n = 1; n <= 32; n += 1) {
    const a = Array.from({length: n}, () => rnd.int(0, 5));
    const bound = 2 * Math.ceil(Math.log2(Math.max(2, n)));
    for (let q = 0; q < 20; q += 1) {
      const l = rnd.int(0, n + 1);
      const r = rnd.int(l, n + 1);
      assert.ok(R.segmentQuery(a, l, r).nodes.length <= bound, 'n=' + n);
    }
  }
});

test('query traces end with the brute-force sum', () => {
  const a = [5, 3, 8, 1, 9, 2, 7, 4];
  const frames = R.traceSegmentQuery(a, 2, 6);
  assert.equal(frames[frames.length - 1].done, true);
  assert.equal(frames[frames.length - 1].sum, 20);
  assert.ok(frames.every((frame) => frame.nodes.length === R.segmentNodes(R.buildSegment(a)).length));
});

test('point update traces rebuild the root sum', () => {
  const a = [5, 3, 8, 1, 9, 2, 7, 4];
  const frames = R.traceSegmentUpdate(a, 4, 6);
  assert.equal(frames[frames.length - 1].done, true);
  assert.equal(frames[frames.length - 1].sum, 39 - 9 + 6);
  assert.equal(R.segmentQuery([5, 3, 8, 1, 6, 2, 7, 4], 2, 6).sum, 17);
});

test('Fenwick build, prefix and update reproduce the worked values', () => {
  const a = [3, 2, -1, 6, 5, 4, -3, 7];
  const tree = R.buildFenwick(a);
  assert.deepEqual(tree, [0, 3, 5, -1, 10, 5, 9, -3, 23]);
  assert.equal(R.fenwickPrefix(tree, 7), 16);
  assert.equal(R.fenwickPrefix(tree, 8), 23);
  assert.equal(R.fenwickPrefix(tree, 0), 0);
  R.fenwickUpdate(tree, 3, 4);
  assert.deepEqual(tree, [0, 3, 5, 3, 14, 5, 9, -3, 27]);
  assert.equal(R.fenwickPrefix(tree, 3), 8);
  assert.equal(R.fenwickPrefix(tree, 8), 27);
});

test('Fenwick operations match brute force on seeded arrays', () => {
  const rnd = Lab.rng(303);
  for (let trial = 0; trial < 80; trial += 1) {
    const n = rnd.int(0, 20);
    const a = Array.from({length: n}, () => rnd.int(-10, 20));
    const tree = R.buildFenwick(a);
    for (let i = 0; i <= n; i += 1) assert.equal(R.fenwickPrefix(tree, i), brute(a, 0, i));
    if (n > 0) {
      const index = rnd.int(1, n + 1);
      const delta = rnd.int(-5, 6);
      a[index - 1] += delta;
      R.fenwickUpdate(tree, index, delta);
      for (let i = 0; i <= n; i += 1) assert.equal(R.fenwickPrefix(tree, i), brute(a, 0, i));
    }
  }
});

test('Fenwick traces keep the index invariant and end at the sum', () => {
  const a = [3, 2, -1, 6, 5, 4, -3, 7];
  const frames = R.traceFenwickPrefix(a, 7);
  for (const frame of frames) {
    if (frame.visited.length > 0 && frame.i > 0) assert.equal(frame.bit, frame.i & -frame.i);
  }
  assert.equal(frames[frames.length - 1].sum, 16);
  assert.deepEqual(frames[frames.length - 1].visited, [7, 6, 4]);
  const update = R.traceFenwickUpdate(a, 3, 4);
  assert.equal(update[update.length - 1].done, true);
  assert.equal(update[update.length - 1].message.includes('27'), true);
  assert.deepEqual(update[update.length - 1].visited, [3, 4, 8]);
});

test('invalid indices and ranges are rejected', () => {
  assert.throws(() => R.segmentQuery([1, 2], 2, 1), RangeError);
  assert.throws(() => R.traceSegmentQuery([1, 2], 0, 3), RangeError);
  assert.throws(() => R.traceSegmentUpdate([1, 2], 2, 0), RangeError);
  assert.throws(() => R.traceFenwickPrefix([1, 2], 3), RangeError);
  assert.throws(() => R.traceFenwickUpdate([1, 2], 0, 1), RangeError);
});

test('lowbit clears exactly the lowest set bit', () => {
  assert.equal(R.lowbit(1), 1);
  assert.equal(R.lowbit(2), 2);
  assert.equal(R.lowbit(3), 1);
  assert.equal(R.lowbit(12), 4);
  assert.equal(R.lowbit(16), 16);
});
