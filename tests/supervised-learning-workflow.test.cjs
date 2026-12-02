const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/supervised-learning-workflow.js');
const M = Lab.lessons.supervisedLearningWorkflow;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('the interleaved split is fixed, disjoint and has exact sizes', () => {
  const split = M.splitDataset(M.RECORDS);
  assert.deepEqual(split.train.map((row) => row.id), [1, 4, 5, 7, 8, 11]);
  assert.deepEqual(split.val.map((row) => row.id), [2, 6, 9]);
  assert.deepEqual(split.test.map((row) => row.id), [3, 10, 12]);
  assert.equal(split.train.length, 6);
  assert.equal(split.val.length, 3);
  assert.equal(split.test.length, 3);

  const ids = split.train.concat(split.val, split.test).map((row) => row.id);
  assert.equal(new Set(ids).size, 12);
  assert.deepEqual(ids.slice().sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('the ordered split uses rows 1-6, 7-9 and 10-12 and keeps no overlap', () => {
  const split = M.splitDataset(M.RECORDS, {mode: 'ordered'});
  assert.deepEqual(split.train.map((row) => row.id), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(split.val.map((row) => row.id), [7, 8, 9]);
  assert.deepEqual(split.test.map((row) => row.id), [10, 11, 12]);
  assert.equal(new Set(split.train.concat(split.val, split.test).map((row) => row.id)).size, 12);
});

test('means and population standard deviations are exact on the toy rows', () => {
  const split = M.splitDataset(M.RECORDS);
  const trainX = split.train.map((row) => row.x);
  const allX = M.RECORDS.map((row) => row.x);
  assert.equal(M.mean(trainX), 6);
  assert.equal(M.mean(allX), 6.5);
  close(M.populationSd(trainX) ** 2, 10);
  close(M.populationSd(trainX), Math.sqrt(10));
  close(M.populationSd(allX) ** 2, 143 / 12);
  assert.equal(M.populationSd([2, 2, 2]), 0);
  assert.ok(Number.isNaN(M.mean([])));
});

test('the majority baseline and its per-split accuracy are exact', () => {
  const split = M.splitDataset(M.RECORDS);
  assert.equal(M.majorityLabel(split.train), 0);
  assert.equal(M.accuracy(split.train, 0), 0.5);
  close(M.accuracy(split.val, 0), 1 / 3);
  close(M.accuracy(split.test, 0), 2 / 3);
  assert.equal(M.majorityLabel([{y: 1}, {y: 1}, {y: 0}]), 1);
  assert.equal(M.majorityLabel([{y: 0}, {y: 1}]), 0);
});

test('threshold accuracy and validation selection are exact', () => {
  const split = M.splitDataset(M.RECORDS);
  assert.equal(M.accuracyAtThreshold(split.train, 5), 3 / 6);
  assert.equal(M.accuracyAtThreshold(split.train, 7), 4 / 6);
  assert.equal(M.accuracyAtThreshold(split.train, 9), 4 / 6);
  assert.equal(M.accuracyAtThreshold(split.val, 5), 1);
  close(M.accuracyAtThreshold(split.test, 5), 2 / 3);
  close(M.accuracyAtThreshold(split.val, 7), 2 / 3);
  close(M.accuracyAtThreshold(split.val, 9), 2 / 3);

  const selected = M.selectThreshold(split.train, split.val, [5, 7, 9]);
  assert.equal(selected.threshold, 5);
  assert.equal(selected.valAccuracy, 1);
  assert.equal(selected.trainAccuracy, 3 / 6);

  const tied = M.selectThreshold([{x: 1, y: 0}], [{x: 1, y: 1}], [9, 5]);
  assert.equal(tied.threshold, 5);
});

test('a copied training row inflates the test score and is flagged', () => {
  const clean = M.splitDataset(M.RECORDS);
  const leaked = M.splitDataset(M.RECORDS, {duplicate: true});
  assert.equal(leaked.test.length, 4);
  assert.equal(leaked.test[3].id, 13);
  assert.equal(leaked.test[3].sourceId, 11);
  close(M.accuracyAtThreshold(leaked.test, 5), 0.75);
  assert.deepEqual(M.auditLeakage(clean, 'train'), []);
  const issues = M.auditLeakage(leaked, 'train');
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, 'duplicate');
  assert.match(issues[0].message, /row 13 copies training row 11/);
});

test('fitting the scaler on all rows is flagged as preprocessing leakage', () => {
  const clean = M.splitDataset(M.RECORDS);
  const issues = M.auditLeakage(clean, 'all');
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, 'preprocessing');
  const both = M.auditLeakage(M.splitDataset(M.RECORDS, {duplicate: true}), 'all');
  assert.deepEqual(both.map((issue) => issue.code), ['preprocessing', 'duplicate']);
});

test('buildFrames returns six frames with consistent exact results', () => {
  const frames = M.buildFrames({mode: 'interleaved', duplicate: false, scalerScope: 'train'});
  assert.equal(frames.length, 6);
  assert.deepEqual(frames.map((frame) => frame.kind), ['data', 'split', 'preprocess', 'baseline', 'select', 'test']);
  const testFrame = frames[5];
  assert.equal(testFrame.selection.threshold, 5);
  close(testFrame.testAccuracy, 2 / 3);
  close(testFrame.honestAccuracy, 2 / 3);
  assert.deepEqual(testFrame.leakage, []);
  assert.match(testFrame.message, /66\.7%/);

  const leaky = M.buildFrames({mode: 'ordered', duplicate: true, scalerScope: 'all'});
  assert.equal(leaky.length, 6);
  assert.equal(leaky[5].leakage.length, 2);
  close(leaky[5].testAccuracy, 0.75);
  assert.match(leaky[1].message, /biased by row order/);
});
