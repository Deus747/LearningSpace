const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-foundations-iterators.js');
const I = Lab.dsa.iterators;

test('pull pipeline stops as soon as take has two values', () => {
  const pipeline = I.pipelineFrames();
  assert.deepEqual(pipeline.output, [16, 25]);
  assert.equal(pipeline.frames.length, 5);
  assert.equal(pipeline.squares, 5);
  assert.equal(pipeline.materialisedSquares, 6);
  assert.deepEqual(pipeline.frames.map((frame) => frame.passed), [false, false, false, true, true]);
  assert.deepEqual(pipeline.frames[4].output, [16, 25]);
});

test('an exhausted iterator stays exhausted for a second consumer', () => {
  const frames = I.exhaustFrames();
  assert.equal(frames[1].result, '6');
  assert.equal(frames[1].remaining, 0);
  assert.equal(frames[2].result, '[]');
  assert.equal(frames[2].remaining, 0);
  assert.equal(frames[3].result, '[1, 2, 3]');
});

test('yield from delegates through inner and then resumes outer', () => {
  const frames = I.delegationFrames();
  assert.deepEqual(frames.map((frame) => frame.yielded), ['—', '1', '2', '3', 'StopIteration']);
  assert.deepEqual(frames[1].stack, ['outer', 'inner']);
  assert.deepEqual(frames[3].stack, ['outer']);
  assert.deepEqual(frames[4].stack, []);
});

test('lazy intermediate holds one item while eager holds n', () => {
  const series = I.lazySeries(8);
  assert.equal(series.points.length, 8);
  assert.equal(series.points[7].lazy, 1);
  assert.equal(series.points[7].eager, 8);
  assert.equal(series.lazyPeak, 1);
  assert.equal(series.eagerPeak, 8);
});
