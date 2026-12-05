const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-arrays-python-lab.js');
const L = Lab.dsa.arraysLab;

test('DynamicArray invariants hold in every seeded frame', () => {
  const run = L.invariantFrames(3, 30);
  assert.ok(run.frames.length >= run.ops.length + 1);
  assert.equal(run.summary.fail, 0);
  assert.equal(run.summary.pass, run.summary.total);
  for (const frame of run.frames) {
    assert.equal(frame.values.length, frame.size);
    assert.ok(frame.size >= 0 && frame.size <= frame.capacity);
    assert.equal(frame.capacity, 4 * Math.pow(2, frame.resizes));
    for (const check of frame.checks) assert.equal(check.pass, true);
  }
  for (const seed of [1, 5, 9, 21]) {
    const again = L.invariantFrames(seed, 24);
    assert.equal(again.summary.fail, 0);
    assert.deepEqual(again.frames, L.invariantFrames(seed, 24).frames);
  }
  const exact = L.invariantFrames(3, 10);
  const last = exact.frames[exact.frames.length - 1];
  assert.equal(last.capacity, 8);
  assert.equal(last.moves, 4);
  assert.equal(last.size, 8);
});

test('probe histogram finds every live key and counts every lookup once', () => {
  const h = L.probeHistogram(5, 24, {capacity: 8, keyRange: 40});
  assert.equal(h.size, 20);
  assert.equal(h.capacity, 32);
  assert.equal(h.load, 20 / 32);
  assert.equal(h.mean, 1.8);
  assert.equal(h.max, 10);
  assert.deepEqual(h.bins, [
    {probes: 1, count: 15}, {probes: 2, count: 2}, {probes: 3, count: 1},
    {probes: 4, count: 1}, {probes: 10, count: 1}
  ]);
  assert.equal(h.probeCounts.length, h.size);
  assert.equal(h.bins.reduce((s, b) => s + b.count, 0), h.size);
  for (const p of h.probeCounts) assert.ok(p >= 1 && p <= h.capacity);
  assert.deepEqual(L.probeHistogram(5, 24, {capacity: 8, keyRange: 40}), h);
  const wide = L.probeHistogram(11, 40, {capacity: 8, keyRange: 80});
  assert.equal(wide.size, 35);
  assert.equal(wide.capacity, 64);
  assert.equal(wide.bins.reduce((s, b) => s + b.count, 0), wide.size);
});

test('the fuzz loop agrees with the dict oracle and the broken delete diverges', () => {
  for (const seed of [1, 2, 3, 5, 8, 13, 21]) {
    const run = L.fuzzFrames(seed, 40);
    assert.equal(run.firstDivergence, null, 'seed ' + seed);
    for (const frame of run.frames) {
      assert.equal(frame.match, true);
      assert.equal(frame.divergence, false);
      assert.deepEqual(frame.mapEntries, frame.oracleEntries);
    }
  }
  const preset = L.fuzzFrames(1, 4, {ops: L.collisionOps()});
  assert.equal(preset.firstDivergence, null);
  assert.equal(preset.frames[preset.frames.length - 1].found, true);
  const broken = L.fuzzFrames(1, 4, {ops: L.collisionOps(), brokenDelete: true});
  assert.equal(broken.firstDivergence, 3);
  assert.equal(broken.frames[3].found, false);
  assert.equal(broken.frames[3].match, false);
  assert.ok(broken.frames[3].oracleEntries.some((entry) => entry[0] === 9));
  assert.ok(broken.frames[3].mapEntries.some((entry) => entry[0] === 9));
});
