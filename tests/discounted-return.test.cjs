const {test} = require('node:test');
const assert = require('node:assert/strict');

// Load the shared namespace in dependency order, then the lesson module.
require('../assets/js/lib/core.js');
require('../assets/js/lib/rng.js');
const Lab = require('../assets/js/lessons/discounted-return.js');
const L = Lab.lessons.discountedReturn;

function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('discounted contributions and returns for the running example', () => {
  const rewards = [-1, -1, 10];
  const cases = [[0, -1], [0.5, 1], [0.9, 6.2], [1, 8]];
  for (const [gamma, expected] of cases) {
    const contributions = L.discountedContributions(rewards, gamma);
    assert.equal(contributions.length, 3);
    close(contributions.reduce((sum, value) => sum + value, 0), expected);
    close(L.discountedReturn(rewards, gamma), expected);
  }
  assert.deepEqual(L.discountedContributions([], 0.9), []);
  assert.equal(L.discountedReturn([], 0.9), 0);
  close(L.discountedReturn([1, 0, 0, 5], 0.9), 4.645);
  assert.throws(() => L.discountedReturn([1], 1.001), RangeError);
});

test('returns-to-go recursion equals the direct sum for random reward lists', () => {
  const generator = Lab.rng(1234);
  for (let trial = 0; trial < 25; trial += 1) {
    const n = generator.int(0, 9);
    const rewards = [];
    for (let i = 0; i < n; i += 1) {
      rewards.push(Math.round((generator.next() * 20 - 10) * 100) / 100);
    }
    const gamma = Math.round(generator.next() * 100) / 100;
    const got = L.returnsToGo(rewards, gamma);
    assert.equal(got.length, n);
    for (let t = 0; t < n; t += 1) {
      let direct = 0;
      for (let k = 0; k < n - t; k += 1) {
        direct += Math.pow(gamma, k) * rewards[t + k];
      }
      close(got[t], direct);
    }
  }
  assert.deepEqual(L.returnsToGo([], 0.9), []);
  const four = L.returnsToGo([1, 0, 0, 5], 0.9);
  const expected = [4.645, 4.05, 4.5, 5];
  for (let t = 0; t < four.length; t += 1) close(four[t], expected[t], 1e-12);
});

test('effective horizon matches the hand-computed geometric values', () => {
  assert.equal(L.effectiveHorizon(0.5, 0.125), 3);
  assert.equal(L.effectiveHorizon(0.9, 0.01), 44);
  assert.equal(L.effectiveHorizon(0.99, 0.001), 688);
  assert.equal(L.effectiveHorizon(0.5, 0.5), 1);
  assert.equal(L.effectiveHorizon(0.9, 0.9), 1);
  assert.equal(L.effectiveHorizon(0, 0.5), 1);
  assert.equal(L.effectiveHorizon(1, 0.01), Infinity);
  assert.equal(L.effectiveHorizon(1, 0.5), Infinity);
});

test('unit-reward closed form and gamma = 1', () => {
  for (const gamma of [0, 0.5, 0.9, 0.99]) {
    for (const steps of [0, 1, 5, 10]) {
      let direct = 0;
      for (let k = 0; k < steps; k += 1) direct += Math.pow(gamma, k);
      close(L.unitRewardReturn(steps, gamma), direct);
    }
  }
  close(L.unitRewardReturn(5, 0.9), 4.0951, 1e-12);
  assert.equal(L.unitRewardReturn(5, 1), 5);
  assert.equal(L.unitRewardReturn(0, 1), 0);
});

test('backward frames fill G_t from right to left and end at the forward sum', () => {
  const frames = L.backwardReturnFrames([-1, -1, 10], 0.9);
  assert.equal(frames.length, 4);
  assert.equal(frames[0].t, null);
  assert.equal(frames[0].g0, null);
  assert.deepEqual(frames[0].computed, [null, null, null]);

  assert.equal(frames[1].t, 2);
  assert.equal(frames[1].computed[0], null);
  assert.equal(frames[1].computed[1], null);
  close(frames[1].computed[2], 10);

  assert.equal(frames[2].t, 1);
  assert.equal(frames[2].computed[0], null);
  close(frames[2].computed[1], 8);
  close(frames[2].computed[2], 10);

  assert.equal(frames[3].t, 0);
  close(frames[3].computed[0], 6.2);
  close(frames[3].computed[1], 8);
  close(frames[3].computed[2], 10);
  close(frames[3].g0, 6.2);
  close(frames[3].g0, L.discountedReturn([-1, -1, 10], 0.9));
  assert.equal(frames[3].phase, 'done');

  const single = L.backwardReturnFrames([5], 0.9);
  assert.equal(single.length, 2);
  close(single[1].computed[0], 5);
  close(single[1].g0, 5);

  const empty = L.backwardReturnFrames([], 0.9);
  assert.equal(empty.length, 1);
  assert.equal(empty[0].g0, 0);
  assert.deepEqual(empty[0].computed, []);
});

test('backward frames agree with the forward sum for random lists', () => {
  const generator = Lab.rng(99);
  for (let trial = 0; trial < 15; trial += 1) {
    const n = generator.int(0, 10);
    const rewards = [];
    for (let i = 0; i < n; i += 1) {
      rewards.push(Math.round((generator.next() * 10 - 5) * 10) / 10);
    }
    const gamma = Math.round(generator.next() * 100) / 100;
    const frames = L.backwardReturnFrames(rewards, gamma);
    const last = frames[frames.length - 1];
    close(last.g0, L.discountedReturn(rewards, gamma));
  }
});

test('rollout frames are deterministic, terminal, and consistent with returns-to-go', () => {
  const mdp = L.DEFAULT_MDP;
  const policy = L.DEFAULT_POLICY;
  const first = L.rolloutFrames(mdp, policy, 0.9, 7);
  const second = L.rolloutFrames(mdp, policy, 0.9, 7);
  assert.deepEqual(first, second);

  assert.equal(first[0].step, 0);
  assert.equal(first[0].state, 'A');
  assert.equal(first[0].done, false);

  const last = first[first.length - 1];
  assert.equal(last.done, true);
  assert.equal(last.state, 'T');
  assert.ok(last.rewards.length >= 1);
  close(last.g0, L.discountedReturn(last.rewards, 0.9));
  close(last.g0, L.returnsToGo(last.rewards, 0.9)[0]);

  // Gamma changes the return, never the sampled path.
  const lower = L.rolloutFrames(mdp, policy, 0.5, 7);
  const lowerLast = lower[lower.length - 1];
  assert.deepEqual(lowerLast.rewards, last.rewards);
  close(lowerLast.g0, L.discountedReturn(lowerLast.rewards, 0.5));

  // The safe action is deterministic, so this checks policy/action selection.
  const safe = L.rolloutFrames(mdp, {A: 'safe', B: 'finish'}, 0.9, 3);
  assert.equal(safe.length, 2);
  assert.deepEqual(safe[1].rewards, [1]);
  assert.equal(safe[1].state, 'T');
  close(safe[1].g0, 1);
  assert.equal(safe[1].done, true);
});

test('invalid MDP or missing policy actions fail loudly', () => {
  assert.throws(() => L.rolloutFrames(L.DEFAULT_MDP, {}, 0.9, 1), /action/i);
  assert.throws(() => L.rolloutFrames({start: 'X', states: [], actions: {}}, {}, 0.9, 1), /start/i);
});
