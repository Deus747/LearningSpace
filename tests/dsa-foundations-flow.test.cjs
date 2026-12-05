const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-foundations-flow.js');
const F = Lab.dsa.flow;

test('late binding: one cell gives three 2s; per-function capture gives 0,1,2', () => {
  const cell = F.lateBindingFrames('cell');
  assert.deepEqual(cell.results, [2, 2, 2]);
  assert.equal(cell.frames.length, 4);
  assert.equal(cell.frames[3].result, '2');
  assert.deepEqual(F.lateBindingFrames('default').results, [0, 1, 2]);
  assert.deepEqual(F.lateBindingFrames('partial').results, [0, 1, 2]);
});

test('default timeline is one object at definition and three mutations', () => {
  const timeline = F.defaultTimeline();
  assert.equal(timeline.length, 4);
  assert.equal(timeline[0].time, 'definition');
  assert.equal(timeline[0].count, 0);
  assert.deepEqual(timeline.map((entry) => entry.count), [0, 1, 2, 3]);
  assert.match(timeline[2].detail, /same #D/);
});

test('depth n+1 crosses a limit at n = limit', () => {
  const series = F.depthSeries(12, 8);
  assert.equal(series.points[0].depth, 1);
  assert.equal(series.points[7].depth, 8);
  assert.equal(series.points[7].ok, true);
  assert.equal(series.points[8].ok, false);
  assert.equal(series.firstFailure, 8);
  assert.equal(F.depthSeries(12, 100).firstFailure, null);
});

test('binding table covers defaults, rest, keyword-only and options', () => {
  const one = F.bindCall('one');
  assert.equal(one.ok, true);
  assert.equal(one.bindings.a, 1);
  assert.equal(one.bindings.b, 2);
  assert.deepEqual(one.bindings.rest, []);
  assert.equal(one.bindings.scale, 1);
  assert.deepEqual(one.bindings.options, {});
  const full = F.bindCall('full');
  assert.equal(full.bindings.a, 1);
  assert.equal(full.bindings.b, 3);
  assert.deepEqual(full.bindings.rest, [4, 5]);
  assert.equal(full.bindings.scale, 10);
  assert.deepEqual(full.bindings.options, {tag: 'x'});
});

test('missing and duplicate arguments are reported, not bound silently', () => {
  const missing = F.bindCall('missing');
  assert.equal(missing.ok, false);
  assert.match(missing.error, /missing required positional argument/);
  const duplicate = F.bindCall('duplicate');
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.error, /multiple values for argument/);
});
