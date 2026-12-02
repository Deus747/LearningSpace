'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/sorting.js');
const {
  ALGORITHMS,
  isSorted,
  insertionSort,
  mergeSort,
  quickSort,
  heapSort,
  sortWith,
  sortFrames
} = Lab.lessons.sorting;

const INPUT = [5, 2, 4, 6, 1];
const SORTED = [1, 2, 4, 5, 6];

test('insertion sort sorts and counts eight comparisons on the running example', () => {
  const result = insertionSort(INPUT);
  assert.deepEqual(result.values, SORTED);
  assert.equal(result.comparisons, 8);
  assert.deepEqual(INPUT, [5, 2, 4, 6, 1], 'the input is not mutated');
});

test('merge sort sorts and counts eight comparisons on the running example', () => {
  const result = mergeSort(INPUT);
  assert.deepEqual(result.values, SORTED);
  assert.equal(result.comparisons, 8);
  assert.deepEqual(INPUT, [5, 2, 4, 6, 1]);
});

test('quicksort with the last pivot sorts and counts eight comparisons', () => {
  const result = quickSort(INPUT);
  assert.deepEqual(result.values, SORTED);
  assert.equal(result.comparisons, 8);
  assert.deepEqual(INPUT, [5, 2, 4, 6, 1]);
});

test('heapsort sorts and counts twelve comparisons on the running example', () => {
  const result = heapSort(INPUT);
  assert.deepEqual(result.values, SORTED);
  assert.equal(result.comparisons, 12);
  assert.deepEqual(INPUT, [5, 2, 4, 6, 1]);
});

test('quicksort hits its quadratic worst case on already sorted input', () => {
  const ascending = [1, 2, 3, 4, 5];
  assert.equal(quickSort(ascending).comparisons, 10);
  assert.equal(insertionSort(ascending).comparisons, 4);
});

test('every algorithm handles duplicates, negatives and tiny arrays', () => {
  const cases = [
    [3, -1, 3, 0, -1],
    [4, 4, 4, 4],
    [],
    [7],
    [2, 1],
    [1, 2, 3, 4, 5]
  ];
  for (const values of cases) {
    const expected = values.slice().sort(function (a, b) { return a - b; });
    const original = values.slice();
    for (const name of ['insertion', 'merge', 'quick', 'heap']) {
      const result = sortWith(values, name);
      assert.deepEqual(result.values, expected, name + ' on ' + JSON.stringify(values));
      assert.ok(isSorted(result.values), name + ' returns sorted output');
      assert.deepEqual(values, original, 'input unchanged for ' + name);
    }
  }
});

test('empty and single-element inputs make zero comparisons', () => {
  for (const name of ['insertion', 'merge', 'quick', 'heap']) {
    assert.equal(sortWith([], name).comparisons, 0);
    assert.equal(sortWith([9], name).comparisons, 0);
    assert.deepEqual(sortWith([], name).values, []);
    assert.deepEqual(sortWith([9], name).values, [9]);
  }
});

test('sortFrames ends in a done frame whose values and count match sortWith', () => {
  for (const name of ['insertion', 'merge', 'quick', 'heap']) {
    const frames = sortFrames(INPUT, name);
    const last = frames[frames.length - 1];
    assert.equal(last.phase, 'done');
    assert.deepEqual(last.values, SORTED);
    assert.equal(last.comparisons, sortWith(INPUT, name).comparisons);
    assert.ok(frames.length > 2, name + ' produces intermediate frames');
    assert.ok(frames.every(function (frame) {
      return Object.keys(frame.roles).length === frame.values.length &&
        frame.values.length === INPUT.length;
    }));
  }
});

test('insertion frames show the growing sorted prefix after each pass', () => {
  const frames = sortFrames(INPUT, 'insertion');
  assert.equal(frames.length, 6);
  assert.deepEqual(frames[1].values, [2, 5, 4, 6, 1]);
  assert.equal(frames[1].roles[0], 'success');
  assert.equal(frames[1].roles[1], 'active');
  assert.equal(frames[1].roles[2], 'default');
  assert.deepEqual(frames[1].pointers, [{index: 1, label: 'placed', role: 'active', side: 'top'}]);
});

test('frames hold independent array snapshots', () => {
  const frames = sortFrames(INPUT, 'merge');
  frames[0].values[0] = 99;
  assert.notEqual(frames[1].values[0], 99);
  assert.notEqual(frames[0].roles, frames[1].roles);
});

test('metadata records stability and space for each algorithm', () => {
  assert.equal(ALGORITHMS.insertion.stable, true);
  assert.equal(ALGORITHMS.merge.stable, true);
  assert.equal(ALGORITHMS.quick.stable, false);
  assert.equal(ALGORITHMS.heap.stable, false);
  assert.equal(ALGORITHMS.merge.space, 'O(n)');
  assert.equal(ALGORITHMS.heap.space, 'O(1)');
  assert.equal(ALGORITHMS.quick.worst, 'O(n^2)');
});

test('unknown algorithms and non-array inputs are rejected', () => {
  assert.throws(function () { sortWith(INPUT, 'bubble'); }, TypeError);
  assert.throws(function () { sortFrames(INPUT, 'bubble'); }, TypeError);
  assert.throws(function () { insertionSort('52461'); }, TypeError);
});
