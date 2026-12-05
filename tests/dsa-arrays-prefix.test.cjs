const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-arrays-prefix.js');
const P = Lab.dsa.prefix;

function bruteRange(a, lo, hi) {
  let s = 0;
  for (let i = lo; i < hi; i += 1) s += a[i];
  return s;
}

test('prefix sums answer every range by one subtraction', () => {
  const a = [3, 1, 4, 1, 5, 9, 2, 6];
  const pre = P.prefixSums(a);
  assert.deepEqual(pre, [0, 3, 4, 8, 9, 14, 23, 25, 31]);
  assert.equal(P.rangeSum(pre, 2, 6), 19);
  for (let lo = 0; lo <= a.length; lo += 1) {
    for (let hi = lo; hi <= a.length; hi += 1) {
      assert.equal(P.rangeSum(pre, lo, hi), bruteRange(a, lo, hi));
    }
  }
  assert.deepEqual(P.prefixSums([]), [0]);
});

test('the 2-D prefix table answers rectangles by inclusion-exclusion', () => {
  const g = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  const S = P.prefix2D(g);
  assert.deepEqual(S, [
    [0, 0, 0, 0],
    [0, 1, 3, 6],
    [0, 5, 12, 21],
    [0, 12, 27, 45]
  ]);
  assert.equal(P.rectSum(S, 0, 0, 3, 3), 45);
  assert.equal(P.rectSum(S, 1, 1, 3, 3), 5 + 6 + 8 + 9);
  assert.equal(P.rectSum(S, 0, 1, 2, 3), 2 + 3 + 5 + 6);
  // Seeded rectangles against a brute-force sum.
  let state = 7;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 60; trial += 1) {
    const rows = 1 + (next() % 6), cols = 1 + (next() % 6);
    const grid = Array.from({length: rows}, () => Array.from({length: cols}, () => (next() % 19) - 9));
    const T = P.prefix2D(grid);
    const r1 = next() % (rows + 1), r2 = r1 + (next() % (rows - r1 + 1));
    const c1 = next() % (cols + 1), c2 = c1 + (next() % (cols - c1 + 1));
    let sum = 0;
    for (let r = r1; r < r2; r += 1) for (let c = c1; c < c2; c += 1) sum += grid[r][c];
    assert.equal(P.rectSum(T, r1, c1, r2, c2), sum);
  }
});

test('the difference array reconstructs the array and applies range updates', () => {
  const a = [4, 0, 2, 7, 1];
  const d = P.difference(a);
  assert.deepEqual(d, [4, -4, 2, 5, -6, -1]);
  assert.deepEqual(P.fromDifference(d), a);
  assert.deepEqual(P.applyRange(d, 1, 4, 3), [4, -1, 2, 5, -9, -1]);
  assert.deepEqual(P.fromDifference([4, -1, 2, 5, -9, -1]), [4, 3, 5, 10, 1]);
  assert.deepEqual(P.difference([]), [0]);
  assert.deepEqual(P.fromDifference([0]), []);
  const frames = P.differenceFrames(a, [{lo: 1, hi: 4, delta: 3}, {lo: 0, hi: 2, delta: -2}]);
  assert.deepEqual(frames[1].values, [4, 3, 5, 10, 1]);
  assert.deepEqual(frames[2].values, [2, 1, 5, 10, 1]);
  assert.deepEqual(frames[2].values, P.fromDifference(frames[2].d));
});

test('counting subarrays with a given sum agrees with the quadratic oracle', () => {
  const a = [1, 2, 3, -3, 1, 1, 1];
  assert.equal(P.countSubarraysSumK(a, 3).count, 6);
  assert.equal(P.countSubarraysSumK(a, 0).count, 2);
  let state = 11;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 80; trial += 1) {
    const n = 1 + (next() % 10);
    const arr = Array.from({length: n}, () => (next() % 11) - 5);
    const k = (next() % 13) - 6;
    let brute = 0;
    for (let i = 0; i < n; i += 1) {
      let s = 0;
      for (let j = i; j < n; j += 1) {
        s += arr[j];
        if (s === k) brute += 1;
      }
    }
    const got = P.countSubarraysSumK(arr, k);
    assert.equal(got.count, brute, 'array ' + JSON.stringify(arr) + ' k=' + k);
    assert.equal(got.pairs.length, brute);
    for (const pair of got.pairs) {
      assert.equal(bruteRange(arr, pair[0] + 1, pair[1] + 1), k);
    }
  }
});

test('the prefix builder frames end at the full table', () => {
  const a = [2, -1, 5, 0];
  const frames = P.prefixFrames(a);
  assert.deepEqual(frames[frames.length - 1].P, P.prefixSums(a));
  assert.equal(frames[frames.length - 1].running, 6);
  assert.equal(frames.length, a.length + 1);
  frames.forEach((frame, i) => {
    assert.equal(frame.P.length, i + 1);
    assert.equal(frame.running, frame.P[frame.P.length - 1]);
  });
});

test('count frames expose the prefix map and the missing-empty-prefix failure', () => {
  const a = [1, 2, 3, -3, 1, 1, 1];
  const frames = P.countFrames(a, 3);
  assert.equal(frames.length, a.length + 1);
  assert.equal(frames[frames.length - 1].total, P.countSubarraysSumK(a, 3).count);
  assert.equal(frames[frames.length - 1].total, 6);
  assert.deepEqual(frames[0].map, [[0, 1]]);
  let total = 0;
  for (let i = 1; i < frames.length; i += 1) {
    const frame = frames[i];
    total += frame.hits;
    assert.equal(frame.total, total);
    assert.equal(frame.running, P.prefixSums(a)[i]);
    assert.ok(frame.map.some((entry) => entry[0] === frame.running));
  }
  const broken = P.countFrames(a, 3, {seedEmpty: false});
  assert.equal(broken[broken.length - 1].total, 4);
  assert.deepEqual(broken[0].map, []);
});

test('the rectangle model classifies target, strips and corner against direct sums', () => {
  const g = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
  const m = P.rectModel(g, 1, 1, 3, 3);
  assert.equal(m.sum, 28);
  assert.deepEqual(m.corners.map((c) => [c.name, c.value]), [['A', 1], ['B', 6], ['C', 12], ['D', 45]]);
  assert.deepEqual(m.region, [
    ['corner', 'top', 'top'],
    ['left', 'target', 'target'],
    ['left', 'target', 'target']
  ]);
  assert.equal(m.cells.length, 4);
  let state = 13;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 40; trial += 1) {
    const rows = 1 + (next() % 6), cols = 1 + (next() % 6);
    const grid = Array.from({length: rows}, () => Array.from({length: cols}, () => (next() % 19) - 9));
    const r1 = next() % (rows + 1), r2 = r1 + (next() % (rows - r1 + 1));
    const c1 = next() % (cols + 1), c2 = c1 + (next() % (cols - c1 + 1));
    const model = P.rectModel(grid, r1, c1, r2, c2);
    let direct = 0;
    for (let r = r1; r < r2; r += 1) for (let c = c1; c < c2; c += 1) direct += grid[r][c];
    assert.equal(model.sum, direct);
    assert.equal(model.direct, direct);
    assert.equal(model.cells.length, (r2 - r1) * (c2 - c1));
  }
});

test('query-cost counts are exact operation counts', () => {
  const cost = P.queryCost(16, 16, 7);
  assert.equal(cost.prefixOps, 16 - 1 + 16);
  assert.equal(cost.directOps, cost.lengths.reduce((s, x) => s + x, 0));
  assert.equal(cost.lengths.length, 16);
  assert.equal(P.queryCost(16, 0, 7).directOps, 0);
  assert.equal(P.queryCost(16, 0, 7).prefixOps, 15);
  for (const len of cost.lengths) assert.ok(len >= 0 && len <= 16);
});
