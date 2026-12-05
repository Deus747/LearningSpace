const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-sorting-select.js');
const S = Lab.dsa.select;

function oracle(values, k) {
  return values.slice().sort((a, b) => a - b)[k];
}

test('quickselect returns the k-th smallest for every rank', () => {
  const cases = [[], [7], [3, 1, 2], [5, 1, 8, 3, 7, 2, 6, 4], [4, 4, 4, 1, 1, 9]];
  for (const values of cases) {
    for (let k = 0; k < values.length; k += 1) {
      assert.equal(S.quickselect(values, k).value, oracle(values, k), values.join(',') + ' k=' + k);
    }
  }
});

test('quickselect matches the oracle on seeded random arrays', () => {
  const rnd = Lab.rng(2024);
  for (let trial = 0; trial < 100; trial += 1) {
    const n = rnd.int(1, 20);
    const values = Array.from({length: n}, () => rnd.int(-10, 20));
    const k = rnd.int(0, n);
    assert.equal(S.quickselect(values, k).value, oracle(values, k));
    const frames = S.traceQuickselect(values, k);
    assert.equal(frames[frames.length - 1].result, oracle(values, k));
    assert.equal(frames[frames.length - 1].done, true);
  }
});

test('the worked quickselect example uses nine comparisons', () => {
  const values = [5, 1, 8, 3, 7, 2, 6, 4];
  const result = S.quickselect(values, 2);
  assert.equal(result.value, 3);
  assert.equal(result.comparisons, 9);
  const frames = S.traceQuickselect(values, 2);
  assert.equal(frames[frames.length - 1].comparisons, 9);
  assert.deepEqual(values, [5, 1, 8, 3, 7, 2, 6, 4], 'input must not be mutated');
});

test('quickselect trace frames narrow the active range and keep the rank inside it', () => {
  const values = [9, 1, 4, 7, 2, 8, 3, 6, 5];
  const k = 4;
  const frames = S.traceQuickselect(values, k);
  let previousSize = values.length;
  for (const f of frames) {
    if (f.phase === 'narrow') {
      assert.ok(f.lo <= k && k <= f.hi);
      assert.ok(f.hi - f.lo + 1 < previousSize);
      previousSize = f.hi - f.lo + 1;
    }
  }
});

test('median of medians returns the k-th smallest, including the 25-value example', () => {
  const values = Array.from({length: 25}, (_, i) => i + 1);
  assert.equal(S.medianOfMedians(values, 12), 13);
  const frames = S.traceMedianOfMedians(values, 12);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.equal(last.result, 13);
  assert.deepEqual(last.medians, [3, 8, 13, 18, 23]);
  assert.equal(last.pivot, 13);
  assert.equal(last.less.length, 12);
  assert.equal(last.equal.length, 1);
  assert.equal(last.greater.length, 12);
});

test('median of medians matches the oracle on seeded random arrays', () => {
  const rnd = Lab.rng(777);
  for (let trial = 0; trial < 80; trial += 1) {
    const n = rnd.int(1, 31);
    const values = Array.from({length: n}, () => rnd.int(-5, 15));
    const k = rnd.int(0, n);
    assert.equal(S.medianOfMedians(values, k), oracle(values, k), values.join(',') + ' k=' + k);
    assert.equal(S.traceMedianOfMedians(values, k).slice(-1)[0].result, oracle(values, k));
  }
});

test('partition reports the pivot index and comparison count', () => {
  const values = [3, 8, 1, 5, 2];
  const pivot = values[4];
  const result = S.partition(values, 0, 4);
  assert.equal(result.comparisons, 4);
  assert.equal(values[result.pivotIndex], pivot);
  for (let i = 0; i < result.pivotIndex; i += 1) assert.ok(values[i] <= pivot);
  for (let i = result.pivotIndex + 1; i < values.length; i += 1) assert.ok(values[i] > pivot);
});

test('invalid ranks are rejected', () => {
  assert.throws(() => S.quickselect([1, 2], -1), RangeError);
  assert.throws(() => S.quickselect([1, 2], 2), RangeError);
  assert.throws(() => S.traceQuickselect([], 0), RangeError);
  assert.throws(() => S.medianOfMedians([1, 2], 2), RangeError);
  assert.throws(() => S.traceMedianOfMedians([], 0), RangeError);
});

test('select rounds reproduce the worked example and its 8, 3, 1 sizes', () => {
  const r = S.selectRounds([5, 1, 8, 3, 7, 2, 6, 4], 2, 'last');
  assert.equal(r.value, 3);
  assert.deepEqual(r.sizes, [8, 3, 1]);
  assert.equal(r.totalComparisons, 9);
  assert.deepEqual(r.rounds.map((round) => round.pivotIndex), [3, 1, 2]);
});

test('a sorted input with the last-element pivot is quadratic for the minimum', () => {
  const sorted = [1, 2, 3, 4, 5, 6, 7, 8];
  const last = S.selectRounds(sorted, 0, 'last');
  assert.deepEqual(last.sizes, [8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(last.totalComparisons, 28);
  const middle = S.selectRounds(sorted, 0, 'middle');
  assert.deepEqual(middle.sizes, [8, 3, 1]);
  assert.equal(middle.totalComparisons, 9);
});

test('equal keys defeat both pivot rules under the <= partition', () => {
  const equal = new Array(9).fill(1);
  for (const rule of ['last', 'middle']) {
    const r = S.selectRounds(equal, 0, rule);
    assert.deepEqual(r.sizes, [9, 8, 7, 6, 5, 4, 3, 2, 1], rule);
    assert.equal(r.totalComparisons, 36, rule);
  }
  assert.throws(() => S.selectRounds([1], 0, 'median-of-three'), RangeError);
});

test('every select-round frame keeps the rank inside the active range', () => {
  const rnd = Lab.rng(31415);
  for (let trial = 0; trial < 40; trial += 1) {
    const n = rnd.int(1, 24);
    const values = Array.from({length: n}, () => rnd.int(-5, 10));
    const k = rnd.int(0, n);
    for (const rule of ['last', 'middle']) {
      const r = S.selectRounds(values, k, rule);
      assert.equal(r.value, oracle(values, k));
      let previous = n + 1;
      for (const round of r.rounds) {
        assert.ok(round.lo <= k && k <= round.hi);
        assert.ok(round.size < previous);
        assert.equal(round.lo + round.size - 1, round.hi);
        previous = round.size;
      }
      assert.equal(r.rounds[r.rounds.length - 1].pivotIndex, k);
    }
  }
});

test('median-of-medians and merge-sort counts are exact comparison counts', () => {
  const worked = [5, 1, 8, 3, 7, 2, 6, 4];
  const counts = S.selectionCounts(worked, 2);
  assert.equal(counts.value, 3);
  assert.equal(counts.quickselect, 9);
  assert.equal(counts.mom, 26);
  assert.equal(counts.mergeSort, 17);
  assert.equal(S.mergeSortComparisons([1, 2, 3, 4, 5, 6, 7, 8]), 12);
  assert.equal(S.mergeSortComparisons([]), 0);
  const consecutive = Array.from({length: 25}, (_, i) => i + 1);
  const mom = S.medianOfMediansCount(consecutive, 12);
  assert.equal(mom.value, 13);
  assert.equal(mom.comparisons, 61);
  const rnd = Lab.rng(2718);
  for (let trial = 0; trial < 40; trial += 1) {
    const n = rnd.int(1, 20);
    const values = Array.from({length: n}, () => rnd.int(-8, 12));
    const k = rnd.int(0, n);
    assert.equal(S.medianOfMediansCount(values, k).value, oracle(values, k));
    assert.equal(S.selectionCounts(values, k).value, oracle(values, k));
  }
});

test('median-of-medians levels form a 9/10 geometric series below 10n', () => {
  const {levels, total, bound} = S.momLevels(100);
  assert.equal(levels[0].work, 100);
  assert.ok(Math.abs(levels[1].work - 90) < 1e-9);
  assert.ok(Math.abs(levels[1].cumulative - 190) < 1e-9);
  assert.ok(Math.abs(levels[4].work - 65.61) < 1e-9);
  assert.ok(total < bound);
  assert.ok(Math.abs(bound - 1000) < 1e-9);
  for (let i = 1; i < levels.length; i += 1) {
    assert.ok(levels[i].work / levels[i - 1].work < 0.91);
  }
  assert.throws(() => S.momLevels(0), RangeError);
});
