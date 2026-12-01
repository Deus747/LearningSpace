'use strict';

// Node tests for plots.js pure helpers. core.js is required first per the
// shared contract but is not needed by the scale/tick maths.
try {
  require('../assets/js/lib/core.js');
} catch (err) {
  if (err.code !== 'MODULE_NOT_FOUND') throw err;
}
const test = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/plots.js');

test('plots module exposes its components and helpers', () => {
  ['BarChart', 'LinePlot', 'LossCurve', 'Heatmap'].forEach((name) => {
    assert.equal(typeof Lab[name], 'function', `Lab.${name} constructor`);
  });
  ['niceTicks', 'linearScale', 'sparklinePath'].forEach((name) => {
    assert.equal(typeof Lab[name], 'function', `Lab.${name} helper`);
  });
});

test('fitWidth keeps charts at 1 unit per CSS pixel and never exceeds natural width', () => {
  assert.equal(Lab.fitWidth(350, 640, 280), 350);
  assert.equal(Lab.fitWidth(1200, 640, 280), 640);
  assert.equal(Lab.fitWidth(120, 640, 280), 280);
  assert.equal(Lab.fitWidth(0, 640, 280), 640);
  assert.equal(Lab.fitWidth(900, 300, 280), 300);
});

test('abbreviateCategory keeps trailing numbers and shortens names', () => {
  assert.equal(Lab.abbreviateCategory('Arm 10', 9, 6), '10');
  assert.equal(Lab.abbreviateCategory('Reward 1', 0, 6), '1');
  assert.equal(Lab.abbreviateCategory('1', 0, 6), '1');
  assert.equal(Lab.abbreviateCategory('Probability', 0, 6), 'Proba…');
  assert.equal(Lab.abbreviateCategory('', 2, 6), '3');
  assert.equal(Lab.abbreviateCategory('Left', 0, 6), 'Left');
});

test('niceTicks produces ascending, uniform, in-range ticks', () => {
  const ticks = Lab.niceTicks(0, 10, 5);
  assert.deepEqual(ticks, [0, 2.5, 5, 7.5, 10]);
  for (let i = 1; i < ticks.length; i += 1) {
    assert.ok(ticks[i] > ticks[i - 1]);
  }
  assert.equal(ticks[0], 0);
  assert.equal(ticks[ticks.length - 1], 10);
});

test('niceTicks handles reversed, degenerate and invalid ranges', () => {
  const reversed = Lab.niceTicks(10, 0, 5);
  assert.deepEqual(reversed, Lab.niceTicks(0, 10, 5));
  const flat = Lab.niceTicks(5, 5, 5);
  assert.ok(flat.length >= 2);
  flat.forEach((t) => assert.ok(t >= 2.5 - 1e-12 && t <= 7.5 + 1e-12));
  assert.deepEqual(Lab.niceTicks(NaN, 5), []);
  assert.deepEqual(Lab.niceTicks(0, Infinity), []);
});

test('niceTicks stays inside the range and uses finite values', () => {
  [[-3, 3, 4], [-0.7, 0.3, 6], [100, 120, 5], [0, 1, 3], [-1e6, 1e6, 4]].forEach(([lo, hi, count]) => {
    const ticks = Lab.niceTicks(lo, hi, count);
    assert.ok(ticks.length >= 2, `at least two ticks for ${lo}..${hi}`);
    ticks.forEach((t) => {
      assert.ok(Number.isFinite(t));
      assert.ok(t >= lo - 1e-9 && t <= hi + 1e-9, `tick ${t} in [${lo}, ${hi}]`);
    });
    for (let i = 1; i < ticks.length; i += 1) {
      assert.ok(ticks[i] > ticks[i - 1]);
    }
    if (ticks.length > 2) {
      const step = ticks[1] - ticks[0];
      for (let i = 2; i < ticks.length; i += 1) {
        assert.ok(Math.abs((ticks[i] - ticks[i - 1]) - step) < 1e-9);
      }
    }
  });
});

test('linearScale maps and inverts linearly', () => {
  const s = Lab.linearScale([0, 10], [100, 200]);
  assert.equal(s.scale(0), 100);
  assert.equal(s.scale(10), 200);
  assert.equal(s.scale(5), 150);
  assert.ok(Math.abs(s.invert(150) - 5) < 1e-12);
  assert.ok(Math.abs(s.invert(s.scale(3.7)) - 3.7) < 1e-12);
  assert.ok(Number.isNaN(s.scale(NaN)));
  const reversed = Lab.linearScale([0, 10], [200, 100]);
  assert.equal(reversed.scale(0), 200);
  assert.equal(reversed.scale(10), 100);
  assert.ok(Math.abs(reversed.invert(125) - 7.5) < 1e-12);
});

test('linearScale handles a degenerate domain and range', () => {
  const flatDomain = Lab.linearScale([5, 5], [0, 100]);
  assert.equal(flatDomain.scale(5), 50);
  assert.equal(flatDomain.scale(99), 50);
  assert.equal(flatDomain.invert(50), 5);
  const flatRange = Lab.linearScale([0, 10], [7, 7]);
  assert.equal(flatRange.scale(3), 7);
  assert.equal(flatRange.invert(7), 0);
});

test('sparklinePath maps points into the requested box', () => {
  const path = Lab.sparklinePath([[0, 0], [10, 10]], 100, 50);
  assert.equal(path, 'M0 50 L100 0');
  const down = Lab.sparklinePath([[0, 10], [10, 0]], 100, 50);
  assert.equal(down, 'M0 0 L100 50');
  const single = Lab.sparklinePath([[4, 4]], 100, 50);
  assert.equal(single, 'M50 25');
  assert.equal(Lab.sparklinePath([], 100, 50), '');
  assert.equal(Lab.sparklinePath([[0, NaN], [1, 2]], 10, 10), 'M5 5');
});

test('sparklinePath ignores malformed points', () => {
  const path = Lab.sparklinePath([[0, 1], [1, 2], [2, Infinity]], 10, 10);
  assert.ok(path.startsWith('M'));
  assert.equal((path.match(/L/g) || []).length, 1);
  assert.equal(Lab.sparklinePath(null, 10, 10), '');
});
