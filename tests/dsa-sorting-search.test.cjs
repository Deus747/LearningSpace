const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-sorting-search.js');
const S = Lab.dsa.search;

function lowerOracle(a, x) {
  let i = 0;
  while (i < a.length && a[i] < x) i += 1;
  return i;
}

function upperOracle(a, x) {
  let i = 0;
  while (i < a.length && a[i] <= x) i += 1;
  return i;
}

function checkLowerFrames(frames, x) {
  for (const f of frames) {
    for (let i = 0; i < f.lo; i += 1) assert.ok(f.array[i] < x, 'left of lo must be < x');
    for (let i = f.hi; i < f.array.length; i += 1) assert.ok(f.array[i] >= x, 'right of hi must be >= x');
    if (!f.done) assert.ok(f.lo <= f.hi);
  }
}

test('lower and upper bound agree with linear oracles on duplicates and extremes', () => {
  const a = [1, 3, 3, 5, 8, 8, 8, 10, 12, 15];
  assert.equal(S.lowerBound(a, 8).index, 4);
  assert.equal(S.upperBound(a, 8).index, 7);
  assert.equal(S.lowerBound(a, 9).index, 7);
  assert.equal(S.upperBound(a, 9).index, 7);
  assert.equal(S.lowerBound(a, 0).index, 0);
  assert.equal(S.upperBound(a, 99).index, 10);
  const rnd = Lab.rng(7);
  for (let trial = 0; trial < 200; trial += 1) {
    const n = rnd.int(0, 18);
    const arr = Array.from({length: n}, () => rnd.int(-3, 5)).sort((p, q) => p - q);
    const x = rnd.int(-4, 6);
    assert.equal(S.lowerBound(arr, x).index, lowerOracle(arr, x));
    assert.equal(S.upperBound(arr, x).index, upperOracle(arr, x));
  }
});

test('the worked example costs four comparisons for each bound', () => {
  const a = [1, 3, 3, 5, 8, 8, 8, 10, 12, 15];
  assert.equal(S.lowerBound(a, 8).comparisons, 4);
  assert.equal(S.upperBound(a, 8).comparisons, 4);
  assert.equal(S.membership(a, 8).index, 4);
  assert.equal(S.membership(a, 8).found, true);
  assert.equal(S.membership(a, 9).found, false);
});

test('the worst-case comparison count is floor(log2 n) + 1', () => {
  const rnd = Lab.rng(11);
  for (let n = 1; n <= 64; n += 1) {
    const arr = Array.from({length: n}, () => 0);
    const bound = Math.floor(Math.log2(n)) + 1;
    for (let trial = 0; trial < 12; trial += 1) {
      const x = rnd.int(-1, 2);
      assert.ok(S.lowerBound(arr, x).comparisons <= bound, 'n=' + n);
      assert.ok(S.upperBound(arr, x).comparisons <= bound, 'n=' + n);
    }
  }
});

test('frames keep the half-open invariants and end at the oracle answer', () => {
  const a = [1, 3, 3, 5, 8, 8, 8, 10, 12, 15];
  for (const x of [-1, 1, 3, 5, 8, 9, 15, 20]) {
    const lower = S.traceLowerBound(a, x);
    checkLowerFrames(lower, x);
    assert.equal(lower[lower.length - 1].result, lowerOracle(a, x));
    const upper = S.traceUpperBound(a, x);
    for (const f of upper) {
      for (let i = 0; i < f.lo; i += 1) assert.ok(f.array[i] <= x);
      for (let i = f.hi; i < f.array.length; i += 1) assert.ok(f.array[i] > x);
    }
    assert.equal(upper[upper.length - 1].result, upperOracle(a, x));
    const found = S.traceMembership(a, x);
    const final = found[found.length - 1];
    if (a.includes(x)) assert.equal(a[final.result], x);
    else assert.equal(final.result, -1);
  }
});

test('monotone predicate search returns the first true integer', () => {
  const square = (n) => n * n >= 50;
  assert.equal(S.firstTrue(0, 10, square).index, 8);
  assert.equal(S.firstTrue(0, 10, square).evaluations, 3);
  const frames = S.traceFirstTrue(0, 10, square, {label: 'n² ≥ 50', format: (n) => n + '² ≥ 50'});
  assert.equal(frames[frames.length - 1].result, 8);
  const prefix = [4, 7, 2, 9, 5, 1];
  const sums = [];
  let running = 0;
  for (const v of prefix) { running += v; sums.push(running); }
  const target = 15;
  const pred = (i) => sums[i] >= target;
  assert.equal(S.firstTrue(0, prefix.length - 1, pred).index, 3);
  assert.throws(() => S.firstTrue(0, 5, (n) => n > 9), RangeError);
  assert.throws(() => S.traceFirstTrue(0, 5, (n) => n > 9), RangeError);
});

test('bisection step counts follow ceil(log2(range / epsilon))', () => {
  assert.equal(S.bisectionSteps(1, 2, 1e-3), 10);
  assert.equal(S.bisectionSteps(0, 1, 1 / 8), 3);
  assert.equal(S.bisectionSteps(2, 2, 0.1), 0);
  assert.equal(S.bisectionSteps(0, 1, 0), 0);
});

test('integer input parsing is bounded and reports validation errors', () => {
  assert.deepEqual(S.parseIntegers('1, 3 3,5'), {values: [1, 3, 3, 5], error: ''});
  assert.equal(S.parseIntegers('').error.length > 0, true);
  assert.equal(S.parseIntegers('1, x').error.length > 0, true);
  assert.equal(S.parseIntegers('1, 1000').error.length > 0, true);
  assert.equal(S.parseIntegers('1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17', {maxLength: 16}).error.length > 0, true);
});

test('update conventions replay: correct returns the bound, discard-mid is wrong, stall makes no progress', () => {
  const a = [1, 3];
  const correct = S.runVariant(a, 3, 'correct', 8);
  assert.equal(correct.status, 'ok');
  assert.equal(correct.index, 1);
  assert.equal(correct.steps, 2);
  const discard = S.runVariant(a, 3, 'discard-mid', 8);
  assert.equal(discard.index, 0);
  assert.equal(discard.status, 'wrong');
  assert.equal(discard.target, 1);
  const stall = S.runVariant(a, 3, 'stall', 8);
  assert.equal(stall.status, 'no-progress');
  assert.equal(stall.index, null);
  assert.equal(stall.steps, 2);
  const empty = S.runVariant([], 5, 'correct', 8);
  assert.equal(empty.status, 'ok');
  assert.equal(empty.steps, 0);
});

test('worst-case series equals floor(log2 n) + 1 and never exceeds it', () => {
  const series = S.worstCaseSeries(64);
  assert.equal(series.length, 64);
  for (const row of series) {
    assert.equal(row.comparisons, row.bound, 'n=' + row.n);
    assert.ok(row.comparisons <= Math.floor(Math.log2(row.n)) + 1);
  }
  assert.equal(series[0].comparisons, 1);
  assert.equal(series[15].comparisons, 5);
  assert.equal(series[63].comparisons, 7);
  assert.equal(S.worstCaseSeries(0).length, 1);
});

test('average-case series is exact and bounded by the worst case', () => {
  const series = S.averageCaseSeries(32);
  assert.equal(series.length, 32);
  for (const row of series) {
    assert.ok(row.average <= row.worst, 'n=' + row.n);
    assert.ok(row.average >= 1);
    assert.equal(row.worst, Math.floor(Math.log2(row.n)) + 1);
  }
  const n8 = series[7];
  assert.equal(n8.average.toFixed(4), '3.3333');
  assert.equal(series[15].average.toFixed(4), '4.1765');
  assert.equal(series[0].average, 1);
});
