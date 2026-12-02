'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/regularization-bias-variance.js');
const {
  DATA, polyDesign, mse, ridgeFit, ridgeObjective, lassoObjective,
  softThreshold, ridgeSlope, predictRows
} = Lab.lessons.regularizationBiasVariance;

function close(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('polynomial design starts with the intercept and uses exact powers', () => {
  assert.deepEqual(polyDesign([2], 3), [[1, 2, 4, 8]]);
  assert.deepEqual(polyDesign([-1, 0.5], 2), [[1, -1, 1], [1, 0.5, 0.25]]);
  assert.deepEqual(polyDesign([2], 0), [[1]]);
  assert.throws(() => polyDesign([1], -1), RangeError);
});

test('the one-feature ridge slope matches the worked example', () => {
  close(ridgeSlope([1, 2], [1, 3], 0), 1.4);
  close(ridgeSlope([1, 2], [1, 3], 2), 1.0);
  close(ridgeSlope([1, 2], [1, 3], 5), 0.7);
  assert.throws(() => ridgeSlope([1], [1], -1), RangeError);
});

test('ridgeFit solves the penalised normal equations', () => {
  const design = [[1], [2]];
  close(ridgeFit(design, [1, 3], 0, {intercept: false})[0], 1.4);
  close(ridgeFit(design, [1, 3], 2, {intercept: false})[0], 1.0);
  close(ridgeFit(design, [1, 3], 5, {intercept: false})[0], 0.7);
});

test('the intercept is not penalised', () => {
  // X = [1 x], y = [1, 3], lambda = 2. Normal equations:
  // [[2, 3], [3, 7]] [b, w]^T = [4, 7]^T -> b = 1.4, w = 0.4.
  const weights = ridgeFit([[1, 1], [1, 2]], [1, 3], 2);
  close(weights[0], 1.4);
  close(weights[1], 0.4);

  const allPenalised = ridgeFit([[1, 1], [1, 2]], [1, 3], 2, {intercept: false});
  close(allPenalised[0], 0.3684210526315789);
  close(allPenalised[1], 0.8421052631578947);
});

test('ridge objective is half SSE plus half the L2 penalty', () => {
  close(ridgeObjective([[1], [2]], [1, 3], [1.4], 0, {intercept: false}), 0.1);
  close(ridgeObjective([[1], [2]], [1, 3], [1], 2, {intercept: false}), 1.5);
  close(ridgeObjective([[1], [2]], [1, 3], [0.7], 5, {intercept: false}), 2.55);
});

test('lasso objective uses the absolute-value penalty', () => {
  close(lassoObjective([[1], [2]], [1, 3], [1.4], 0.5, {intercept: false}), 0.8);
  close(lassoObjective([[1], [2]], [1, 3], [0], 5, {intercept: false}), 5);
});

test('soft threshold zeros small values and shrinks large ones by lambda', () => {
  assert.equal(softThreshold(3, 1), 2);
  assert.equal(softThreshold(-3, 1), -2);
  assert.equal(softThreshold(0.5, 1), 0);
  assert.equal(softThreshold(-0.5, 1), 0);
  assert.equal(softThreshold(0, 1), 0);
  assert.equal(softThreshold(3, 0), 3);
  assert.throws(() => softThreshold(1, -1), RangeError);
});

test('MSE is exact and empty input is null', () => {
  close(mse([1, 3], [1.4, 2.8]), 0.1);
  assert.equal(mse([], []), null);
  assert.equal(mse([2], [2]), 0);
  assert.throws(() => mse([1], [1, 2]), RangeError);
});

test('a larger ridge penalty never lowers training MSE', () => {
  const design = polyDesign(DATA.trainX, DATA.degree);
  let previous = -Infinity;
  for (const lambda of [0.0001, 0.001, 0.01, 0.1, 1, 10, 100]) {
    const weights = ridgeFit(design, DATA.trainY, lambda);
    const error = mse(DATA.trainY, predictRows(design, weights));
    assert.ok(error >= previous - 1e-12,
      'training MSE increased from ' + previous + ' to ' + error + ' at lambda ' + lambda);
    previous = error;
  }
});
