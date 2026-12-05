const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-sorting-noncomparison.js');
const N = Lab.dsa.noncomparison;

function expected(values) {
  return values.slice().sort((a, b) => a - b);
}

test('counting sort follows the worked example exactly', () => {
  const values = [4, 2, 2, 8, 3, 3, 1];
  const frames = N.traceCounting(values, 8);
  assert.deepEqual(frames[frames.length - 1].result, [1, 2, 2, 3, 3, 4, 8]);
  const prefix = frames.filter((f) => f.phase === 'prefix' && f.key === 8)[0];
  assert.equal(prefix.counts[8], 7);
  assert.equal(prefix.counts[4], 6);
  assert.equal(prefix.counts[2], 3);
  assert.deepEqual(values, [4, 2, 2, 8, 3, 3, 1], 'input must not be mutated');
});

test('counting sort matches the built-in sort on seeded data', () => {
  const rnd = Lab.rng(1234);
  for (let trial = 0; trial < 80; trial += 1) {
    const k = rnd.int(1, 12);
    const n = rnd.int(0, 16);
    const values = Array.from({length: n}, () => rnd.int(0, k + 1));
    assert.deepEqual(N.countingSort(values, k), expected(values));
  }
});

test('counting sort rejects out-of-range keys and malformed ranges', () => {
  assert.throws(() => N.traceCounting([1, 2], 1), RangeError);
  assert.throws(() => N.traceCounting([-1, 2], 3), RangeError);
  assert.throws(() => N.traceCounting([1.5], 3), RangeError);
  assert.throws(() => N.traceCounting([1], -1), RangeError);
  assert.throws(() => N.traceCounting([1], 2.5), RangeError);
});

test('radix sort reproduces the three-pass decimal example', () => {
  const values = [170, 45, 75, 90, 802, 24, 2, 66];
  const frames = N.traceRadix(values, 10);
  const passDone = frames.filter((f) => f.phase === 'pass-done');
  assert.equal(passDone.length, 3);
  assert.deepEqual(passDone[0].array, [170, 90, 802, 2, 24, 45, 75, 66]);
  assert.deepEqual(passDone[1].array, [802, 2, 24, 45, 66, 170, 75, 90]);
  assert.deepEqual(passDone[2].array, [2, 24, 45, 66, 75, 90, 170, 802]);
  assert.deepEqual(frames[frames.length - 1].result, [2, 24, 45, 66, 75, 90, 170, 802]);
});

test('radix sort matches the built-in sort for bases 2, 3, 4, 10 and 16', () => {
  const rnd = Lab.rng(4321);
  for (let trial = 0; trial < 60; trial += 1) {
    const n = rnd.int(0, 12);
    const values = Array.from({length: n}, () => rnd.int(0, 500));
    for (const base of [2, 3, 4, 10, 16]) {
      assert.deepEqual(N.radixSort(values, base), expected(values), 'base ' + base);
    }
  }
});

test('radix frames keep one stable pass per digit and never lose an element', () => {
  const values = [7, 0, 15, 8, 3, 12];
  const frames = N.traceRadix(values, 4);
  for (const f of frames) {
    if (f.output !== null) assert.equal(f.output.filter((v) => v !== null).length <= f.array.length, true);
    assert.equal(f.counts.length, 4);
  }
  const last = frames[frames.length - 1];
  assert.deepEqual(last.result.slice().sort((a, b) => a - b), expected(values));
  assert.equal(last.digits, 2); // 15 in base 4 is 33, two digits
});

test('digit extraction and digit counts are exact', () => {
  assert.equal(N.digitAt(802, 1, 10), 2);
  assert.equal(N.digitAt(802, 10, 10), 0);
  assert.equal(N.digitAt(802, 100, 10), 8);
  assert.equal(N.digitAt(15, 1, 4), 3);
  assert.equal(N.digitAt(15, 4, 4), 3);
  assert.equal(N.numberOfDigits(0, 10), 1);
  assert.equal(N.numberOfDigits(9, 10), 1);
  assert.equal(N.numberOfDigits(10, 10), 2);
  assert.equal(N.numberOfDigits(802, 10), 3);
  assert.equal(N.numberOfDigits(15, 4), 2);
});

test('radix sort rejects invalid bases and negative values', () => {
  assert.throws(() => N.traceRadix([1, 2], 1), RangeError);
  assert.throws(() => N.traceRadix([1, 2], 101), RangeError);
  assert.throws(() => N.traceRadix([-1, 2], 10), RangeError);
  assert.throws(() => N.traceRadix([1.5, 2], 10), RangeError);
});

test('prefix intervals own exactly one slot per key occurrence', () => {
  const info = N.prefixIntervals([4, 2, 2, 8, 3, 3, 1], 8);
  assert.deepEqual(info.raw, [0, 1, 2, 2, 1, 0, 0, 0, 1]);
  assert.deepEqual(info.prefix, [0, 1, 3, 5, 6, 6, 6, 6, 7]);
  const two = info.keys[2];
  assert.equal(two.start, 1);
  assert.equal(two.end, 3);
  assert.deepEqual(two.placements, [{outputIndex: 1, inputIndex: 1}, {outputIndex: 2, inputIndex: 2}]);
  assert.deepEqual(info.slots, [6, 1, 2, 4, 5, 0, 3]);
  for (let position = 0; position < info.values.length; position += 1) {
    assert.equal(info.values[info.slots[position]], info.values.slice().sort((a, b) => a - b)[position]);
  }
  const empty = info.keys[5];
  assert.equal(empty.start, 6);
  assert.equal(empty.end, 6);
  assert.deepEqual(empty.placements, []);
});

test('bucket loads count every key, the maximum load and insertion comparisons', () => {
  const loads = N.bucketLoads([0.05, 0.15, 0.16, 0.95, 0.99], 10);
  assert.equal(loads.counts.reduce((a, b) => a + b, 0), 5);
  assert.equal(loads.counts[0], 1);
  assert.equal(loads.counts[1], 2);
  assert.equal(loads.counts[9], 2);
  assert.equal(loads.maxLoad, 2);
  assert.equal(loads.empty, 7);
  assert.equal(loads.comparisons, 2);
  assert.throws(() => N.bucketLoads([1], 10), RangeError);
  assert.throws(() => N.bucketLoads([-0.1], 10), RangeError);
  assert.throws(() => N.bucketLoads([0.5], 0), RangeError);
});

test('the skew map keeps keys in [0, 1) and concentrates mass as the exponent grows', () => {
  assert.equal(N.skewKey(0.5, 1), 0.5);
  assert.ok(N.skewKey(0.5, 4) < 0.1);
  assert.ok(N.skewKey(0.999999, 8) < 1);
  assert.throws(() => N.skewKey(1.1, 1), RangeError);
  assert.throws(() => N.skewKey(0.5, 0.5), RangeError);
});

test('operation counts follow the derived 2n+k and d(2n+b) formulas', () => {
  const row = N.operationCounts(16, 16, 4, 256);
  assert.equal(row.counting, 48);
  assert.equal(row.radix, 4 * (32 + 256));
  assert.equal(row.comparison, 64);
  assert.equal(N.operationCounts(1, 0, 1, 2).comparison, 0);
  assert.throws(() => N.operationCounts(0, 1, 1, 2), RangeError);
  assert.throws(() => N.operationCounts(8, -1, 1, 2), RangeError);
  assert.throws(() => N.operationCounts(8, 1, 0, 2), RangeError);
});

test('an unstable radix pass is detected on the 121/112 witness', () => {
  const variants = N.radixVariants([121, 112], 10);
  assert.equal(variants.digits, 3);
  assert.equal(variants.stableOK, true);
  assert.equal(variants.unstableOK, false);
  assert.deepEqual(variants.stableResult, [112, 121]);
  assert.deepEqual(variants.unstableResult, [121, 112]);
  for (const pass of variants.passes) {
    assert.deepEqual(pass.stable.slice().sort((a, b) => a - b), [112, 121]);
    assert.deepEqual(pass.unstable.slice().sort((a, b) => a - b), [112, 121]);
  }
});

test('the stable variant always matches the built-in sort while the unstable one can fail', () => {
  const rnd = Lab.rng(9182);
  let failures = 0;
  for (let trial = 0; trial < 80; trial += 1) {
    const n = rnd.int(1, 8);
    const values = Array.from({length: n}, () => rnd.int(0, 100));
    const variants = N.radixVariants(values, 10);
    assert.deepEqual(variants.stableResult, expected(values));
    assert.equal(variants.stableOK, true);
    if (!variants.unstableOK) failures += 1;
  }
  assert.ok(failures > 0, 'some seeded input must expose the unstable variant');
});
