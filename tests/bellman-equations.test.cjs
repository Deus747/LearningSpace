'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

// Load the shared namespace in dependency order, then the lesson module.
require('../assets/js/lib/core.js');
require('../assets/js/lib/grid-viz.js');
const Lab = require('../assets/js/lessons/bellman-equations.js');
const L = Lab.lessons.bellmanEquations;

function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

function closeVector(actual, expected, tolerance = 1e-9) {
  assert.equal(actual.length, expected.length);
  for (let i = 0; i < actual.length; i += 1) close(actual[i], expected[i], tolerance);
}

function maze3(gamma = 0.9) {
  const spec = L.gridPreset('maze3');
  spec.gamma = gamma;
  return Lab.makeGridworld(spec);
}

test('solveLinear solves known systems and rejects bad input', () => {
  closeVector(L.solveLinear([[2, 1], [1, 3]], [5, 10]), [1, 3], 1e-12);
  closeVector(L.solveLinear([[0, 1], [1, 0]], [1, 2]), [2, 1], 1e-12);
  closeVector(L.solveLinear(
    [[2, 1, 0], [1, 3, 1], [0, 1, 2]],
    [4, 10, 8]
  ), [1, 2, 3], 1e-12);
  closeVector(L.solveLinear([[2, 0, 0], [0, 4, 0], [0, 0, 5]], [2, 8, 10]), [1, 2, 2], 1e-12);

  assert.throws(() => L.solveLinear([[1, 2], [2, 4]], [1, 2]), RangeError);
  assert.throws(() => L.solveLinear([[1, 2]], [1]), TypeError);
  assert.throws(() => L.solveLinear([[1, 0], [0, 1]], [1]), TypeError);
  assert.throws(() => L.solveLinear([[1, 0], [0, 1]], [1, Infinity]), TypeError);
});

test('matrixPolicyValues solves the two-state chain exactly', () => {
  const P = [[0.5, 0.5], [0.5, 0.5]];
  const r = [1, 0];
  const gamma = 2 / 3;
  const v = L.matrixPolicyValues(P, r, gamma);
  closeVector(v, [2, 1], 1e-12);
  const residual = L.matrixResidual(P, r, gamma, v);
  assert.ok(L.maxAbs(residual) < 1e-12);
  assert.throws(() => L.matrixPolicyValues(P, r, 1), RangeError);
});

test('three-state chain solution agrees with synchronous iteration', () => {
  const params = {p: 0.8, q: 0.5, gamma: 0.9, rewards: [0, 1, 2]};
  const spec = L.chainSpec(params);
  spec.P.forEach((row) => close(row.reduce((sum, value) => sum + value, 0), 1, 1e-12));

  const exact = L.chainSolution(params);
  closeVector(exact, [7.76978417266187, 8.543165467625897, 8.992805755395683], 1e-9);
  assert.ok(L.maxAbs(L.matrixResidual(spec.P, spec.r, spec.gamma, exact)) < 1e-12);

  const frames = L.chainFrames(params, [0, 0, 0], {maxIter: 400, theta: 1e-12});
  assert.ok(frames.length > 2);
  assert.deepEqual(frames[0].v, [0, 0, 0]);
  assert.equal(frames[0].delta, 0);
  close(frames[frames.length - 1].error, 0, 1e-9);
  assert.ok(frames[frames.length - 1].delta < 1e-9);

  const again = L.chainFrames(params, [0, 0, 0], {maxIter: 400, theta: 1e-12});
  assert.deepEqual(frames, again);
});

test('gamma^k contraction bound holds for the linear chain at several gammas', () => {
  for (const gamma of [0.5, 0.8, 0.95]) {
    const params = {p: 0.8, q: 0.5, gamma, rewards: [0, 1, 2]};
    const frames = L.chainFrames(params, [0, 0, 0], {maxIter: 80, theta: 0});
    const exact = L.chainSolution(params);
    close(frames[0].error, L.maxAbs(exact), 1e-12);
    for (const frame of frames) {
      const bound = Math.pow(gamma, frame.iteration) * frames[0].error;
      const error = L.maxAbsDiff(frame.v, exact);
      close(error, frame.error, 1e-12);
      assert.ok(error <= bound + 1e-9,
        `gamma ${gamma}, sweep ${frame.iteration}: error ${error} exceeds bound ${bound}`);
    }
  }
});

test('contraction helpers use the sup norm and the documented formulas', () => {
  close(L.stoppingBound(0.1, 0.9), 0.9, 1e-12);
  close(L.stoppingBound(0.2, 0.5), 0.2, 1e-12);
  assert.equal(L.stoppingBound(0.1, 1), Infinity);
  assert.equal(L.stoppingBound(0.5, 0), 0);
  assert.throws(() => L.stoppingBound(1, 1.2), RangeError);

  const v0 = {a: 0, b: 0};
  const vstar = {a: 4, b: 2};
  close(L.contractionBound(0.5, v0, vstar, 0), 4, 1e-12);
  close(L.contractionBound(0.5, v0, vstar, 3), 0.5, 1e-12);
  assert.throws(() => L.contractionBound(0.5, v0, vstar, -1), RangeError);
  assert.throws(() => L.contractionBound(0.5, v0, vstar, 1.5), RangeError);

  close(L.objectMaxDiff({a: 1, b: -3}, {a: -1, b: -1}), 2, 1e-12);
  close(L.maxAbs([-2, 3, -4]), 4, 1e-12);
  assert.throws(() => L.maxAbsDiff([1, 2], [1]), RangeError);
});

test('starting vectors set nonterminal values and keep terminals at zero', () => {
  const gw = Lab.makeGridworld({rows: 2, cols: 2, terminals: {'0,0': 1}, stepReward: 0, gamma: 0.5, slip: 0});
  assert.deepEqual(L.startingVector(gw, 'zero'), {'0,0': 0, '0,1': 0, '1,0': 0, '1,1': 0});
  assert.deepEqual(L.startingVector(gw, 'one'), {'0,0': 0, '0,1': 1, '1,0': 1, '1,1': 1});
  assert.deepEqual(L.startingVector(gw, 'minusOne'), {'0,0': 0, '0,1': -1, '1,0': -1, '1,1': -1});
  assert.throws(() => L.startingVector(null, 'zero'), TypeError);
});

test('value iteration on the hand-solved 2x2 gridworld is correct', () => {
  const gw = Lab.makeGridworld({
    rows: 2, cols: 2,
    terminals: {'0,0': 1},
    stepReward: 0, gamma: 0.5, slip: 0
  });
  const frames = L.valueIterationFrom(gw, L.startingVector(gw, 'zero'), {maxIter: 50, theta: 1e-12});
  const V = frames[frames.length - 1].V;
  close(V['0,1'], 1, 1e-12);
  close(V['1,0'], 1, 1e-12);
  close(V['1,1'], 0.5, 1e-12);
  assert.equal(V['0,0'], 0);

  const greedy = gw.greedyPolicy(V);
  assert.deepEqual(greedy['0,1'], ['left']);
  assert.deepEqual(greedy['1,0'], ['up']);
  assert.deepEqual(greedy['1,1'].slice().sort(), ['left', 'up']);

  const optimalPolicy = {'0,1': 'left', '1,0': 'up', '1,1': 'up'};
  const Vg = L.evaluatePolicyValues(gw, optimalPolicy, {maxIter: 1000, theta: 1e-12});
  close(Vg['0,1'], V['0,1'], 1e-12);
  close(Vg['1,0'], V['1,0'], 1e-12);
  close(Vg['1,1'], V['1,1'], 1e-12);

  const worsePolicy = {'0,1': 'left', '1,0': 'up', '1,1': 'down'};
  const Vw = L.evaluatePolicyValues(gw, worsePolicy, {maxIter: 1000, theta: 1e-12});
  close(Vw['1,1'], 0, 1e-12);
  assert.ok(Vw['1,1'] < V['1,1'] - 0.1);
});

test('Sutton and Barto Example 4.1 values converge to the standard table', () => {
  const gw = Lab.makeGridworld({
    rows: 4, cols: 4,
    terminals: {'0,0': -1, '3,3': -1},
    stepReward: -1, gamma: 1, slip: 0
  });
  const frames = gw.evaluatePolicyFrames({}, {theta: 1e-10, maxIter: 5000});
  const last = frames[frames.length - 1];
  assert.ok(last.delta < 1e-10);
  const V = last.V;
  // The textbook table is rounded to integers; the exact values are fractions.
  const expected = {
    '0,0': 0, '0,1': -14, '0,2': -20, '0,3': -22,
    '1,0': -14, '1,1': -18, '1,2': -20, '1,3': -20,
    '2,0': -20, '2,1': -20, '2,2': -18, '2,3': -14,
    '3,0': -22, '3,1': -20, '3,2': -14, '3,3': 0
  };
  for (const key of Object.keys(expected)) {
    assert.equal(Math.round(V[key]), expected[key], 'rounded value at ' + key);
    assert.ok(Math.abs(V[key] - expected[key]) <= 0.5 + 1e-9,
      'value at ' + key + ' is within half a unit of the displayed integer');
  }

  for (const key of Object.keys(expected)) {
    if (gw.isTerminal(key)) {
      assert.equal(V[key], 0);
    } else {
      const backup = gw.bellmanBackup(key, V, 'mean');
      close(backup.best, V[key], 1e-8);
    }
  }
});

test('backupSummary exposes Q values whose terms sum to Q', () => {
  const gw = maze3(0.9);
  const frames = gw.valueIterationFrames({theta: 1e-6, maxIter: 50});
  const V = frames[frames.length - 1].V;
  const summary = L.backupSummary(gw, '0,2', V, 'max');
  assert.equal(summary.terminal, false);
  assert.equal(summary.rows.length, 4);
  for (const row of summary.rows) {
    const total = row.terms.reduce((sum, term) => sum + term.contribution, 0);
    close(total, row.q, 1e-12);
    for (const term of row.terms) {
      close(term.contribution,
        term.prob * (term.reward + gw.gamma * term.vNext), 1e-12);
    }
  }
  const qs = summary.rows.map((row) => row.q);
  close(summary.aggregate, Math.max(...qs), 1e-12);
  assert.ok(summary.argmax.includes(summary.bestAction));

  const meanSummary = L.backupSummary(gw, '0,2', V, 'mean');
  close(meanSummary.aggregate, qs.reduce((sum, value) => sum + value, 0) / 4, 1e-12);

  const terminal = L.backupSummary(gw, '2,2', V, 'max');
  assert.equal(terminal.terminal, true);
  assert.equal(terminal.aggregate, 0);
  assert.deepEqual(terminal.rows, []);
});

test('contractionSeries checks every iterate against gamma^k times the initial error', () => {
  for (const gamma of [0.5, 0.8, 0.95]) {
    const gw = maze3(gamma);
    const reference = L.valueIterationFrom(gw, L.startingVector(gw, 'zero'),
      {maxIter: 500, theta: 1e-14});
    const vstar = reference[reference.length - 1].V;
    for (const start of ['zero', 'one', 'minusOne']) {
      const frames = L.valueIterationFrom(gw, L.startingVector(gw, start),
        {maxIter: 60, theta: 0});
      const series = L.contractionSeries(frames, vstar, gamma);
      assert.equal(series.length, frames.length);
      assert.ok(series[0].ratio <= 1 + 1e-12);
      for (const entry of series) {
        assert.ok(entry.error <= entry.bound + 1e-9,
          `gamma ${gamma} start ${start} sweep ${entry.k}: ${entry.error} > ${entry.bound}`);
      }
    }
  }
  assert.throws(() => L.contractionSeries([], {}, 0.9), TypeError);
});

test('the stopping rule bounds the error when delta is below theta', () => {
  const spec = L.gridPreset('maze3');
  spec.gamma = 0.8;
  spec.slip = 0.15;
  const gw = Lab.makeGridworld(spec);
  const tight = L.valueIterationFrom(gw, L.startingVector(gw, 'zero'),
    {maxIter: 5000, theta: 1e-13});
  const vstar = tight[tight.length - 1].V;
  const loose = L.valueIterationFrom(gw, L.startingVector(gw, 'zero'),
    {maxIter: 5000, theta: 1e-4});
  const last = loose[loose.length - 1];
  assert.ok(last.delta < 1e-4);
  const error = L.objectMaxDiff(last.V, vstar);
  const bound = L.stoppingBound(last.delta, 0.8);
  assert.ok(error <= bound + 1e-9,
    `error ${error} should be at most ${bound}`);
});

test('value iteration frames are deterministic and do not alias previous values', () => {
  const gw = maze3(0.9);
  const first = L.valueIterationFrom(gw, L.startingVector(gw, 'zero'), {maxIter: 20, theta: 0});
  const second = L.valueIterationFrom(gw, L.startingVector(gw, 'zero'), {maxIter: 20, theta: 0});
  assert.deepEqual(first, second);
  const before = Object.assign({}, first[1].V);
  first[0].V['0,0'] = 999;
  assert.deepEqual(first[1].V, before);

  const engineFirst = gw.valueIterationFrames({theta: 1e-6, maxIter: 20});
  const engineSecond = gw.valueIterationFrames({theta: 1e-6, maxIter: 20});
  assert.deepEqual(engineFirst, engineSecond);
  engineFirst[0].V['0,0'] = 777;
  assert.notEqual(engineSecond[0].V['0,0'], 777);
});

test('chain matrices are row-stochastic and parameters are validated', () => {
  for (const p of [0, 0.25, 0.5, 0.9, 1]) {
    for (const q of [0, 0.4, 1]) {
      const P = L.chainMatrix(p, q);
      P.forEach((row) => {
        row.forEach((value) => assert.ok(value >= 0 && value <= 1));
        close(row.reduce((sum, value) => sum + value, 0), 1, 1e-12);
      });
    }
  }
  assert.throws(() => L.chainMatrix(1.2, 0.5), RangeError);
  assert.throws(() => L.chainMatrix(0.5, -0.1), RangeError);
  assert.throws(() => L.chainSpec({p: 0.5, q: 0.5, gamma: 0.9, rewards: [1, 2]}), RangeError);
  assert.throws(() => L.chainSpec({p: 0.5, q: 0.5, gamma: 1.5, rewards: [1, 2, 3]}), RangeError);
});

test('gamma = 1 is handled: the linear solve can be singular, iteration still runs', () => {
  const params = {p: 0.5, q: 0.5, gamma: 1, rewards: [0, 1, 2]};
  const spec = L.chainSpec(params);
  assert.throws(() => L.matrixPolicyValues(spec.P, spec.r, 1), RangeError);
  const frames = L.linearIterationFrames(spec.P, spec.r, 1, [0, 0, 0], {maxIter: 10, theta: 0});
  assert.equal(frames.length, 11);
  assert.equal(frames[0].error, null);
  assert.equal(frames[5].error, null);
});

test('grid presets describe the running examples and stay row-major', () => {
  const sb = L.gridPreset('sb41');
  assert.equal(sb.rows, 4);
  assert.equal(sb.cols, 4);
  assert.deepEqual(Object.keys(sb.terminals).sort(), ['0,0', '3,3'].sort());
  assert.deepEqual(sb.terminalKinds, {'0,0': 'goal', '3,3': 'goal'});

  const maze = L.gridPreset('maze3');
  assert.equal(maze.rows, 3);
  assert.deepEqual(maze.walls, [[1, 1]]);
  assert.equal(maze.terminals['2,2'], 10);
  assert.deepEqual(maze.terminalKinds, {'2,2': 'goal'});

  const maze5 = L.gridPreset('maze5');
  assert.deepEqual(maze5.terminalKinds, {'0,4': 'goal', '4,0': 'pit'});

  const corridor = L.gridPreset('corridor');
  assert.equal(corridor.rows, 1);
  assert.equal(corridor.cols, 6);
  assert.ok(corridor.slip > 0);
  assert.deepEqual(corridor.terminalKinds, {'0,5': 'goal'});

  const gw = Lab.makeGridworld(maze);
  assert.deepEqual(gw.states(), ['0,0', '0,1', '0,2', '1,0', '1,2', '2,0', '2,1', '2,2']);
  close(gw.gamma, 0.9, 1e-12);
});
