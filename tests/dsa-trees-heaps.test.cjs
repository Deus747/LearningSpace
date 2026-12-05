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

test('index arithmetic: zero-indexed formulas hold, one-indexed formulas fail on index 2', () => {
  const heap = [90, 70, 80, 50, 60, 65, 40];
  const zero = H.indexInfo(heap, 2, 'zero');
  assert.equal(zero.parent, 0);
  assert.equal(zero.left, 5);
  assert.equal(zero.right, 6);
  assert.equal(zero.parentOk, true);
  assert.equal(zero.leftValue, 65);
  assert.equal(zero.rightValue, 40);
  const one = H.indexInfo(heap, 2, 'one');
  assert.equal(one.parent, 1);
  assert.equal(one.parentValue, 70);
  assert.equal(one.parentOk, false);
  const leaf = H.indexInfo(heap, 6, 'zero');
  assert.equal(leaf.leftExists, false);
  assert.equal(leaf.rightExists, false);
  assert.equal(leaf.parentOk, true);
});

test('build work: node counts per height sum to n and the total is the exact sum', () => {
  const work = H.buildWork(15);
  assert.deepEqual(work.rows.map((row) => row.count), [8, 4, 2, 1]);
  assert.deepEqual(work.rows.map((row) => row.work), [0, 4, 4, 3]);
  assert.equal(work.totalWork, 11);
  assert.equal(work.comparisons, 22);
  assert.equal(work.bound, 30);
  assert.equal(work.height, 3);
  for (const n of [1, 2, 3, 7, 10, 15, 31]) {
    const w = H.buildWork(n);
    assert.equal(w.rows.reduce((sum, row) => sum + row.count, 0), n);
    assert.equal(w.rows.reduce((sum, row) => sum + row.work, 0), w.totalWork);
    // Every node of height h contributes exactly h levels to the sift-down total.
    assert.ok(w.totalWork <= n * w.height);
  }
});

test('decrease-key restores the max-heap property and rejects an increase', () => {
  const heap = [90, 70, 80, 50, 60, 65, 40];
  const frames = H.traceDecreaseKey(heap, 0, 5);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.deepEqual(last.array, [80, 70, 65, 50, 60, 5, 40]);
  assert.ok(H.isHeap(last.array));
  assert.equal(last.comparisons, 4);
  assert.equal(last.swaps, 2);
  assert.equal(H.traceDecreaseKey(heap, 3, 5).slice(-1)[0].swaps, 0);
  assert.throws(() => H.traceDecreaseKey(heap, 0, 91), RangeError);
  assert.throws(() => H.traceDecreaseKey(heap, 9, 1), RangeError);
  assert.throws(() => H.traceDecreaseKey([3, 1, 2], 0, 3), RangeError);
});

test('top-k returns the k largest in decreasing order and counts fewer comparisons than heapsort', () => {
  const values = [7, 3, 11, 1, 9, 5, 15, 2, 8, 4, 12, 6, 14, 10, 16, 13];
  const expected = values.slice().sort((a, b) => b - a);
  for (const k of [0, 1, 4, 8, values.length]) {
    const top = H.topK(values, k);
    assert.deepEqual(top.result, expected.slice(0, k));
    assert.equal(top.comparisons, H.topK(values, k).comparisons);
  }
  const rnd = Lab.rng(77);
  for (let trial = 0; trial < 20; trial += 1) {
    const array = Array.from({length: rnd.int(1, 24)}, () => rnd.int(-10, 30));
    const k = rnd.int(0, array.length);
    assert.deepEqual(H.topK(array, k).result, array.slice().sort((a, b) => b - a).slice(0, k));
  }
  const top4 = H.topK(values, 4);
  const sorted = H.traceHeapsort(values).slice(-1)[0];
  assert.ok(top4.comparisons < sorted.comparisons, 'top-4 ' + top4.comparisons + ' < heapsort ' + sorted.comparisons);
  assert.ok(top4.comparisons < H.topK(values, 8).comparisons);
});
