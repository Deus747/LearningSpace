'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/heaps-and-priority-queues.js');
const {
  parentIndex,
  leftIndex,
  rightIndex,
  isHeap,
  siftUp,
  siftDown,
  heapify,
  push,
  pop,
  heapSort,
  topK,
  heapFrames
} = Lab.lessons.heapsAndPriorityQueues;

const ARBITRARY = [4, 10, 3, 5, 1, 8];
const VALID_HEAP = [10, 5, 8, 4, 1, 3];

test('array index formulas map a complete tree onto a zero-based array', () => {
  assert.equal(parentIndex(0), -1);
  assert.equal(parentIndex(1), 0);
  assert.equal(parentIndex(2), 0);
  assert.equal(parentIndex(5), 2);
  assert.equal(parentIndex(6), 2);
  assert.equal(leftIndex(2), 5);
  assert.equal(rightIndex(2), 6);
});

test('isHeap accepts heap order and rejects a parent smaller than a child', () => {
  assert.equal(isHeap(VALID_HEAP), true);
  assert.equal(isHeap([]), true);
  assert.equal(isHeap([9]), true);
  assert.equal(isHeap([4, 10, 3, 5, 1, 8]), false);
  assert.equal(isHeap([10, 5, 8, 4, 1, 3, 9]), false);
});

test('sift-up restores a max-heap after appending 11', () => {
  const result = siftUp([10, 5, 8, 4, 1, 3, 11], 6);
  assert.deepEqual(result.heap, [11, 5, 10, 4, 1, 3, 8]);
  assert.equal(result.comparisons, 2);
  assert.equal(result.swaps, 2);
  assert.equal(isHeap(result.heap), true);
});

test('sift-down chooses the larger child and stops at a leaf', () => {
  const result = siftDown([3, 5, 8, 4, 1], 0);
  assert.deepEqual(result.heap, [8, 5, 3, 4, 1]);
  assert.equal(result.comparisons, 2);
  assert.equal(result.swaps, 1);
  assert.equal(isHeap(result.heap), true);
});

test('bottom-up heapify uses seven comparisons and three swaps', () => {
  const result = heapify(ARBITRARY);
  assert.deepEqual(result.heap, VALID_HEAP);
  assert.equal(result.comparisons, 7);
  assert.equal(result.swaps, 3);
  assert.deepEqual(ARBITRARY, [4, 10, 3, 5, 1, 8], 'the input is not mutated');
});

test('push and pop keep the heap valid and report the moved value', () => {
  const inserted = push(VALID_HEAP, 11);
  assert.deepEqual(inserted.heap, [11, 5, 10, 4, 1, 3, 8]);
  assert.equal(inserted.comparisons, 2);
  assert.equal(inserted.swaps, 2);
  assert.deepEqual(VALID_HEAP, [10, 5, 8, 4, 1, 3], 'push does not mutate its input');

  const extracted = pop(VALID_HEAP);
  assert.equal(extracted.removed, 10);
  assert.deepEqual(extracted.heap, [8, 5, 3, 4, 1]);
  assert.equal(extracted.comparisons, 2);
  assert.equal(extracted.swaps, 1);
  assert.deepEqual(VALID_HEAP, [10, 5, 8, 4, 1, 3], 'pop does not mutate its input');
});

test('pop handles empty and single-element heaps', () => {
  assert.deepEqual(pop([]), {heap: [], removed: null, comparisons: 0, swaps: 0});
  const single = pop([7]);
  assert.equal(single.removed, 7);
  assert.deepEqual(single.heap, []);
  assert.equal(single.comparisons, 0);
});

test('heapsort sorts in place and counts fifteen comparisons and twelve swaps', () => {
  const result = heapSort(ARBITRARY);
  assert.deepEqual(result.heap, [1, 3, 4, 5, 8, 10]);
  assert.equal(result.comparisons, 15);
  assert.equal(result.swaps, 12);
  assert.equal(isHeap(result.heap), false, 'ascending order is not a max-heap');
  assert.deepEqual(ARBITRARY, [4, 10, 3, 5, 1, 8]);
  assert.deepEqual(heapSort([]).heap, []);
  assert.deepEqual(heapSort([2]).heap, [2]);

  const alreadyHeap = heapSort(VALID_HEAP);
  assert.deepEqual(alreadyHeap.heap, [1, 3, 4, 5, 8, 10]);
  assert.equal(alreadyHeap.comparisons, 13);
  assert.equal(alreadyHeap.swaps, 9);
});

test('topK returns the k largest values in ascending order', () => {
  const result = topK([5, 1, 9, 3, 7, 2], 3);
  assert.deepEqual(result.values, [5, 7, 9]);
  assert.equal(result.comparisons, 9);
  assert.deepEqual(topK([5, 1, 9], 0), {values: [], comparisons: 0});
  assert.deepEqual(topK([5, 1, 9], 3).values, [1, 5, 9]);
  assert.deepEqual(topK([5, 1, 9], 10).values, [1, 5, 9]);
});

test('heapFrames build starts arbitrary and ends with the valid heap', () => {
  const frames = heapFrames(ARBITRARY, 'build');
  assert.equal(frames.length, 12);
  const last = frames[frames.length - 1];
  assert.equal(last.kind, 'done');
  assert.deepEqual(last.heap, VALID_HEAP);
  assert.equal(last.comparisons, 7);
  assert.equal(last.swaps, 3);
  assert.equal(frames[0].kind, 'start');
  assert.equal(isHeap(last.heap), true);

  const swapFrames = frames.filter(function (frame) { return frame.kind === 'swap'; });
  assert.equal(swapFrames.length, 3);
  assert.ok(swapFrames.every(function (frame) {
    return frame.heap.length === ARBITRARY.length && Array.isArray(frame.swapPair);
  }));
});

test('heapFrames push and pop end with the same heap as the pure operations', () => {
  const pushed = heapFrames(VALID_HEAP, 'push', 11);
  const pushedLast = pushed[pushed.length - 1];
  assert.deepEqual(pushedLast.heap, push(VALID_HEAP, 11).heap);
  assert.equal(pushedLast.comparisons, 2);
  assert.equal(pushedLast.swaps, 2);
  assert.equal(pushed[pushed.length - 2].kind, 'swap');

  const popped = heapFrames(VALID_HEAP, 'pop');
  const poppedLast = popped[popped.length - 1];
  assert.deepEqual(poppedLast.heap, pop(VALID_HEAP).heap);
  assert.equal(poppedLast.comparisons, 2);
  const extract = popped.find(function (frame) { return frame.kind === 'extract'; });
  assert.equal(extract.removed, 10);
});

test('heapFrames sort ends sorted with a green suffix in every locked frame', () => {
  const frames = heapFrames(VALID_HEAP, 'sort');
  const last = frames[frames.length - 1];
  assert.deepEqual(last.heap, [1, 3, 4, 5, 8, 10]);
  assert.equal(last.comparisons, heapSort(VALID_HEAP).comparisons);
  assert.equal(last.swaps, heapSort(VALID_HEAP).swaps);
  const locked = frames.filter(function (frame) { return frame.kind === 'locked'; });
  assert.equal(locked.length, 5);
  assert.equal(locked[0].roles[5], 'success');
  assert.equal(locked[4].roles[1], 'success');
});

test('frames hold independent array snapshots and roles', () => {
  const frames = heapFrames(ARBITRARY, 'build');
  frames[0].heap[0] = 999;
  assert.notEqual(frames[1].heap[0], 999);
  assert.notEqual(frames[0].roles, frames[1].roles);
});

test('invalid input is rejected with TypeError or RangeError', () => {
  assert.throws(function () { heapFrames(ARBITRARY, 'merge'); }, TypeError);
  assert.throws(function () { heapFrames(VALID_HEAP, 'push'); }, TypeError);
  assert.throws(function () { heapFrames('4,10', 'build'); }, TypeError);
  assert.throws(function () { isHeap(null); }, TypeError);
  assert.throws(function () { siftUp(VALID_HEAP, 6); }, RangeError);
  assert.throws(function () { siftDown(VALID_HEAP, 0, 7); }, RangeError);
  assert.throws(function () { topK(VALID_HEAP, -1); }, RangeError);
  assert.throws(function () { topK(VALID_HEAP, 1.5); }, RangeError);
});
