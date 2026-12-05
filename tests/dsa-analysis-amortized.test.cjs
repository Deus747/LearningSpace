const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-analysis-amortized.js');
const A = Lab.dsa.amortized;

test('doubling append costs and potential match the hand sum', () => {
  const trace = A.arrayFrames(8);
  const costs = trace.frames.slice(1).map((frame) => frame.cost);
  assert.deepEqual(costs, [1, 2, 3, 1, 5, 1, 1, 1]);
  assert.equal(trace.total, 15);
  assert.equal(trace.finalPotential, 8);
  assert.equal(trace.copies, 7);
  assert.deepEqual(trace.frames.slice(1).map((frame) => frame.amortized), [2, 3, 3, 3, 3, 3, 3, 3]);
  assert.ok(trace.frames.every((frame) => frame.potential >= 0));
  assert.equal(trace.frames.reduce((sum, frame) => sum + frame.amortized, 0), trace.total + trace.finalPotential);
});

test('array exact total formula holds for small m', () => {
  for (let m = 1; m <= 64; m += 1) {
    const trace = A.arrayFrames(m);
    assert.equal(trace.total, A.arrayExactTotal(m));
  }
  assert.equal(A.arrayExactTotal(8), 15);
  assert.equal(A.arrayExactTotal(9), 24);
});

test('the three ledgers derive the same total', () => {
  for (const m of [4, 8, 9, 16, 31]) {
    for (const kind of ['array', 'counter']) {
      const books = A.ledger(kind, m);
      assert.equal(books.rows.length, 3);
      assert.ok(books.rows.every((row) => row.derived === books.actual));
      assert.ok(books.credit >= 0);
    }
  }
  const eight = A.ledger('array', 8);
  assert.deepEqual(eight.rows.map((row) => [row.running, row.adjustment, row.derived]), [[15, 0, 15], [24, -9, 15], [23, -8, 15]]);
  const nine = A.ledger('array', 9);
  assert.deepEqual(nine.rows.map((row) => [row.running, row.adjustment, row.derived]), [[24, 0, 24], [27, -3, 24], [26, -2, 24]]);
});

test('binary counter flips and potential equal popcount arithmetic', () => {
  const trace = A.counterFrames(8);
  assert.deepEqual(trace.frames.slice(1).map((frame) => frame.flipped), [1, 2, 1, 3, 1, 2, 1, 4]);
  assert.equal(trace.total, 15);
  assert.equal(trace.total, 2 * 8 - A.popcount(8));
  assert.equal(trace.finalPotential, A.popcount(8));
  assert.ok(trace.frames.slice(1).every((frame) => frame.amortized === 2));
  for (let m = 1; m <= 64; m += 1) {
    const model = A.counterFrames(m);
    assert.equal(model.total, 2 * m - A.popcount(m));
    assert.equal(model.total, A.counterSeries(m).total);
  }
});

test('counter series carries the exact cumulative points and the 2m bound', () => {
  const series = A.counterSeries(16);
  assert.equal(series.points.length, 17);
  assert.equal(series.points[16].cumulative, 31);
  assert.equal(series.bound, 32);
  assert.equal(series.maxFlips, 5);
  assert.equal(series.points[8].cumulative, 15);
  assert.equal(series.points[8].bound, 16);
});

test('the half-full shrink policy thrashes and the quarter-full policy does not', () => {
  const half = A.thrashTrace('half', 10);
  assert.equal(half.ops, 32);
  assert.equal(half.total, 109);
  assert.equal(half.bound, 96);
  assert.ok(half.total > half.bound);
  assert.equal(half.maxAmortized, 6);
  assert.equal(half.violations.length, 11);
  assert.equal(half.withinBound, false);

  const quarter = A.thrashTrace('quarter', 10);
  assert.equal(quarter.ops, 32);
  assert.equal(quarter.total, 25);
  assert.ok(quarter.total < quarter.bound);
  assert.equal(quarter.maxAmortized, 3);
  assert.equal(quarter.violations.length, 0);
  assert.equal(quarter.withinBound, true);

  for (const pairs of [0, 1, 5, 20]) {
    const trace = A.thrashTrace('quarter', pairs);
    assert.equal(trace.frames.length, 12 + 2 * pairs);
    assert.ok(trace.frames.every((frame) => frame.potential >= 0));
    assert.equal(trace.frames.reduce((sum, frame) => sum + frame.amortized, 0), trace.total + trace.finalPotential);
  }
});
