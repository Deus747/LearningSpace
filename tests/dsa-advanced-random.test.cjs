const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-advanced-random.js');
const R = Lab.dsa.random;

test('reservoir sampling keeps exactly k items and ends at the trace sample', () => {
  const stream = Array.from({length: 12}, (_, i) => i * i);
  for (let k = 1; k <= 5; k += 1) {
    const got = R.reservoirSample(stream, k, 42 + k);
    assert.equal(got.sample.length, k);
    assert.equal(new Set(got.sample).size, k);
    const last = got.frames[got.frames.length - 1];
    assert.deepEqual(last.sample, got.sample);
    assert.equal(got.frames.length, stream.length);
    assert.equal(got.replacements, got.frames.filter((f) => f.action === 'replace').length);
    got.frames.forEach((f) => assert.ok(f.sample.length <= k));
  }
  assert.equal(R.reservoirSample([], 3, 1).sample.length, 0);
});

test('inclusion frequencies approach k/n over seeded runs', () => {
  const n = 5, k = 2, trials = 4000;
  const got = R.reservoirExperiment(n, k, trials, 2024);
  assert.equal(got.counts.length, n);
  assert.equal(got.counts.reduce((a, b) => a + b, 0), trials * k);
  assert.equal(got.expected, 0.4);
  for (const c of got.counts) assert.ok(Math.abs(c / trials - 0.4) < 0.06, String(c));
  const single = R.reservoirExperiment(3, 1, 3000, 7);
  for (const c of single.counts) assert.ok(Math.abs(c / 3000 - 1 / 3) < 0.06, String(c));
});

test('the exact quicksort expectation equals the pairwise sum and the recursion', () => {
  const H = (n) => { let s = 0; for (let i = 1; i <= n; i += 1) s += 1 / i; return s; };
  assert.ok(Math.abs(R.expectedComparisons(5) - 7.4) < 1e-12);
  assert.ok(Math.abs(R.expectedComparisons(10) - (2 * 11 * H(10) - 40)) < 1e-12);
  for (let n = 0; n <= 12; n += 1) {
    let pair = 0;
    for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) pair += R.pairwiseTerm(i, j);
    assert.ok(Math.abs(pair - R.expectedComparisons(n)) < 1e-9, 'n=' + n);
    assert.ok(Math.abs(R.exactExpectedByRecursion(n) - R.expectedComparisons(n)) < 1e-9, 'recursion n=' + n);
  }
});

test('randomised quicksort sorts and its comparison count stays in the trivial bounds', () => {
  const frames = R.quicksortTrace([3, 1, 4, 1, 5, 9, 2, 6], 11);
  assert.deepEqual(frames[frames.length - 1].values, [1, 1, 2, 3, 4, 5, 6, 9]);
  assert.equal(frames[frames.length - 1].action, 'done');
  let state = 41;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 60; trial += 1) {
    const n = next() % 20;
    const a = Array.from({length: n}, () => (next() % 31) - 15);
    const got = R.quicksort(a, trial + 1);
    assert.deepEqual(got.values, a.slice().sort((x, y) => x - y));
    if (n >= 2) {
      assert.ok(got.comparisons >= n - 1);
      assert.ok(got.comparisons <= n * (n - 1) / 2);
    } else {
      assert.equal(got.comparisons, 0);
    }
  }
});

test('the pair-probability matrix sums to the closed form and is symmetric', () => {
  for (let n = 0; n <= 12; n += 1) {
    const m = R.pairMatrix(n);
    assert.equal(m.values.length, n);
    assert.ok(Math.abs(m.total - R.expectedComparisons(n)) < 1e-9, 'n=' + n);
    let sum = 0;
    m.rowSums.forEach((v) => { sum += v; });
    assert.ok(Math.abs(sum - m.total) < 1e-9);
    for (let i = 0; i < n; i += 1) {
      assert.equal(m.values[i][i], 0);
      for (let j = 0; j < n; j += 1) {
        if (i < j) assert.ok(Math.abs(m.values[i][j] - 2 / (j - i + 1)) < 1e-12);
        if (i > j) assert.equal(m.values[i][j], 0);
      }
    }
  }
  const five = R.pairMatrix(5);
  assert.ok(Math.abs(five.values[0][4] - 2 / 5) < 1e-12);
  assert.ok(Math.abs(five.rowSums[0] - (1 + 2 / 3 + 1 / 2 + 2 / 5)) < 1e-12);
});

test('a fixed first-element pivot is quadratic on sorted input, random pivots are not', () => {
  for (let n = 2; n <= 20; n += 1) {
    const sorted = Array.from({length: n}, (_, i) => i);
    const first = R.quicksortFixed(sorted, 'first');
    assert.deepEqual(first.values, sorted);
    assert.equal(first.comparisons, n * (n - 1) / 2, 'n=' + n);
    for (const mode of ['middle', 'last']) {
      const got = R.quicksortFixed(sorted, mode);
      assert.deepEqual(got.values, sorted);
      assert.ok(got.comparisons >= n - 1 && got.comparisons <= n * (n - 1) / 2);
    }
  }
  let state = 7;
  const next = () => { state = (state * 1103515245 + 12345) % 2147483648; return state; };
  for (let trial = 0; trial < 40; trial += 1) {
    const n = next() % 18;
    const a = Array.from({length: n}, () => (next() % 21) - 10);
    const got = R.quicksortFixed(a, trial % 2 ? 'first' : 'middle');
    assert.deepEqual(got.values, a.slice().sort((x, y) => x - y));
  }
});

test('the comparison distribution straddles the expectation and beats the first pivot', () => {
  const d = R.comparisonDistribution(8, 200, 5);
  assert.equal(d.counts.length, 200);
  assert.equal(d.fixedCount, 28);
  assert.equal(d.n, 8);
  assert.ok(Math.abs(d.expected - R.expectedComparisons(8)) < 1e-12);
  d.counts.forEach((c) => {
    assert.ok(Number.isInteger(c));
    assert.ok(c >= 7 && c <= 28);
  });
  assert.ok(d.min < d.max);
  assert.ok(Math.abs(d.mean - d.expected) < 2.5, 'mean ' + d.mean);
  assert.ok(d.mean < d.fixedCount);
  const same = R.comparisonDistribution(8, 50, 5);
  assert.deepEqual(same.counts, R.comparisonDistribution(8, 50, 5).counts, 'deterministic from the seed');
});

test('the Monte Carlo curve gives exact repetition bounds', () => {
  const curve = R.monteCarloCurve(12);
  assert.equal(curve.length, 12);
  assert.equal(curve[0].k, 1);
  assert.equal(curve[0].half, 0.5);
  assert.equal(curve[0].quarter, 0.25);
  assert.equal(curve[9].half, 1 / 1024);
  assert.equal(curve[9].quarter, 1 / 1048576);
  for (let i = 1; i < curve.length; i += 1) {
    assert.ok(curve[i].half < curve[i - 1].half);
    assert.ok(curve[i].quarter < curve[i - 1].quarter);
    assert.ok(curve[i].quarter < curve[i].half);
    assert.ok(Math.abs(curve[i].half * 2 - curve[i - 1].half * 2 / 2) < 1e-15);
  }
});

test('the prime-field family has exactly p collisions out of p^2', () => {
  for (const p of [2, 3, 5, 7, 11]) {
    for (let x = 0; x < p; x += 1) {
      for (let y = 0; y < p; y += 1) {
        const t = R.universalTable(p, x, y);
        assert.equal(t.total, p * p);
        if (x === y) {
          assert.equal(t.collisions, p * p);
          assert.equal(t.distinct, false);
        } else {
          assert.equal(t.distinct, true);
          assert.equal(t.collisions, p, 'p=' + p + ' x=' + x + ' y=' + y);
          assert.ok(Math.abs(t.probability - 1 / p) < 1e-12);
          assert.equal(t.byA[0], p);
          for (let a = 1; a < p; a += 1) assert.equal(t.byA[a], 0);
          for (let a = 0; a < p; a += 1) {
            for (let b = 0; b < p; b += 1) {
              assert.equal(t.matrix[a][b], a === 0, 'cell ' + a + ',' + b);
            }
          }
        }
      }
    }
  }
});

test('the reservoir inclusion curve starts at one and ends at k/n', () => {
  for (let n = 2; n <= 12; n += 1) {
    for (let k = 1; k <= n; k += 1) {
      const c = R.inclusionCurve(n, k);
      assert.equal(c.n, n);
      assert.equal(c.k, k);
      assert.equal(c.points.length, n - k + 1);
      assert.equal(c.points[0][0], k);
      assert.ok(Math.abs(c.points[0][1] - 1) < 1e-12);
      assert.ok(Math.abs(c.points[c.points.length - 1][1] - k / n) < 1e-12);
      assert.ok(Math.abs(c.final - k / n) < 1e-12);
      for (let i = 1; i < c.points.length; i += 1) {
        assert.ok(c.points[i][1] <= c.points[i - 1][1]);
        assert.equal(c.points[i][0], c.points[i - 1][0] + 1);
      }
      if (k === n) c.points.forEach((p) => assert.equal(p[1], 1));
    }
  }
  assert.equal(R.inclusionCurve(0, 1).n, 1);
  assert.equal(R.inclusionCurve(5, 0).k, 1);
});
