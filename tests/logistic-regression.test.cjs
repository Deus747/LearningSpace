'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/logistic-regression.js');
const {
  DATASET, WEIGHT, INTERCEPT, sigmoid, logit, logLoss, boundary,
  predictPoint, confusion
} = Lab.lessons.logisticRegression;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('the sigmoid hits the exact anchor probabilities', () => {
  assert.equal(sigmoid(0), 0.5);
  close(sigmoid(Math.log(3)), 0.75);
  close(sigmoid(-Math.log(3)), 0.25);
  close(sigmoid(1), 0.7310585786300049);
  close(sigmoid(-1), 0.2689414213699951);
  close(sigmoid(40), 1);
  close(sigmoid(-40), 0);
});

test('sigmoid is symmetric and logit inverts it', () => {
  for (const z of [-4, -1.5, -0.2, 0, 0.2, 1.5, 4]) {
    close(sigmoid(z) + sigmoid(-z), 1);
    close(logit(sigmoid(z)), z);
  }
  assert.throws(() => logit(0), RangeError);
  assert.throws(() => logit(1), RangeError);
});

test('log loss is ln 2 at p = 0.5 and zero only for a confident correct answer', () => {
  close(logLoss([1], [0.5]), Math.log(2));
  close(logLoss([0], [0.5]), Math.log(2));
  assert.equal(logLoss([1], [1]), 0);
  assert.equal(logLoss([0], [0]), 0);
  assert.equal(logLoss([1], [0]), Infinity);
  assert.equal(logLoss([0], [1]), Infinity);
  close(logLoss([1, 0], [0.75, 0.25]), -Math.log(0.75));
  assert.equal(logLoss([], []), null);
  assert.throws(() => logLoss([1], [0.5, 0.5]), RangeError);
});

test('the mean log loss of the fixed model matches the worked example', () => {
  const probabilities = DATASET.xs.map(x => sigmoid(WEIGHT * x + INTERCEPT));
  close(logLoss(DATASET.labels, probabilities), 0.4354035202774728, 1e-12);
});

test('the one-feature boundary solves p = threshold exactly', () => {
  assert.equal(boundary(0.5, WEIGHT, INTERCEPT), 3);
  close(boundary(0.75, WEIGHT, INTERCEPT), (Math.log(3) + 4.5) / 1.5);
  close(sigmoid(WEIGHT * boundary(0.8, WEIGHT, INTERCEPT) + INTERCEPT), 0.8);
  assert.throws(() => boundary(0, WEIGHT, INTERCEPT), RangeError);
  assert.throws(() => boundary(0.5, 0, INTERCEPT), RangeError);
});

test('confusion counts at the default threshold are TP=5, FP=2, FN=1, TN=4', () => {
  const result = confusion(DATASET, 0.5, WEIGHT, INTERCEPT);
  assert.deepEqual(
    {tp: result.tp, fp: result.fp, fn: result.fn, tn: result.tn, n: result.n},
    {tp: 5, fp: 2, fn: 1, tn: 4, n: 12}
  );
  close(result.accuracy, 0.75);
  close(result.precision, 5 / 7);
  close(result.recall, 5 / 6);
  close(result.errorRate, 3 / 12);
});

test('moving the threshold trades false positives for false negatives', () => {
  const low = confusion(DATASET, 0.25, WEIGHT, INTERCEPT);
  assert.deepEqual([low.tp, low.fp, low.fn, low.tn], [6, 2, 0, 4]);
  close(low.recall, 1);

  const high = confusion(DATASET, 0.8, WEIGHT, INTERCEPT);
  assert.deepEqual([high.tp, high.fp, high.fn, high.tn], [4, 1, 2, 5]);
  close(high.precision, 0.8);
});

test('the threshold itself never changes the fitted probabilities', () => {
  const p = 0.5;
  assert.equal(predictPoint(3, WEIGHT, INTERCEPT, 0.5), 1);
  assert.equal(predictPoint(3, WEIGHT, INTERCEPT, 0.5001), 0);
  close(sigmoid(WEIGHT * 3 + INTERCEPT), p);
});

test('metrics with a zero denominator are null, not NaN', () => {
  const empty = confusion({xs: [], labels: []}, 0.5, WEIGHT, INTERCEPT);
  assert.equal(empty.n, 0);
  assert.equal(empty.accuracy, null);
  assert.equal(empty.precision, null);
  assert.equal(empty.recall, null);
});
