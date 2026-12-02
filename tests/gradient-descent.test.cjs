const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
require('../assets/js/lib/plots.js');
const Lab = require('../assets/js/lessons/gradient-descent.js');
const G = Lab.lessons.gradientDescent;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + actual + ' to be within ' + tolerance + ' of ' + expected);
}

test('the quadratic loss, gradient and update are exact', () => {
  assert.equal(G.lossQuadratic(3), 0);
  assert.equal(G.lossQuadratic(-1), 16);
  assert.equal(G.gradientQuadratic(-1), -8);
  assert.equal(G.gradientQuadratic(3), 0);
  assert.equal(G.stepQuadratic(-1, 0.25), 1);
  assert.equal(G.stepQuadratic(-1, 0.5), 3);
  assert.equal(G.stepQuadratic(3, 0.25), 3);
});

test('the eta = 0.25 trace is exact for five steps', () => {
  const trace = G.traceQuadratic(-1, 0.25, 5);
  assert.deepEqual(trace.map((row) => row.w), [-1, 1, 2, 2.5, 2.75, 2.875]);
  assert.deepEqual(trace.map((row) => row.loss), [16, 4, 1, 0.25, 0.0625, 0.015625]);
  assert.deepEqual(trace.map((row) => row.gradient), [-8, -4, -2, -1, -0.5, -0.25]);
  assert.deepEqual(trace.map((row) => row.t), [0, 1, 2, 3, 4, 5]);
});

test('the error contracts by 1 - 2*eta for every step', () => {
  const eta = 0.25;
  const trace = G.traceQuadratic(-1, eta, 8);
  for (let t = 0; t + 1 < trace.length; t += 1) {
    close(trace[t + 1].w - 3, (1 - 2 * eta) * (trace[t].w - 3));
  }
  close(trace[8].w, 3 - 4 * Math.pow(0.5, 8));
  close(trace[8].loss, Math.pow(4 * Math.pow(0.5, 8), 2));
});

test('the regimes match the exact factor 1 - 2*eta', () => {
  assert.equal(G.regime(0.05), 'monotone');
  assert.equal(G.regime(0.25), 'monotone');
  assert.equal(G.regime(0.5), 'one-step');
  assert.equal(G.regime(0.75), 'oscillating');
  assert.equal(G.regime(0.95), 'oscillating');
  assert.equal(G.regime(1), 'sustained');
  assert.equal(G.regime(1.2), 'diverging');
  assert.equal(G.regimeLabel(0.25), 'monotone convergence');
  assert.equal(G.regimeLabel(1.2), 'divergence');
});

test('eta = 1 cycles between -1 and 7 without shrinking the loss', () => {
  assert.equal(G.stepQuadratic(-1, 1), 7);
  assert.equal(G.stepQuadratic(7, 1), -1);
  const trace = G.traceQuadratic(-1, 1, 4);
  assert.deepEqual(trace.map((row) => row.w), [-1, 7, -1, 7, -1]);
  assert.deepEqual(trace.map((row) => row.loss), [16, 16, 16, 16, 16]);
});

test('buildFrames includes the next update and a readable regime', () => {
  const frames = G.buildFrames(-1, 0.25, 3);
  assert.equal(frames.length, 4);
  assert.equal(frames[0].t, 0);
  assert.equal(frames[0].w, -1);
  assert.equal(frames[0].nextW, 1);
  assert.equal(frames[0].regimeText, 'monotone convergence');
  assert.match(frames[0].message, /t = 0/);
  assert.equal(frames[3].t, 3);
  assert.equal(frames[3].nextW, 2.75);
});

test('invalid step sizes and counts are rejected', () => {
  assert.throws(() => G.stepQuadratic(0, 0), /positive/);
  assert.throws(() => G.stepQuadratic(0, -0.1), /positive/);
  assert.throws(() => G.traceQuadratic(0, 0.25, -1), /non-negative integer/);
  assert.throws(() => G.traceQuadratic(0, 0.25, 1.5), /non-negative integer/);
  assert.throws(() => G.regime(0), /positive/);
});
