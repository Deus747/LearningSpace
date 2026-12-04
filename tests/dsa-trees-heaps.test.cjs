const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-trees-heaps.js');
const H = Lab.dsa.heaps;

function expected(values) {
  return values.slice().sort((a, b) => a - b);
}

test('the reference array is a max-heap and the height formula is exact', () => {
  const heap = [90, 70, 80, 50, 60, 65, 40];
  assert.equal(H.isHeap(heap), true);
  assert.equal(H.isHeap([90, 70, 95]), false);
  assert.equal(H.isHeap([]), true);
  assert.equal(H.heapHeight(0), -1);
  assert.equal(H.heapHeight(1), 0);
  assert.equal(H.heapHeight(7), 2);
  assert.equal(H.heapHeight(8), 3);
});

test('bottom-up build and top-down insertion produce the same heap counts for n = 15', () => {
  const values = Array.from({length: 15}, (_, i) => i + 1);
  const counts = H.buildCounts(values);
  assert.equal(counts.bottomUp.comparisons, 22);
  assert.equal(counts.topDown.comparisons, 34);
  assert.ok(counts.bottomUp.comparisons < counts.topDown.comparisons);
  assert.deepEqual(H.traceBuild(values).slice(-1)[0].array.slice().sort((a, b) => a - b), values);
});

test('build traces and heapsort traces end with a heap and a sorted array', () => {
  const values = [5, 3, 8, 1, 9, 2, 7, 4, 6, 0];
  const built = H.traceBuild(values);
  const heap = built[built.length - 1].array;
  assert.equal(H.isHeap(heap), true);
  assert.deepEqual(heap.slice().sort((a, b) => a - b), expected(values));
  const sorted = H.traceHeapsort(values);
  assert.deepEqual(sorted[sorted.length - 1].array, expected(values));
  assert.deepEqual(values, [5, 3, 8, 1, 9, 2, 7, 4, 6, 0], 'input must not be mutated');
});

test('insert and extract preserve the heap property on seeded operations', () => {
  const rnd = Lab.rng(606);
  let heap = [];
  for (let step = 0; step < 120; step += 1) {
    if (heap.length === 0 || rnd.next() < 0.6) {
      const key = rnd.int(0, 100);
      const frames = H.traceInsert(heap, key);
      heap = frames[frames.length - 1].array;
      assert.equal(H.isHeap(heap), true);
    } else {
      const frames = H.traceExtractMax(heap);
      const last = frames[frames.length - 1];
      assert.equal(last.result, Math.max.apply(null, heap));
      heap = last.array;
      assert.equal(H.isHeap(heap), true);
    }
  }
});

test('extract returns the maximum and leaves a heap; empty extraction is explicit', () => {
  const frames = H.traceExtractMax([90, 70, 80, 50, 60, 65, 40]);
  const last = frames[frames.length - 1];
  assert.equal(last.result, 90);
  assert.equal(H.isHeap(last.array), true);
  assert.deepEqual(last.array.slice().sort((a, b) => a - b), [40, 50, 60, 65, 70, 80]);
  const empty = H.traceExtractMax([]);
  assert.equal(empty[0].done, true);
  assert.equal(empty[0].result, null);
});

test('invalid heaps are rejected by the traces', () => {
  assert.throws(() => H.traceInsert([1, 5], 10), RangeError);
  assert.throws(() => H.traceExtractMax([1, 5]), RangeError);
});

test('heapsort matches the built-in sort on random inputs', () => {
  const rnd = Lab.rng(717);
  for (let trial = 0; trial < 60; trial += 1) {
    const n = rnd.int(0, 18);
    const values = Array.from({length: n}, () => rnd.int(-9, 20));
    const frames = H.traceHeapsort(values);
    assert.deepEqual(frames[frames.length - 1].array, expected(values));
  }
});
