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

test('bottom-up build computes every node after its children', () => {
  const frames = R.traceBuild([5, 3, 8, 1]);
  assert.equal(frames.length, 8);
  assert.equal(frames[0].nodes.every((node) => node.label === '?'), true);
  for (let i = 1; i < frames.length; i += 1) {
    const frame = frames[i];
    assert.equal(frame.nodes.filter((node) => node.label !== '?').length, i);
  }
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.equal(last.rootSum, 17);
  assert.equal(last.current, 'root');
});

test('lazy range add keeps every stored sum exact and the point query correct', () => {
  const values = [1, 2, 3, 4];
  const frames = R.traceLazy(values, 1, 3, 5, 2);
  const last = frames[frames.length - 1];
  assert.equal(last.value, 8);
  assert.deepEqual(last.values, [1, 7, 8, 4]);
  assert.equal(last.done, true);
  const root = last.nodes.filter((node) => node.id === 'root')[0];
  assert.equal(root.sum, 20);
  const full = R.traceLazy(values, 0, 4, 5, 0);
  assert.deepEqual(full[full.length - 1].values, [6, 7, 8, 9]);
  assert.equal(full[full.length - 1].value, 6);
  for (let trial = 0; trial < 40; trial += 1) {
    const n = 2 + (trial % 7);
    const a = Array.from({length: n}, (_, i) => (i * 3 + trial) % 9 - 4);
    const l = trial % n;
    const r = l + 1 + (trial % (n - l));
    const d = (trial % 5) - 2;
    const frames2 = R.traceLazy(a, l, r, d, trial % n);
    const expected = a.slice();
    for (let k = l; k < r; k += 1) expected[k] += d;
    assert.deepEqual(frames2[frames2.length - 1].values, expected);
    assert.equal(frames2[frames2.length - 1].value, expected[trial % n]);
  }
});

test('Fenwick responsibility ranges are disjoint and cover (0, i]', () => {
  const rows = R.fenwickRanges([3, 2, -1, 6, 5, 4, -3, 7]);
  assert.deepEqual(rows.map((row) => row.lowbit), [1, 2, 1, 4, 1, 2, 1, 8]);
  assert.deepEqual(rows.map((row) => row.lo), [0, 0, 2, 0, 4, 4, 6, 0]);
  assert.deepEqual(rows.map((row) => row.hi), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(rows[8 - 1].chain, [8]);
  assert.deepEqual(rows[5 - 1].chain, [5, 6, 8]);
  for (const row of rows) {
    assert.equal(row.hi - row.lo, row.lowbit);
    if (row.parent !== null) assert.ok(row.parent <= 8 && row.parent % row.lowbit === 0);
  }
});

test('comparison counts agree with the traced operations', () => {
  const values = Array.from({length: 16}, (_, i) => i + 1);
  const counts = R.comparisonCounts(values, 1, 15, 8);
  assert.equal(counts.segmentUpdate, 5);
  assert.equal(counts.segmentQuery, R.segmentQuery(values, 1, 15).comparisons);
  assert.equal(counts.segmentSelected, R.segmentQuery(values, 1, 15).nodes.length);
  const updateFrames = R.traceFenwickUpdate(values, 9, 1);
  assert.equal(counts.fenwickUpdate, updateFrames[updateFrames.length - 1].visited.length);
  assert.equal(counts.fenwickQuery, counts.fenwickPrefixes[0] + counts.fenwickPrefixes[1]);
  assert.equal(counts.prefixUpdate, 8);
  assert.equal(counts.prefixQuery, 1);
});
