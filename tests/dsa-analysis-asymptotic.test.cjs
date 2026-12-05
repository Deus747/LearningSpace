const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-analysis-asymptotic.js');
const A = Lab.dsa.asymptotic;

test('theta sandwich holds for n^2 with constants 1/2 and 2', () => {
  const model = A.sandwichModel('n2', 'n2', 0.5, 2, 1, 16);
  assert.equal(model.holds, true);
  assert.equal(model.rows.length, 16);
  assert.equal(model.rows[0].lower, 0.5);
  assert.equal(model.rows[0].upper, 2);
});

test('a sandwich with the wrong constants fails inside the range', () => {
  const model = A.sandwichModel('n', 'n2', 0.5, 2, 1, 16);
  assert.equal(model.holds, false);
  assert.equal(model.rows[0].holds, true);
  assert.equal(model.rows[3].holds, false);
});

test('dominance ladder reports eventual crossovers', () => {
  const rows = A.ladderRows(20);
  assert.deepEqual(rows.map((row) => row.first), [1, 2, 3, 2, 5, 4]);
  const quadratic = rows.find((row) => row.smaller === 'n2');
  assert.equal(quadratic.larger, 'twoPow');
  assert.equal(A.firstStrict('n2', 'twoPow', 8), 5);
});

test('the sum rule ratio tends to one from above', () => {
  const model = A.sumRule(8);
  assert.equal(model.rows[0].total, 9);
  assert.equal(model.rows[0].dominant, 1);
  assert.equal(model.rows[7].total, 93);
  assert.ok(model.rows[7].ratio < model.rows[0].ratio);
  assert.ok(model.rows[7].ratio > 1);
});

test('growth race series are positive and sorted by n', () => {
  const series = A.growthRace(['n', 'n2'], [1, 2, 4]);
  assert.equal(series.length, 2);
  assert.deepEqual(series[0].points, [[1, 1], [2, 2], [4, 4]]);
  assert.deepEqual(series[1].points, [[1, 1], [2, 4], [4, 16]]);
});
