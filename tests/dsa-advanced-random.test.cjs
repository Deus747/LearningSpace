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
