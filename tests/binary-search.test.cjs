'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/binary-search.js');
const {
  MODES,
  midpoint,
  binarySearch,
  lowerBound,
  upperBound,
  firstTrue,
  searchFrames
} = Lab.lessons.binarySearch;

const FIVE = [2, 5, 8, 12, 16];
const DUPLICATES = [1, 3, 3, 3, 7, 9];

test('midpoint never adds lo and hi in one step', () => {
  assert.equal(midpoint(0, 4), 2);
  assert.equal(midpoint(3, 4), 3);
  assert.equal(midpoint(3, 5), 4);
  assert.equal(midpoint(0, 0), 0);
  assert.equal(midpoint(2147483640, 2147483646), 2147483643);
});

test('binarySearch returns an index when present and -1 when absent', () => {
  assert.equal(binarySearch(FIVE, 2), 0);
  assert.equal(binarySearch(FIVE, 12), 3);
  assert.equal(binarySearch(FIVE, 16), 4);
  assert.equal(binarySearch(FIVE, 9), -1);
  assert.equal(binarySearch(FIVE, 0), -1);
  assert.equal(binarySearch(FIVE, 17), -1);
  assert.equal(binarySearch([], 4), -1);
  assert.equal(binarySearch([7], 7), 0);
  assert.equal(binarySearch(DUPLICATES, 3), 2, 'the midpoint probe happens to hit index 2 first');
});

test('lowerBound and upperBound bracket every duplicate run', () => {
  assert.equal(lowerBound(DUPLICATES, 3), 1);
  assert.equal(upperBound(DUPLICATES, 3), 4);
  assert.equal(upperBound(DUPLICATES, 3) - lowerBound(DUPLICATES, 3), 3, 'count of 3s');

  assert.equal(lowerBound(DUPLICATES, 0), 0);
  assert.equal(upperBound(DUPLICATES, 0), 0);
  assert.equal(lowerBound(DUPLICATES, 10), 6);
  assert.equal(upperBound(DUPLICATES, 10), 6);
  assert.equal(lowerBound([], 5), 0);
  assert.equal(upperBound([], 5), 0);
});

test('firstTrue finds the false-to-true boundary and tolerates all-false/all-true', () => {
  assert.equal(firstTrue(10, function (i) { return i * i >= 30; }), 6);
  assert.equal(firstTrue(10, function () { return false; }), 10);
  assert.equal(firstTrue(10, function () { return true; }), 0);
  assert.equal(firstTrue(0, function () { return true; }), 0);
  assert.throws(function () { firstTrue(5, 'nope'); }, TypeError);
  assert.throws(function () { firstTrue(-1, function () { return true; }); }, RangeError);
});

test('find frames follow the inclusive bounds and report exact comparisons', () => {
  const frames = searchFrames(FIVE, 12, 'find');
  assert.equal(frames.length, 2);
  assert.deepEqual(frames.map(function (f) { return f.mid; }), [2, 3]);
  assert.deepEqual(frames.map(function (f) { return f.outcome; }), ['less', 'equal']);
  assert.deepEqual(frames.map(function (f) { return f.comparisons; }), [1, 2]);
  assert.equal(frames[0].lo, 0);
  assert.equal(frames[0].hi, 4);
  assert.equal(frames[1].found, 3);
});

test('an absent target leaves an empty inclusive interval', () => {
  const frames = searchFrames(FIVE, 9, 'find');
  assert.deepEqual(frames.map(function (f) { return f.mid; }), [2, 3, null]);
  assert.deepEqual(frames.map(function (f) { return f.outcome; }), ['less', 'greater', 'absent']);
  const last = frames[frames.length - 1];
  assert.equal(last.lo, 3);
  assert.equal(last.hi, 2);
  assert.equal(last.found, -1);
  assert.equal(last.comparisons, 2);
});

test('lower and upper bound frames probe exact midpoints', () => {
  const lower = searchFrames(DUPLICATES, 3, 'lower');
  assert.deepEqual(lower.map(function (f) { return f.mid; }), [3, 1, 0, null]);
  assert.deepEqual(lower.map(function (f) { return f.outcome; }), ['true', 'true', 'false', 'result']);
  assert.equal(lower[lower.length - 1].found, 1);
  assert.equal(lower[lower.length - 1].comparisons, 3);

  const upper = searchFrames(DUPLICATES, 3, 'upper');
  assert.deepEqual(upper.map(function (f) { return f.mid; }), [3, 5, 4, null]);
  assert.deepEqual(upper.map(function (f) { return f.outcome; }), ['false', 'true', 'true', 'result']);
  assert.equal(upper[upper.length - 1].found, 4);
  assert.equal(upper[upper.length - 1].comparisons, 3);
});

test('bounds return n when every value is too small', () => {
  const lower = searchFrames(DUPLICATES, 100, 'lower');
  const upper = searchFrames(DUPLICATES, 100, 'upper');
  assert.equal(lower[lower.length - 1].found, 6);
  assert.equal(upper[upper.length - 1].found, 6);
  assert.equal(lower[lower.length - 1].lo, 6);
  assert.equal(lower[lower.length - 1].hi, 6);
});

test('empty arrays still produce one explanatory frame per mode', () => {
  const findFrames = searchFrames([], 4, 'find');
  assert.equal(findFrames.length, 1);
  assert.equal(findFrames[0].outcome, 'absent');
  assert.equal(findFrames[0].lo, 0);
  assert.equal(findFrames[0].hi, -1);

  const lowerFrames = searchFrames([], 4, 'lower');
  assert.equal(lowerFrames.length, 1);
  assert.equal(lowerFrames[0].outcome, 'result');
  assert.equal(lowerFrames[0].found, 0);
  assert.equal(lowerFrames[0].comparisons, 0);
});

test('input validation rejects unknown modes and non-numeric targets', () => {
  assert.equal(MODES.find.convention, 'inclusive [lo, hi]');
  assert.throws(function () { searchFrames(FIVE, 4, 'sideways'); }, TypeError);
  assert.throws(function () { searchFrames(FIVE, NaN, 'find'); }, TypeError);
  assert.throws(function () { binarySearch('258', 5); }, TypeError);
});
