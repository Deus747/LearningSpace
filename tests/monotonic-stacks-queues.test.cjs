const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/monotonic-stacks-queues.js');
const {
  nextGreaterFrames,
  dailyTemperaturesFrames,
  slidingMaxFrames
} = Lab.lessons.monotonicStacksQueues;

test('next greater element pops smaller indices and keeps decreasing values', () => {
  const result = nextGreaterFrames([2, 1, 2, 4, 3]);
  assert.deepEqual(result.result, [4, 2, 4, -1, -1]);
  assert.deepEqual(result.frames.map(frame => frame.stack), [
    [0],
    [0, 1],
    [0, 2],
    [3],
    [3, 4]
  ]);
  assert.deepEqual(result.frames.map(frame => frame.resolved), [[], [], [1], [2, 0], []]);
  assert.deepEqual(result.frames[2].result, [null, 2, null, null, null]);
  assert.deepEqual(result.frames[4].result, [4, 2, 4, null, null]);
  assert.match(result.frames[3].message, /pop 2, 0/);
});

test('next greater element uses strict comparison for duplicates', () => {
  const result = nextGreaterFrames([2, 2, 3]);
  assert.deepEqual(result.result, [3, 3, -1]);
  assert.deepEqual(result.frames.map(frame => frame.stack), [[0], [0, 1], [2]]);
  assert.deepEqual(nextGreaterFrames([]), {result: [], frames: []});
});

test('daily temperatures measure the wait in days', () => {
  const result = dailyTemperaturesFrames([73, 74, 75, 71, 69, 72, 76, 73]);
  assert.deepEqual(result.result, [1, 1, 4, 2, 1, 1, 0, 0]);
  assert.deepEqual(result.frames.map(frame => frame.stack), [
    [0],
    [1],
    [2],
    [2, 3],
    [2, 3, 4],
    [2, 5],
    [6],
    [6, 7]
  ]);
  assert.deepEqual(result.frames[5].resolved, [4, 3]);
  assert.deepEqual(result.frames[5].result, [1, 1, null, 2, 1, null, null, null]);
  assert.match(result.frames[5].message, /day 4 waits 1 day/);
});

test('equal temperatures do not count as warmer', () => {
  assert.deepEqual(dailyTemperaturesFrames([70, 70, 71]).result, [2, 1, 0]);
  assert.deepEqual(dailyTemperaturesFrames([50]).result, [0]);
});

test('sliding-window maximum maintains a decreasing deque and expires the front', () => {
  const result = slidingMaxFrames([1, 3, -1, -3, 5, 3, 6, 7], 3);
  assert.deepEqual(result.result, [3, 3, 5, 5, 6, 7]);
  assert.deepEqual(result.frames.map(frame => frame.deque), [
    [0],
    [1],
    [1, 2],
    [1, 2, 3],
    [4],
    [4, 5],
    [6],
    [7]
  ]);
  assert.deepEqual(result.frames.map(frame => frame.max), [null, null, 3, 3, 5, 5, 6, 7]);
  assert.deepEqual(result.frames[4].expired, [1]);
  assert.deepEqual(result.frames[4].popped, [3, 2]);
  assert.deepEqual(result.frames[3].result, [null, null, 3, 3]);
  assert.match(result.frames[4].message, /drop 1 from the front/);
});

test('sliding-window maximum handles duplicates by keeping the newest index', () => {
  const result = slidingMaxFrames([5, 5, 5], 2);
  assert.deepEqual(result.result, [5, 5]);
  assert.deepEqual(result.frames.map(frame => frame.deque), [[0], [1], [2]]);
  assert.deepEqual(result.frames[1].popped, [0]);
});

test('sliding-window edges: k = 1, k = n and empty input', () => {
  assert.deepEqual(slidingMaxFrames([4, -2, 7], 1).result, [4, -2, 7]);
  assert.deepEqual(slidingMaxFrames([4, -2, 7], 3).result, [7]);
  assert.deepEqual(slidingMaxFrames([4, -2, 7], 3).frames[2].result, [null, null, 7]);
  assert.deepEqual(slidingMaxFrames([], 1), {result: [], frames: []});
  assert.throws(() => slidingMaxFrames([1, 2], 3), /exceed/);
  assert.throws(() => slidingMaxFrames([1, 2], 0), /positive/);
  assert.throws(() => slidingMaxFrames([1, 2], 1.5), /integer/);
});

test('invalid arrays are rejected', () => {
  assert.throws(() => nextGreaterFrames('x'), /array/);
  assert.throws(() => dailyTemperaturesFrames([1, NaN]), /finite/);
  assert.throws(() => slidingMaxFrames([1, Infinity], 1), /finite/);
});
