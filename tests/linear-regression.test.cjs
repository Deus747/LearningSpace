const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
require('../assets/js/lib/plots.js');
const Lab = require('../assets/js/lessons/linear-regression.js');
const L = Lab.lessons.linearRegression;

const XS = [0, 1, 2, 3, 4];
const YS = [1, 3, 2, 5, 4];

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('the closed-form least-squares fit is exact on the worked data', () => {
  const fit = L.leastSquares(XS, YS);
  close(fit.slope, 0.8);
  close(fit.intercept, 1.4);
  close(fit.sse, 3.6);
  close(fit.r2, 0.64);
});

test('predictions and residuals match the worked table', () => {
  const predictions = XS.map((x) => L.predict(1.4, 0.8, x));
  [1.4, 2.2, 3, 3.8, 4.6].forEach((value, index) => close(predictions[index], value));
  const rows = L.residualRows(XS, YS, 1.4, 0.8);
  const expected = [-0.4, 0.8, -1, 1.2, -0.6];
  rows.forEach((row, index) => {
    close(row.predicted, predictions[index]);
    close(row.residual, expected[index]);
    close(row.residual, YS[index] - row.predicted);
  });
});

test('SSE and R-squared are exact for the default, mean and zero lines', () => {
  close(L.sse(XS, YS, 2, 0.5), 4.5);
  close(L.rSquared(XS, YS, 2, 0.5), 0.55);
  close(L.sse(XS, YS, 0, 0), 55);
  close(L.rSquared(XS, YS, 0, 0), -4.5);
  close(L.sse(XS, YS, 3, 0), 10);
  close(L.rSquared(XS, YS, 3, 0), 0);
  assert.equal(L.sst(YS), 10);
});

test('least-squares residuals satisfy both normal-equation identities', () => {
  const fit = L.leastSquares(XS, YS);
  const errors = L.residuals(XS, YS, fit.intercept, fit.slope);
  close(errors.reduce((total, value) => total + value, 0), 0);
  close(XS.reduce((total, x, index) => total + x * errors[index], 0), 0);
  close(L.mean(errors), 0);
});

test('R-squared is undefined when the target has no variation', () => {
  assert.ok(Number.isNaN(L.rSquared([0, 1, 2], [4, 4, 4], 4, 0)));
  assert.ok(Number.isNaN(L.sst([])));
});

test('a constant feature has no identified slope', () => {
  assert.throws(() => L.leastSquares([2, 2, 2], [1, 2, 3]), /no variation/);
  assert.throws(() => L.leastSquares([0], [1]), /at least two/);
  assert.throws(() => L.residuals([0, 1], [1], 0, 1), /same length/);
});
