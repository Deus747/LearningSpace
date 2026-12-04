const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-analysis.js');
const A = Lab.dsa.analysis;

test('growth values are exact for the integer functions', () => {
  assert.equal(A.growthValue('n2', 12), 144);
  assert.equal(A.growthValue('threeN', 5), 20);
  assert.equal(A.growthValue('twoPow', 10), 1024);
  assert.equal(A.growthValue('factorial', 10), 3628800);
  assert.equal(A.growthValue('factorial', 18), 6402373705728000);
});

test('a witness table records the first n0 from which f <= c g holds', () => {
  const failure = A.witnessTable('n2', 'n', 1, 1, 4);
  assert.equal(failure.witnessed, false);
  assert.equal(failure.crossover, null);
  const success = A.witnessTable('threeN', 'n', 5, 1, 3);
  assert.equal(success.witnessed, false);
  assert.equal(success.crossover, 3);
  assert.equal(success.rows[1].holds, false);
  assert.equal(success.rows[2].holds, true);
  const fromTwo = A.witnessTable('n2', 'n', 4, 2, 4);
  assert.equal(fromTwo.witnessed, true);
  assert.equal(fromTwo.crossover, 2);
});

test('master theorem classification covers all three cases', () => {
  const merge = A.masterClassify(2, 2, 1, 0);
  assert.equal(merge.case, 2);
  assert.ok(Math.abs(merge.p - 1) < 1e-12);
  assert.match(merge.solution, /log n/);

  const binary = A.masterClassify(1, 2, 0, 0);
  assert.equal(binary.case, 2);
  assert.ok(Math.abs(binary.p) < 1e-12);

  const karatsuba = A.masterClassify(3, 2, 1, 0);
  assert.equal(karatsuba.case, 1);
  assert.ok(Math.abs(karatsuba.p - Math.log(3) / Math.log(2)) < 1e-12);

  const strassen = A.masterClassify(7, 2, 2, 0);
  assert.equal(strassen.case, 1);

  const root = A.masterClassify(2, 2, 1.5, 0);
  assert.equal(root.case, 3);
  assert.equal(root.regularity, true);
});

test('recursion-tree levels sum to the exact recurrence value', () => {
  const merge = A.masterLevels(2, 2, 1, 0, 8);
  assert.equal(merge.depth, 3);
  assert.deepEqual(merge.levels.map((level) => level.cost), [8, 8, 8, 8]);
  assert.equal(merge.total, 32);
  assert.equal(A.recurrenceValue(2, 2, 1, 0, 8), 32);

  const binary = A.masterLevels(1, 2, 0, 0, 16);
  assert.deepEqual(binary.levels.map((level) => level.cost), [1, 1, 1, 1, 1]);
  assert.equal(binary.total, 5);
  assert.equal(A.recurrenceValue(1, 2, 0, 0, 16), 5);

  const karatsuba = A.masterLevels(3, 2, 1, 0, 8);
  assert.deepEqual(karatsuba.levels.map((level) => level.cost), [8, 12, 18, 27]);
  assert.equal(karatsuba.total, 65);
  assert.equal(A.recurrenceValue(3, 2, 1, 0, 8), 65);

  const logCase = A.masterLevels(2, 2, 1, 1, 8);
  assert.equal(logCase.total, A.recurrenceValue(2, 2, 1, 1, 8));
});

test('the dynamic array credit balance never goes negative and total cost is at most 3m', () => {
  const trace = A.dynamicArrayFrames(8);
  assert.equal(trace.total, 15);
  assert.equal(trace.bound, 24);
  assert.equal(trace.finalCredit, 9);
  assert.equal(trace.finalPotential, 8);
  trace.frames.forEach((frame) => {
    assert.ok(frame.credit >= 0);
    assert.ok(frame.potential >= 0);
    assert.ok(frame.amortized <= 3);
  });
  assert.deepEqual(trace.frames.slice(1).map((frame) => frame.cost), [1, 2, 3, 1, 5, 1, 1, 1]);
  const series = A.dynamicArraySeries(8);
  assert.equal(series.copies, 7);
  assert.equal(series.maxSingle, 5);
});

test('the binary counter flips 2n - popcount(n) bits in total', () => {
  const trace = A.binaryCounterFrames(8);
  assert.equal(trace.total, 15);
  assert.equal(trace.frames[trace.frames.length - 1].bits.join(''), '00010');
  trace.frames.slice(1).forEach((frame) => assert.equal(frame.amortized, 2));
  const series = A.binaryCounterSeries(8);
  assert.equal(series.total, 15);
  assert.equal(series.formula, 15);
  assert.equal(series.maxFlips, 4);
  const thirteen = A.binaryCounterSeries(13);
  assert.equal(thirteen.total, 2 * 13 - 3);
});

test('membership counts and doubling ratios separate the three growth classes', () => {
  assert.equal(A.membershipCount('list', 256), 256);
  assert.equal(A.membershipCount('bisect', 256), 9);
  assert.equal(A.membershipCount('hash', 256), 1);
  const list = A.doublingTable('list', [128, 256, 512]);
  assert.deepEqual(list.map((row) => row.ratio), [null, 2, 2]);
  const hash = A.doublingTable('hash', [128, 256, 512]);
  assert.deepEqual(hash.map((row) => row.ratio), [null, 1, 1]);
  const bisect = A.doublingTable('bisect', [128, 256, 512]);
  assert.ok(bisect[1].ratio > 1 && bisect[1].ratio < 1.2);
});

test('fitted exponents match the count models', () => {
  const ns = [16, 32, 64, 128, 256, 512, 1024];
  assert.ok(Math.abs(A.fitExponent('list', ns).slope - 1) < 1e-9);
  assert.ok(Math.abs(A.fitExponent('hash', ns).slope) < 1e-9);
  const binary = A.fitExponent('bisect', ns);
  assert.ok(binary.slope > 0 && binary.slope < 0.2);
  assert.ok(binary.r2 > 0.8);
});
