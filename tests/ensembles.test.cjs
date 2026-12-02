'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/ensembles.js');
const {
  XS, LABELS, stumpPredict, weightedError, bestStump, alphaFor,
  updateWeights, ensembleScores, voteLabel, majorityVote, baggingVariance,
  adaboostFrames
} = Lab.lessons.ensembles;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('a stump predicts by threshold and polarity', () => {
  assert.equal(stumpPredict(3.5, 1, 1), -1);
  assert.equal(stumpPredict(3.5, 1, 3), -1);
  assert.equal(stumpPredict(3.5, 1, 4), 1);
  assert.equal(stumpPredict(3.5, -1, 1), 1);
  assert.equal(stumpPredict(3.5, -1, 4), -1);

  const uniform = XS.map(() => 1 / 8);
  assert.equal(weightedError(3.5, 1, XS, LABELS, uniform), 1 / 8);
  assert.equal(weightedError(4.5, -1, XS, LABELS, uniform), 6 / 8);
});

test('the first stump has weighted error 1/8 and exact uniform predictions', () => {
  const uniform = XS.map(() => 1 / 8);
  const stump = bestStump(XS, LABELS, uniform);
  assert.equal(stump.threshold, 3.5);
  assert.equal(stump.polarity, 1);
  assert.equal(stump.error, 1 / 8);
  assert.deepEqual(stump.predictions, [-1, -1, -1, 1, 1, 1, 1, 1]);

  // The mirror split at 5.5 ties on error, but the smaller threshold wins.
  assert.equal(weightedError(5.5, 1, XS, LABELS, uniform), 1 / 8);
});

test('the AdaBoost vote weight is ½ ln((1−ε)/ε)', () => {
  close(alphaFor(1 / 8), Math.log(7) / 2);
  close(alphaFor(1 / 14), Math.log(13) / 2);
  close(alphaFor(3 / 13), Math.log(10 / 3) / 2);
  assert.equal(alphaFor(0.5), 0);
  assert.equal(alphaFor(0), Infinity);
  assert.throws(() => alphaFor(0.6), RangeError);
  assert.throws(() => alphaFor(-0.1), RangeError);
});

test('the first weight update puts 1/2 on the single mistake', () => {
  const uniform = XS.map(() => 1 / 8);
  const predictions = [-1, -1, -1, 1, 1, 1, 1, 1];
  const update = updateWeights(uniform, LABELS, predictions, Math.log(7) / 2);

  close(update.weights[4], 0.5);
  for (let i = 0; i < 8; i += 1) {
    if (i !== 4) close(update.weights[i], 1 / 14);
  }
  close(update.normaliser, Math.sqrt(7) / 4);
  close(update.weights.reduce((a, b) => a + b, 0), 1);
});

test('three rounds give the exact landmarks from the worked example', () => {
  const frames = adaboostFrames(3);
  assert.equal(frames.length, 4);
  assert.equal(frames[0].round, 0);
  assert.equal(frames[0].stump, null);
  assert.deepEqual(frames[0].weightsAfter, XS.map(() => 1 / 8));

  const one = frames[1];
  assert.equal(one.stump.threshold, 3.5);
  assert.equal(one.stump.polarity, 1);
  close(one.error, 1 / 8);
  close(one.alpha, Math.log(7) / 2);
  close(one.weightsAfter[4], 0.5);
  close(one.weightsAfter[0], 1 / 14);
  assert.equal(one.ensembleError, 1 / 8);

  const two = frames[2];
  assert.equal(two.stump.threshold, 5.5);
  assert.equal(two.stump.polarity, 1);
  close(two.error, 1 / 14);
  close(two.alpha, Math.log(13) / 2);
  close(two.weightsAfter[3], 0.5);
  close(two.weightsAfter[4], 7 / 26);
  close(two.weightsAfter[0], 1 / 26);
  assert.equal(two.ensembleError, 1 / 8);

  const three = frames[3];
  assert.equal(three.stump.threshold, 4.5);
  assert.equal(three.stump.polarity, -1);
  close(three.error, 3 / 13);
  close(three.alpha, Math.log(10 / 3) / 2);
  close(three.weightsAfter[3], 13 / 40);
  close(three.weightsAfter[4], 7 / 40);
  close(three.weightsAfter[0], 1 / 12);
  assert.equal(three.ensembleError, 0);
  assert.deepEqual(three.votes, LABELS);
});

test('the final signed vote at x = 4 is exactly ½ ln(70/39)', () => {
  const frames = adaboostFrames(3);
  const final = frames[3];
  close(final.scores[3], 0.5 * Math.log(70 / 39));
  close(final.scores[0], 0.5 * Math.log(10 / 273));
  close(final.scores[4], 0.5 * Math.log(21 / 130));
  assert.ok(final.scores[3] > 0);
  assert.ok(final.scores[0] < 0);
  assert.ok(final.scores[4] < 0);
});

test('vote helpers and the variance formula keep their edge cases', () => {
  assert.equal(voteLabel(0.001), 1);
  assert.equal(voteLabel(-0.001), -1);
  assert.equal(voteLabel(0), 0);
  assert.equal(majorityVote([1, 1, -1]), 1);
  assert.equal(majorityVote([-1, -1, 1]), -1);
  assert.equal(majorityVote([1, -1]), 0);

  assert.equal(baggingVariance(0, 1, 10), 0.1);
  assert.equal(baggingVariance(0.5, 1, 1), 1);
  assert.equal(baggingVariance(0.5, 1, 100), 0.505);
  assert.equal(baggingVariance(1, 1, 100), 1);
});

test('ensembleScores sums alpha times the stump vote', () => {
  const stumps = [
    {threshold: 3.5, polarity: 1, alpha: Math.log(7) / 2},
    {threshold: 5.5, polarity: 1, alpha: Math.log(13) / 2}
  ];
  const scores = ensembleScores(stumps, [1, 4, 5, 6]);
  close(scores[0], -(Math.log(7) + Math.log(13)) / 2);
  close(scores[1], (Math.log(7) - Math.log(13)) / 2);
  close(scores[2], (Math.log(7) - Math.log(13)) / 2);
  close(scores[3], (Math.log(7) + Math.log(13)) / 2);
});
