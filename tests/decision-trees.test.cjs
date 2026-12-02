'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/decision-trees.js');
const {
  XS, LABELS, classCounts, gini, entropy, impurity, candidateThresholds,
  splitCounts, splitScore, bestSplit, leafLabel, growTree, predictTree,
  treeError, varianceImpurity, bestRegressionSplit, splitFrames
} = Lab.lessons.decisionTrees;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('Gini and entropy hit the exact anchor values', () => {
  assert.equal(gini([4, 4]), 0.5);
  assert.equal(gini([3, 1]), 0.375);
  assert.equal(gini([1, 0]), 0);
  assert.equal(gini([0, 0]), 0);

  assert.equal(entropy([4, 4]), 1);
  close(entropy([3, 1]), 0.8112781244591328);
  assert.equal(entropy([1, 0]), 0);
  assert.equal(entropy([0, 0]), 0);

  assert.equal(impurity([3, 1], 'gini'), 0.375);
  close(impurity([3, 1], 'entropy'), entropy([3, 1]));
  assert.throws(() => impurity([1, 1], 'misclassification'), RangeError);
});

test('the running dataset has four rows per class and seven thresholds', () => {
  assert.deepEqual(classCounts(LABELS), [4, 4]);
  assert.deepEqual(candidateThresholds(XS), [1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5]);
  assert.deepEqual(candidateThresholds([1, 2, 2, 5]), [1.5, 3.5]);
});

test('the split at 4.5 has exact weighted Gini 3/8 and gain 1/8', () => {
  const split = splitCounts(XS, LABELS, 4.5);
  assert.deepEqual(split.left, [1, 3]);
  assert.deepEqual(split.right, [3, 1]);
  assert.deepEqual(split.leftLabels, [1, 0, 1, 1]);
  assert.deepEqual(split.rightLabels, [0, 0, 1, 0]);

  const score = splitScore(XS, LABELS, 4.5, 'gini');
  assert.equal(score.leftImpurity, 0.375);
  assert.equal(score.rightImpurity, 0.375);
  assert.equal(score.weighted, 0.375);
  assert.equal(score.gain, 0.125);
});

test('entropy ranks the same threshold but reports bits', () => {
  const score = splitScore(XS, LABELS, 4.5, 'entropy');
  close(score.leftImpurity, 0.8112781244591328);
  close(score.rightImpurity, 0.8112781244591328);
  close(score.weighted, 0.8112781244591328);
  close(score.gain, 0.18872187554086717);

  assert.equal(bestSplit(XS, LABELS, 'entropy').threshold, 4.5);
  assert.equal(bestSplit(XS, LABELS, 'gini').threshold, 4.5);
});

test('best split is 4.5 and ties go to the smaller threshold', () => {
  const best = bestSplit(XS, LABELS, 'gini');
  assert.equal(best.threshold, 4.5);
  assert.equal(best.weighted, 0.375);
  assert.equal(best.gain, 0.125);

  const symmetric = splitScore(XS, LABELS, 1.5, 'gini');
  const mirror = splitScore(XS, LABELS, 7.5, 'gini');
  close(symmetric.weighted, mirror.weighted);

  const four = [1, 0, 1, 1];
  assert.equal(leafLabel(four), 1);
  assert.equal(leafLabel([1, 0, 0, 1]), 0);
  assert.equal(leafLabel([1, 0]), 0);
});

test('greedy depths give the exact training-error table', () => {
  const errors = [0, 1, 2, 3].map(depth =>
    treeError(growTree(XS, LABELS, depth, 'gini'), XS, LABELS));
  assert.deepEqual(errors, [0.5, 0.25, 0.25, 0]);

  const depthOne = growTree(XS, LABELS, 1, 'gini');
  assert.equal(depthOne.threshold, 4.5);
  assert.equal(predictTree(depthOne, 1), 1);
  assert.equal(predictTree(depthOne, 2), 1);
  assert.equal(predictTree(depthOne, 7), 0);
  assert.equal(predictTree(depthOne, 8), 0);
  assert.equal(treeError(depthOne, XS, LABELS), 0.25);
});

test('regression impurity is variance and the best split minimises weighted MSE', () => {
  assert.equal(varianceImpurity([1, 2, 3, 10]), 12.5);
  const split = bestRegressionSplit([1, 2, 3, 4], [1, 2, 3, 10]);
  assert.equal(split.threshold, 3.5);
  assert.equal(split.weighted, 0.5);
  assert.equal(split.gain, 12);
});

test('the lab frames expose the root, every candidate and the chosen split', () => {
  const frames = splitFrames('gini');
  assert.equal(frames.length, 9);
  assert.equal(frames[0].kind, 'root');
  assert.equal(frames[0].split, null);
  assert.equal(frames[4].threshold, 4.5);
  assert.equal(frames[4].evaluated, 4);
  assert.equal(frames[4].split.weighted, 0.375);
  assert.equal(frames[8].kind, 'best');
  assert.equal(frames[8].threshold, 4.5);
  assert.equal(frames[8].best.threshold, 4.5);

  const entropyFrames = splitFrames('entropy');
  close(entropyFrames[8].split.weighted, 0.8112781244591328);
});
