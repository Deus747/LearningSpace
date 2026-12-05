const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-analysis-empirical.js');
const E = Lab.dsa.empirical;

test('an exact power law fits its exponent with zero residual', () => {
  for (const [id, exponent] of [['linear', 1], ['quadratic', 2]]) {
    const result = E.fitModel(id, E.rangeNs(8, 256));
    assert.ok(Math.abs(result.slope - exponent) < 1e-12);
    assert.ok(result.maxAbsResidual < 1e-12);
    assert.ok(Math.abs(result.r2 - 1) < 1e-12);
  }
});

test('a lower-order term biases the fitted exponent downward', () => {
  const wide = E.biasSeries('quadraticPlus', 8, 256);
  assert.ok(Math.abs(wide.slope - 1.9693647049984737) < 1e-12);
  assert.equal(wide.leading, 2);
  assert.ok(wide.bias < 0);
  const narrow = E.biasSeries('quadraticPlus', 8, 32);
  assert.ok(Math.abs(narrow.slope - 1.9372345589580702) < 1e-12);
  const heavy = E.biasSeries('quadraticPlus100', 8, 32);
  assert.ok(Math.abs(heavy.slope - 1.1447533085974928) < 1e-12);
  assert.ok(heavy.slope < narrow.slope);
  const wideHeavy = E.biasSeries('quadraticPlus100', 8, 1024);
  assert.ok(wideHeavy.slope > heavy.slope);
  assert.ok(wideHeavy.slope < 2);
});

test('the fit residuals sum to zero and predict every point', () => {
  const result = E.fitModel('quadraticPlus', E.rangeNs(8, 256));
  const sum = result.rows.reduce((total, row) => total + row.residual, 0);
  assert.ok(Math.abs(sum) < 1e-12);
  assert.ok(result.rows.every((row) => Math.abs(row.residual - (Math.log(row.y) - (result.intercept + result.slope * Math.log(row.x)))) < 1e-12));
});

test('doubling ratios approach the leading power from below', () => {
  assert.ok(Math.abs(E.ratioAt('quadraticPlus', 16) - 3.8823529411764706) < 1e-12);
  assert.ok(Math.abs(E.ratioAt('quadraticPlus', 1024) - 3.998048780487805) < 1e-12);
  assert.ok(Math.abs(E.ratioAt('quadratic', 16) - 4) < 1e-12);
  assert.equal(E.ratioAt('linear', 16), 2);
  assert.equal(E.ratioAt('log', 16), 1.25);
  const rows = E.ratioSeries('quadraticPlus', [8, 16, 32]);
  assert.deepEqual(rows.map((row) => row.count), [72, 272, 1056]);
  assert.ok(Math.abs(rows[0].ratio - 3.7777777777777777) < 1e-12);
  assert.ok(Math.abs(rows[1].ratio - 3.8823529411764706) < 1e-12);
  assert.ok(Math.abs(rows[2].ratio - 3.9393939393939394) < 1e-12);
  assert.ok(Math.abs(rows[2].implied - 1.9779736936700012) < 1e-12);
});

test('a logarithm masquerades as a shrinking power on a finite range', () => {
  const narrow = E.hiddenLog(256, 4096);
  assert.ok(Math.abs(narrow.logSlope - 0.14594316186372977) < 1e-12);
  assert.ok(Math.abs(narrow.powerSlope - narrow.logSlope) < 1e-9);
  assert.ok(narrow.endRatio < 1.001 && narrow.endRatio > 0.99);
  const wide = E.hiddenLog(256, 65536);
  assert.ok(wide.logSlope < narrow.logSlope);
  assert.ok(wide.logSlope > 0.12 && wide.logSlope < 0.13);
  assert.ok(wide.endRatio < 0.995);
});

test('range helper returns powers of two only for power-of-two bounds', () => {
  assert.deepEqual(E.rangeNs(8, 256), [8, 16, 32, 64, 128, 256]);
  assert.deepEqual(E.rangeNs(16, 32), [16, 32]);
  assert.equal(E.rangeNs(16, 128).length, 4);
});
