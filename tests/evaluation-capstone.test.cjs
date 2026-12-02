'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/evaluation-capstone.js');
const {
  DATASET, THRESHOLD_DEFAULT, confusionAt, metricsFromCounts, evaluate, rocPoints, rocAuc
} = Lab.lessons.evaluationCapstone;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('the fixed dataset has six positives and six negatives', () => {
  assert.equal(DATASET.scores.length, 12);
  assert.equal(DATASET.labels.filter(label => label === 1).length, 6);
  assert.equal(THRESHOLD_DEFAULT, 0.5);
});

test('the default threshold produces TP=4, FP=2, FN=2, TN=4', () => {
  const result = confusionAt(0.5);
  assert.deepEqual(
    {tp: result.tp, fp: result.fp, fn: result.fn, tn: result.tn,
      n: result.n, positives: result.positives, negatives: result.negatives,
      predictedPositive: result.predictedPositive, predictedNegative: result.predictedNegative},
    {tp: 4, fp: 2, fn: 2, tn: 4, n: 12, positives: 6, negatives: 6,
      predictedPositive: 6, predictedNegative: 6}
  );
});

test('metrics at the default threshold are all two thirds', () => {
  const result = evaluate(0.5);
  close(result.accuracy, 2 / 3);
  close(result.precision, 2 / 3);
  close(result.recall, 2 / 3);
  close(result.f1, 2 / 3);
  close(result.specificity, 2 / 3);
  close(result.fpr, 1 / 3);
  close(result.balancedAccuracy, 2 / 3);
  close(result.prevalence, 0.5);
  close(result.tpr, 2 / 3);
});

test('the threshold comparison uses score >= threshold', () => {
  const at = confusionAt(0.3);
  assert.deepEqual([at.tp, at.fp, at.fn, at.tn], [6, 4, 0, 2]);
  const above = confusionAt(0.31);
  assert.deepEqual([above.tp, above.fp, above.fn, above.tn], [5, 4, 1, 2]);
  const top = confusionAt(1);
  assert.deepEqual([top.tp, top.fp, top.fn, top.tn], [0, 0, 6, 6]);
});

test('lowering the threshold can only raise recall on the fixed scores', () => {
  const thresholds = [1, 0.96, 0.9, 0.81, 0.8, 0.72, 0.61, 0.56, 0.5, 0.46, 0.31, 0.3, 0.05];
  let previous = -1;
  for (const threshold of thresholds) {
    const result = evaluate(threshold);
    assert.ok(result.recall >= previous,
      'recall should not fall when the threshold moves from ' + previous + ' to ' + result.recall);
    previous = result.recall;
  }
});

test('precision is undefined when no row is predicted positive', () => {
  const result = evaluate(1);
  close(result.accuracy, 0.5);
  close(result.recall, 0);
  close(result.f1, 0);
  close(result.specificity, 1);
  assert.equal(result.precision, null);
  assert.equal(result.fpr, 0);
  close(result.balancedAccuracy, 0.5);
});

test('all-positive predictions have perfect recall and zero specificity', () => {
  const result = evaluate(0.05);
  assert.deepEqual([result.tp, result.fp, result.fn, result.tn], [6, 6, 0, 0]);
  close(result.accuracy, 0.5);
  close(result.precision, 0.5);
  close(result.recall, 1);
  close(result.f1, 2 / 3);
  close(result.specificity, 0);
  assert.equal(result.fpr, 1);
});

test('the high threshold trades precision for recall exactly', () => {
  const result = evaluate(0.9);
  assert.deepEqual([result.tp, result.fp, result.fn, result.tn], [1, 0, 5, 6]);
  close(result.accuracy, 7 / 12);
  close(result.precision, 1);
  close(result.recall, 1 / 6);
  close(result.f1, 2 / 7);
  close(result.specificity, 1);
  close(result.balancedAccuracy, 7 / 12);
});

test('metrics handle absent denominators and empty inputs explicitly', () => {
  const noNegatives = metricsFromCounts({tp: 2, fp: 0, fn: 0, tn: 0});
  close(noNegatives.precision, 1);
  close(noNegatives.recall, 1);
  close(noNegatives.f1, 1);
  assert.equal(noNegatives.specificity, null);
  assert.equal(noNegatives.fpr, null);
  assert.equal(noNegatives.balancedAccuracy, null);

  const noTrueNegatives = metricsFromCounts({tp: 2, fp: 1, fn: 0, tn: 0});
  close(noTrueNegatives.specificity, 0);
  close(noTrueNegatives.fpr, 1);
  close(noTrueNegatives.balancedAccuracy, 0.5);
  close(noTrueNegatives.f1, 0.8);

  const empty = metricsFromCounts({tp: 0, fp: 0, fn: 0, tn: 0});
  for (const key of ['accuracy', 'precision', 'recall', 'f1', 'specificity', 'fpr', 'prevalence']) {
    assert.equal(empty[key], null, key + ' should be null for an empty matrix');
  }
  assert.equal(empty.tpr, null);
  assert.equal(empty.balancedAccuracy, null);
});

test('ROC points start at (0,0), end at (1,1) and include the default operating point', () => {
  const points = rocPoints(DATASET);
  assert.equal(points.length, 13);
  assert.deepEqual([points[0].fpr, points[0].tpr], [0, 0]);
  assert.deepEqual([points[points.length - 1].fpr, points[points.length - 1].tpr], [1, 1]);
  const point = points.find(item => item.threshold === 0.55);
  close(point.fpr, 1 / 3);
  close(point.tpr, 2 / 3);
  const operating = evaluate(0.5);
  close(operating.fpr, 1 / 3);
  close(operating.tpr, 2 / 3);
  for (let i = 1; i < points.length; i += 1) {
    assert.ok(points[i].fpr >= points[i - 1].fpr);
    assert.ok(points[i].tpr >= points[i - 1].tpr);
  }
});

test('AUC is the exact pairwise area 7/9', () => {
  close(rocAuc(DATASET), 7 / 9);
  assert.equal(rocAuc(DATASET) > 0.5, true);
  assert.equal(rocAuc(DATASET) < 1, true);
});

test('AUC handles perfect, reversed and tied rankings', () => {
  close(rocAuc({scores: [0.9, 0.8], labels: [1, 0]}), 1);
  close(rocAuc({scores: [0.1, 0.2], labels: [1, 0]}), 0);
  close(rocAuc({scores: [0.9, 0.9], labels: [1, 0]}), 0.5);
});

test('confusion counts are monotone as the threshold falls', () => {
  const high = evaluate(0.9);
  const low = evaluate(0.3);
  assert.ok(low.tp >= high.tp);
  assert.ok(low.fp >= high.fp);
  assert.ok(low.fn <= high.fn);
  assert.ok(low.tn <= high.tn);
});

test('invalid datasets and counts are rejected', () => {
  assert.throws(() => confusionAt(NaN), TypeError);
  assert.throws(() => confusionAt(0.5, {scores: [0.1], labels: [0, 1]}), RangeError);
  assert.throws(() => confusionAt(0.5, {scores: [0.1], labels: [2]}), RangeError);
  assert.throws(() => confusionAt(0.5, {scores: ['0.1'], labels: [1]}), TypeError);
  assert.throws(() => rocPoints({scores: [0.2, 0.3], labels: [1, 1]}), RangeError);
  assert.throws(() => metricsFromCounts({tp: -1, fp: 0, fn: 0, tn: 0}), RangeError);
  assert.throws(() => metricsFromCounts({tp: 1.5, fp: 0, fn: 0, tn: 0}), RangeError);
});
