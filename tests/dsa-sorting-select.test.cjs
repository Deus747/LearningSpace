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
