const {test} = require('node:test');
const assert = require('node:assert/strict');

// Load the shared namespace in dependency order, then the lesson module.
require('../assets/js/lib/core.js');
require('../assets/js/lib/rng.js');
const Lab = require('../assets/js/lessons/bandits.js');
const B = Lab.lessons.bandits;

function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

function sum(values) {
  return values.reduce(function (total, value) { return total + value; }, 0);
}

test('argmax breaks ties toward the first index', () => {
  assert.equal(B.argmax([1, 3, 3, 2]), 1);
  assert.equal(B.argmax([5]), 0);
  assert.equal(B.argmax([]), -1);
});

test('sample-average recursion equals the arithmetic mean', () => {
  assert.deepEqual(B.sampleAverages([]), []);
  const estimates = B.sampleAverages([4, -2, 10, 3], 7);
  close(estimates[0], 4, 1e-12);
  close(estimates[1], 1, 1e-12);
  close(estimates[2], 4, 1e-12);
  close(estimates[3], 3.75, 1e-12);

  const values = [];
  const generator = Lab.rng(123);
  for (let i = 0; i < 50; i += 1) values.push(generator.normal(0, 1));
  const running = B.sampleAverages(values, -100);
  close(running[running.length - 1], sum(values) / values.length, 1e-12);

  assert.throws(() => B.sampleAverageStep(0, 0, 1), RangeError);
  assert.throws(() => B.sampleAverages([1, NaN]), TypeError);
});

test('constant-alpha weights include the initial estimate and sum to one', () => {
  const alpha = 0.1;
  const n = 10;
  const weights = B.constantAlphaWeights(alpha, n);
  close(weights.prior, Math.pow(0.9, 10), 1e-15);
  close(weights.sum, 1, 1e-12);
  close(weights.weights[n - 1], alpha, 1e-15);
  close(weights.weights[0], alpha * Math.pow(0.9, n - 1), 1e-15);

  const rewards = [1, 2, 3];
  const trace = B.constantAlphaTrace(rewards, 0.5, 10);
  const direct = Math.pow(0.5, 3) * 10 +
    0.5 * (Math.pow(0.5, 2) * 1 + 0.5 * 2 + 3);
  close(trace[2], direct, 1e-12);

  const zero = B.constantAlphaWeights(0, 4);
  assert.equal(zero.prior, 1);
  assert.deepEqual(zero.weights, [0, 0, 0, 0]);
  close(zero.sum, 1, 1e-15);

  const one = B.constantAlphaWeights(1, 4);
  assert.equal(one.prior, 0);
  assert.deepEqual(one.weights, [0, 0, 0, 1]);
  close(one.sum, 1, 1e-15);
});

test('epsilon-greedy probabilities sum to one and favour the greedy arm', () => {
  const probabilities = B.epsilonGreedyProbabilities(3, 0.3);
  close(probabilities[0], 0.8, 1e-12);
  close(probabilities[1], 0.1, 1e-12);
  close(probabilities[2], 0.1, 1e-12);
  close(sum(probabilities), 1, 1e-12);

  const ten = B.epsilonGreedyProbabilities(10, 0.1, 4);
  close(ten[4], 0.91, 1e-12);
  close(ten[0], 0.01, 1e-12);
  close(sum(ten), 1, 1e-12);

  assert.deepEqual(B.epsilonGreedyProbabilities(3, 0), [1, 0, 0]);
  const uniform = B.epsilonGreedyProbabilities(3, 1);
  uniform.forEach(value => close(value, 1 / 3, 1e-12));
  assert.deepEqual(B.epsilonGreedyProbabilities(1, 0.7), [1]);

  assert.throws(() => B.epsilonGreedyProbabilities(0, 0.1), RangeError);
  assert.throws(() => B.epsilonGreedyProbabilities(3, 1.1), RangeError);
  assert.throws(() => B.epsilonGreedyProbabilities(3, 0.1, 3), RangeError);
});

test('UCB scores use ln t and N(a), and untried arms come first', () => {
  const q = [0.5, 0.2, 0.4];
  const n = [3, 1, 5];
  const scores = B.ucbScores(q, n, 9, 2);
  const expected = [
    0.5 + 2 * Math.sqrt(Math.log(9) / 3),
    0.2 + 2 * Math.sqrt(Math.log(9) / 1),
    0.4 + 2 * Math.sqrt(Math.log(9) / 5)
  ];
  for (let i = 0; i < 3; i += 1) close(scores[i], expected[i], 1e-12);
  close(scores[0], 2.211617, 1e-6);
  close(scores[1], 3.164608, 1e-6);
  close(scores[2], 1.725813, 1e-6);
  assert.equal(B.ucbChoice(q, n, 9, 2), 1);

  const untried = B.ucbScores([0.5, 0.2], [0, 2], 5, 2);
  assert.equal(untried[0], Infinity);
  assert.equal(B.ucbChoice([0.5, 0.2], [0, 2], 5, 2), 0);

  assert.throws(() => B.ucbScores([1], [0], 5, -1), RangeError);
  assert.throws(() => B.ucbScores([1, 2], [1], 5, 1), RangeError);
});

test('UCB1 tries every arm once before using the confidence bound', () => {
  const agent = B.createAgent('ucb', {c: 2, q1: 0}, 4, Lab.rng(9));
  const actions = [];
  for (let i = 0; i < 4; i += 1) {
    const decision = agent.act();
    actions.push(decision.arm);
    agent.update(decision.arm, 0);
  }
  assert.deepEqual(actions, [0, 1, 2, 3]);
  assert.deepEqual(agent.N, [1, 1, 1, 1]);
});

test('softmax probabilities sum to one and reach the temperature limits', () => {
  const probabilities = B.softmaxProbabilities([1, 2, 3], 1);
  close(probabilities[2], 0.6652409557748219, 1e-12);
  close(sum(probabilities), 1, 1e-12);

  const flat = B.softmaxProbabilities([5, 5, 5], 0.7);
  flat.forEach(value => close(value, 1 / 3, 1e-12));

  const sharp = B.softmaxProbabilities([0, 1, 2], 0.01);
  assert.ok(sharp[2] > 0.999999);
  assert.ok(sharp[0] < 1e-40);

  const wide = B.softmaxProbabilities([0, 1, 2], 1e6);
  wide.forEach(value => close(value, 1 / 3, 1e-5));

  const stable = B.softmaxProbabilities([1000, 1001], 0.5);
  assert.ok(Number.isFinite(stable[0]) && Number.isFinite(stable[1]));
  close(sum(stable), 1, 1e-12);

  assert.throws(() => B.softmaxProbabilities([1, 2], 0), RangeError);
});

test('greedy locks onto the first arm in a hand-built deterministic bandit', () => {
  const bandit = {
    k: 2,
    means: [0, 1],
    bestArm: 1,
    bestMean: 1,
    pull(arm) { return this.means[arm]; }
  };
  const agent = B.createAgent('greedy', {q1: 0}, 2, Lab.rng(3));
  const trace = B.runBandit({bandit, agent, steps: 10});
  assert.deepEqual(trace.actions, new Array(10).fill(0));
  assert.deepEqual(trace.rewards, new Array(10).fill(0));
  close(trace.cumulativeRegret[9], 10, 1e-12);
});

test('Beta posterior updates are exact and counts are non-negative', () => {
  assert.deepEqual(B.betaUpdate(1, 1, true), {alpha: 2, beta: 1});
  assert.deepEqual(B.betaUpdate(2, 1, false), {alpha: 2, beta: 2});
  assert.throws(() => B.betaUpdate(0, 1, true), RangeError);

  const posterior = B.betaPosterior(1, 1, 2, 1);
  assert.equal(posterior.alpha, 3);
  assert.equal(posterior.beta, 2);
  close(posterior.mean, 0.6, 1e-12);
  close(posterior.variance, 0.04, 1e-12);

  const prior = B.betaPosterior(2, 5, 0, 0);
  close(prior.mean, 2 / 7, 1e-12);
  close(prior.variance, 10 / 392, 1e-12);

  assert.throws(() => B.betaPosterior(1, 1, -1, 0), RangeError);
  assert.throws(() => B.betaPosterior(0, 1, 0, 0), RangeError);
});

test('Beta density matches hand-computed values, including the boundaries', () => {
  close(B.betaPdf(0.5, 1, 1), 1, 1e-12);
  close(B.betaPdf(0.3, 2, 3), 1.764, 1e-10);
  assert.equal(B.betaPdf(0, 1, 9), 9);
  assert.equal(B.betaPdf(1, 9, 1), 9);
  assert.equal(B.betaPdf(0, 2, 3), 0);
  assert.equal(B.betaPdf(1, 2, 3), 0);
  assert.equal(B.betaPdf(1.2, 2, 3), 0);
});

test('Beta sampler has the right mean and variance at a fixed seed', () => {
  const generator = Lab.rng(2024);
  const n = 20000;
  let total = 0;
  let totalSquares = 0;
  for (let i = 0; i < n; i += 1) {
    const value = B.betaSample(generator, 2, 5);
    assert.ok(value > 0 && value < 1, 'sample must lie inside (0, 1)');
    total += value;
    totalSquares += value * value;
  }
  const mean = total / n;
  const variance = totalSquares / n - mean * mean;
  close(mean, 2 / 7, 0.01);
  close(variance, 10 / 392, 0.01);
});

test('gradient preference updates preserve the preference sum', () => {
  const preferences = [0.1, -0.2, 0];
  const updated = B.gradientPreferenceUpdate(preferences, 1, 1, 0, 0.1);
  close(sum(updated), sum(preferences), 1e-12);
  assert.ok(updated[1] > preferences[1]);
  assert.ok(updated[0] < preferences[0]);

  const explicit = B.gradientPreferenceUpdate([0, 0, 0], 1, 1, 0, 1, [0.2, 0.5, 0.3]);
  close(explicit[1], 0.5, 1e-12);
  close(explicit[0], -0.2, 1e-12);
  close(explicit[2], -0.3, 1e-12);
  close(sum(explicit), 0, 1e-12);
});

test('makeBandit is deterministic and respects the reward family', () => {
  const first = B.makeBandit(12, 10, 'gaussian');
  const second = B.makeBandit(12, 10, 'gaussian');
  assert.deepEqual(first.means, second.means);
  assert.equal(first.bestArm, B.argmax(first.means));
  assert.ok(Number.isFinite(first.pull(0)));

  const bernoulli = B.makeBandit(4, 6, 'bernoulli');
  bernoulli.means.forEach(value => assert.ok(value >= 0 && value <= 1));
  for (let i = 0; i < 20; i += 1) {
    const reward = bernoulli.pull(i % 6);
    assert.ok(reward === 0 || reward === 1);
  }
  assert.throws(() => B.makeBandit(1, 3, 'poisson'), RangeError);
});

test('runExperiment is deterministic, shaped, and has non-negative pseudo-regret', () => {
  const options = {
    kind: 'epsilon',
    params: {epsilon: 0.1, q1: 0},
    runs: 4,
    steps: 15,
    seedBase: 3,
    k: 10
  };
  const first = B.runExperiment(options);
  const second = B.runExperiment(options);
  assert.deepEqual(first.averageReward, second.averageReward);
  assert.deepEqual(first.optimalRate, second.optimalRate);
  assert.equal(first.averageReward.length, 15);
  assert.equal(first.optimalRate.length, 15);
  assert.equal(first.runs, 4);
  assert.equal(first.seedBase, 3);
  assert.equal(first.type, 'gaussian');
  first.averageReward.forEach(value => assert.ok(Number.isFinite(value)));
  first.optimalRate.forEach(value => assert.ok(value >= 0 && value <= 1));

  const other = B.runExperiment(Object.assign({}, options, {seedBase: 4}));
  assert.notDeepEqual(first.averageReward, other.averageReward);

  const thompson = B.simulateRun({seed: 5, kind: 'thompson', steps: 30, k: 3});
  assert.equal(thompson.type, 'bernoulli');
  assert.equal(thompson.rewards.length, 30);
  thompson.rewards.forEach(value => assert.ok(value === 0 || value === 1));
  for (let i = 0; i < thompson.cumulativeRegret.length; i += 1) {
    assert.ok(thompson.cumulativeRegret[i] >= 0);
    if (i > 0) assert.ok(thompson.cumulativeRegret[i] >= thompson.cumulativeRegret[i - 1]);
  }
});

test('Thompson frames are deterministic and their posteriors match their counts', () => {
  const options = {seed: 7, probs: [0.2, 0.5, 0.8], steps: 8};
  const first = B.thompsonFrames(options);
  const second = B.thompsonFrames(options);
  assert.deepEqual(first, second);
  assert.equal(first.length, 9);
  assert.equal(first[0].chosen, -1);
  assert.deepEqual(first[0].alpha, [1, 1, 1]);
  assert.deepEqual(first[0].beta, [1, 1, 1]);

  for (let i = 1; i < first.length; i += 1) {
    const frame = first[i];
    assert.ok(frame.chosen >= 0 && frame.chosen < 3);
    assert.ok(frame.reward === 0 || frame.reward === 1);
    let framePulls = 0;
    for (let arm = 0; arm < 3; arm += 1) {
      assert.equal(frame.alpha[arm], 1 + frame.counts[arm].success);
      assert.equal(frame.beta[arm], 1 + frame.counts[arm].failure);
      framePulls += frame.counts[arm].success + frame.counts[arm].failure;
    }
    assert.equal(framePulls, frame.step);
  }
});
