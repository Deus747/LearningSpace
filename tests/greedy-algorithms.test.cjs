const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/greedy-algorithms.js');
const {
  normalizeIntervals,
  greedySchedule,
  greedyFrames,
  maxNonOverlapping,
  coinGreedy,
  coinOptimalCount
} = Lab.lessons.greedy;

const CLASSIC = [
  {label: 'A', start: 1, end: 4},
  {label: 'B', start: 3, end: 5},
  {label: 'C', start: 0, end: 6},
  {label: 'D', start: 5, end: 7},
  {label: 'E', start: 3, end: 9},
  {label: 'F', start: 5, end: 9},
  {label: 'G', start: 6, end: 10},
  {label: 'H', start: 8, end: 11},
  {label: 'I', start: 8, end: 12},
  {label: 'J', start: 2, end: 14},
  {label: 'K', start: 12, end: 16}
];

function labels(result) {
  return result.schedule.map(function (item) { return item.label; });
}

test('normalisation adds ids and defaults labels without mutating input', () => {
  const input = [{start: 1, end: 4}];
  const normal = normalizeIntervals(input);
  assert.deepEqual(normal, [{id: 0, label: '1', start: 1, end: 4}]);
  assert.equal(input[0].label, undefined);
  assert.deepEqual(normalizeIntervals([]), []);
  assert.throws(() => normalizeIntervals([{start: 5, end: 4}]), RangeError);
});

test('earliest finish is optimal on the classic activity set', () => {
  const result = greedySchedule(CLASSIC, 'finish');
  assert.deepEqual(labels(result), ['A', 'D', 'H', 'K']);
  assert.equal(result.count, 4);
  assert.equal(result.lastEnd, 16);
  assert.deepEqual(result.schedule.map(function (item) { return [item.start, item.end]; }),
    [[1, 4], [5, 7], [8, 11], [12, 16]]);
});

test('earliest start and shortest duration lose on the classic set', () => {
  const byStart = greedySchedule(CLASSIC, 'start');
  assert.deepEqual(labels(byStart), ['C', 'G', 'K']);
  assert.equal(byStart.count, 3);

  const byDuration = greedySchedule(CLASSIC, 'duration');
  assert.deepEqual(labels(byDuration), ['B', 'D', 'H', 'K']);
  assert.equal(byDuration.count, 4);
});

test('shortest duration fails on a three-interval counterexample', () => {
  const intervals = [
    {label: 'A', start: 0, end: 6},
    {label: 'B', start: 0, end: 10},
    {label: 'C', start: 6, end: 10}
  ];
  assert.deepEqual(labels(greedySchedule(intervals, 'duration')), ['C']);
  assert.equal(greedySchedule(intervals, 'duration').count, 1);
  assert.deepEqual(labels(greedySchedule(intervals, 'finish')), ['A', 'C']);
  assert.equal(maxNonOverlapping(intervals), 2);
});

test('touching endpoints are compatible and empty input has no decisions', () => {
  const touching = [
    {label: 'A', start: 1, end: 3},
    {label: 'B', start: 3, end: 5},
    {label: 'C', start: 5, end: 7}
  ];
  assert.equal(greedySchedule(touching, 'finish').count, 3);
  assert.deepEqual(greedyFrames([], 'finish').map(function (frame) { return frame.kind; }), ['summary']);
});

test('frames carry exact decisions and a closing summary', () => {
  const frames = greedyFrames(CLASSIC, 'finish');
  assert.equal(frames.length, CLASSIC.length + 2);
  assert.equal(frames[0].kind, 'start');
  assert.deepEqual(frames[0].selected, []);
  assert.equal(frames[1].kind, 'accept');
  assert.equal(frames[1].current, 0);
  assert.deepEqual(frames[1].selected, [0]);
  assert.equal(frames[2].kind, 'reject');
  assert.equal(frames[2].current, 1);
  assert.deepEqual(frames[frames.length - 1].selected, [0, 3, 7, 10]);
  assert.equal(frames[frames.length - 1].lastEnd, 16);
  assert.match(frames[frames.length - 1].message, /chose 4 of 11/);
});

test('exact DP agrees with earliest finish on these inputs', () => {
  assert.equal(maxNonOverlapping(CLASSIC), 4);
  assert.equal(maxNonOverlapping([]), 0);
  assert.equal(maxNonOverlapping([{start: 2, end: 9}]), 1);
  assert.equal(maxNonOverlapping([{start: 1, end: 3}, {start: 3, end: 5}, {start: 5, end: 7}]), 3);
});

test('greedy coin change exposes the 1-3-4 counterexample', () => {
  assert.deepEqual(coinGreedy([1, 3, 4], 6), [4, 1, 1]);
  assert.equal(coinGreedy([1, 3, 4], 6).length, 3);
  assert.equal(coinOptimalCount([1, 3, 4], 6), 2);
  assert.deepEqual(coinGreedy([1, 5, 6, 9], 11), [9, 1, 1]);
  assert.equal(coinOptimalCount([1, 5, 6, 9], 11), 2);
  assert.equal(coinGreedy([3, 4], 6), null);
  assert.equal(coinOptimalCount([3, 4], 6), 2);
});

test('coin helpers handle zero and unreachable amounts', () => {
  assert.deepEqual(coinGreedy([1, 2, 5], 0), []);
  assert.equal(coinOptimalCount([1, 2, 5], 0), 0);
  assert.equal(coinGreedy([3, 4], 5), null);
  assert.equal(coinOptimalCount([3, 4], 5), null);
  assert.deepEqual(coinGreedy([2, 2, 5], 9), [5, 2, 2]);
  assert.throws(() => coinGreedy([0, 1], 5), RangeError);
});
