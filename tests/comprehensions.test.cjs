const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/comprehensions.js');
const {
  PIPELINES,
  sourceValues,
  eagerFrames,
  lazyFrames,
  runPipeline,
  eagerResult,
  lazyResult
} = Lab.lessons.comprehensions;

function finalFrame(frames) {
  return frames[frames.length - 1];
}

test('sourceValues returns a zero-based range and rejects invalid lengths', () => {
  assert.deepEqual(sourceValues(5), [0, 1, 2, 3, 4]);
  assert.deepEqual(sourceValues(0), []);
  assert.throws(() => sourceValues(-1), TypeError);
  assert.throws(() => sourceValues(2.5), TypeError);
});

test('the eager trace reads every source item and builds the full list', () => {
  const frames = eagerFrames(10, 'squares');
  assert.equal(frames.length, 12);
  assert.deepEqual(frames[1].output, [0]);
  assert.equal(frames[1].read, 1);
  assert.deepEqual(frames[4].output, [0, 9]);
  assert.deepEqual(frames[10].output, [0, 9, 36, 81]);

  const last = finalFrame(frames);
  assert.equal(last.step, 'done');
  assert.equal(last.read, 10);
  assert.deepEqual(last.output, [0, 9, 36, 81]);
  assert.equal(last.done, true);
  assert.equal(last.stopped, false);
});

test('the eager trace handles an empty source', () => {
  const frames = eagerFrames(0, 'squares');
  assert.equal(frames.length, 2);
  assert.equal(frames[1].step, 'done');
  assert.equal(frames[1].read, 0);
  assert.deepEqual(frames[1].output, []);
});

test('a lazy consumer takes exactly enough source items for three results', () => {
  const frames = lazyFrames(10, 'squares', 3);
  assert.equal(frames.length, 5);
  assert.deepEqual(frames.map(frame => frame.read), [0, 1, 4, 7, 7]);
  assert.deepEqual(frames.map(frame => frame.output.length), [0, 1, 2, 3, 3]);

  const last = finalFrame(frames);
  assert.equal(last.step, 'stopped');
  assert.equal(last.read, 7);
  assert.deepEqual(last.output, [0, 9, 36]);
  assert.equal(last.stopped, true);
  assert.equal(last.exhausted, false);
  assert.equal(10 - last.read, 3);
});

test('a lazy consumer reports exhaustion when the source runs out first', () => {
  const frames = lazyFrames(4, 'squares', 3);
  assert.equal(frames.length, 4);
  assert.deepEqual(frames.map(frame => frame.step), ['start', 'yield', 'yield', 'exhausted']);
  const last = finalFrame(frames);
  assert.equal(last.read, 4);
  assert.deepEqual(last.output, [0, 9]);
  assert.equal(last.exhausted, true);
  assert.equal(last.stopped, false);
});

test('a consumer can stop after the last source item without observing StopIteration', () => {
  const frames = lazyFrames(7, 'squares', 3);
  const last = finalFrame(frames);
  assert.deepEqual(last.output, [0, 9, 36]);
  assert.equal(last.read, 7);
  assert.equal(7 - last.read, 0);
  assert.equal(last.stopped, true);
  assert.equal(last.exhausted, false);
  assert.match(last.note, /never called next\(\) again/);
});

test('consuming the generator fully matches the eager result', () => {
  const eager = eagerFrames(10, 'squares');
  const lazy = lazyFrames(10, 'squares', Infinity);
  assert.deepEqual(finalFrame(lazy).output, finalFrame(eager).output);
  assert.equal(finalFrame(lazy).step, 'exhausted');
  assert.equal(finalFrame(lazy).read, 10);
  assert.equal(finalFrame(lazy).stopped, false);
});

test('the second pipeline filters odd numbers and doubles them', () => {
  const frames = lazyFrames(8, 'doubles', 3);
  const last = finalFrame(frames);
  assert.deepEqual(last.output, [2, 6, 10]);
  assert.equal(last.read, 6);
  assert.equal(last.stopped, true);
  assert.equal(8 - last.read, 2);
  assert.equal(PIPELINES.doubles.code, '[2 * x for x in range(n) if x % 2 == 1]');
});

test('runPipeline dispatches eager, lazy and lazy-all modes', () => {
  const eager = runPipeline(10, 'squares', 'eager');
  const lazy = runPipeline(10, 'squares', 'lazy');
  const lazyAll = runPipeline(10, 'squares', 'lazy-all');
  assert.equal(eager[0].mode, 'eager');
  assert.equal(lazy[0].mode, 'lazy');
  assert.equal(finalFrame(lazy).stopped, true);
  assert.equal(finalFrame(lazyAll).exhausted, true);
  assert.throws(() => runPipeline(10, 'squares', 'map'), TypeError);
});

test('eagerResult and lazyResult summarize the exact work', () => {
  assert.deepEqual(eagerResult(10, 'squares'), [0, 9, 36, 81]);
  assert.deepEqual(lazyResult(10, 'squares', 3), {
    values: [0, 9, 36],
    read: 7,
    untouched: 3,
    exhausted: false,
    stopped: true
  });
  assert.deepEqual(lazyResult(10, 'squares', Infinity), {
    values: [0, 9, 36, 81],
    read: 10,
    untouched: 0,
    exhausted: true,
    stopped: false
  });
  assert.deepEqual(lazyResult(0, 'squares', 3), {
    values: [],
    read: 0,
    untouched: 0,
    exhausted: true,
    stopped: false
  });
});

test('frames are immutable snapshots of the pipeline', () => {
  const frames = eagerFrames(10, 'squares');
  assert.deepEqual(frames[1].output, [0]);
  assert.deepEqual(frames[4].output, [0, 9]);
  assert.deepEqual(frames[1].output, [0]);

  const lazy = lazyFrames(10, 'squares', 2);
  assert.deepEqual(lazy[1].output, [0]);
  assert.deepEqual(lazy[2].output, [0, 9]);
  assert.deepEqual(lazy[1].output, [0]);
});

test('invalid limits, lengths and pipeline names fail loudly', () => {
  assert.throws(() => lazyFrames(10, 'squares', 0), TypeError);
  assert.throws(() => lazyFrames(10, 'squares', 1.5), TypeError);
  assert.throws(() => eagerFrames(-1, 'squares'), TypeError);
  assert.throws(() => eagerFrames(10, 'primes'), TypeError);
  assert.equal(typeof PIPELINES.squares.test, 'function');
});
