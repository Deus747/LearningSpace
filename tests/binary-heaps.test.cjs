/*
 * Unit tests for L02 — Binary Heaps and Priority Queues.
 * Run with: node --test tests/*.test.cjs
 *
 * The expected counts below were computed by hand from the frame generators'
 * documented rule: one comparison per parent-child test, one extra comparison
 * when a sift-down chooses between two children, and one swap per exchange.
 */

const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/core.js');
require('../assets/js/lib/rng.js');
require('../assets/js/lessons/binary-heaps.js');
const H = Lab.lessons.binaryHeaps;

function sorted(values) {
  return values.slice().sort(function (a, b) { return a - b; });
}

function multiset(values) {
  return sorted(values).join(',');
}

function finalFrame(frames) {
  assert.ok(Array.isArray(frames) && frames.length > 0, 'expected at least one frame');
  return frames[frames.length - 1];
}

function assertValidHeap(heap, kind) {
  for (let i = 1; i < heap.length; i += 1) {
    const parent = heap[Math.floor((i - 1) / 2)];
    if (kind === 'max') assert.ok(parent >= heap[i], 'max-heap violated at index ' + i);
    else assert.ok(parent <= heap[i], 'min-heap violated at index ' + i);
  }
}

function assertFramesWellFormed(frames) {
  let previousComparisons = 0;
  let previousSwaps = 0;
  for (const frame of frames) {
    assert.ok(Array.isArray(frame.heap));
    assert.equal(typeof frame.message, 'string');
    assert.ok(frame.message.length > 0);
    assert.ok(frame.roles && typeof frame.roles === 'object');
    assert.ok(frame.swapPair === null || Array.isArray(frame.swapPair));
    assert.ok(frame.compared === null || Array.isArray(frame.compared));
    assert.ok(frame.counters && Number.isInteger(frame.counters.comparisons));
    assert.ok(frame.counters.comparisons >= previousComparisons);
    assert.ok(frame.counters.swaps >= previousSwaps);
    previousComparisons = frame.counters.comparisons;
    previousSwaps = frame.counters.swaps;
  }
}

function permutations(values) {
  if (values.length <= 1) return [values.slice()];
  const result = [];
  for (let i = 0; i < values.length; i += 1) {
    const rest = values.slice(0, i).concat(values.slice(i + 1));
    for (const tail of permutations(rest)) result.push([values[i]].concat(tail));
  }
  return result;
}

/* ------------------------------------------------------------------ *
 * Index formulas and heap predicate
 * ------------------------------------------------------------------ */

test('index formulas: parent and children agree, leaves start at floor(n/2)', function () {
  assert.equal(H.parentIndex(0), 0);
  assert.equal(H.parentIndex(1), 0);
  assert.equal(H.parentIndex(2), 0);
  assert.equal(H.parentIndex(3), 1);
  assert.equal(H.parentIndex(4), 1);
  assert.equal(H.parentIndex(5), 2);
  assert.equal(H.parentIndex(6), 2);
  assert.equal(H.leftChildIndex(2), 5);
  assert.equal(H.rightChildIndex(2), 6);
  for (let n = 1; n <= 32; n += 1) {
    for (let i = 1; i < n; i += 1) {
      assert.ok(H.leftChildIndex(H.parentIndex(i)) === i || H.rightChildIndex(H.parentIndex(i)) === i);
    }
    for (let i = 0; i < n; i += 1) {
      const hasChild = H.leftChildIndex(i) < n;
      assert.equal(hasChild, i < Math.floor(n / 2), 'leaf boundary at n=' + n + ', i=' + i);
    }
  }
});

test('isValidHeap accepts heaps and rejects one local violation', function () {
  assert.equal(H.isValidHeap([1, 3, 2, 7, 4, 5, 6], 'min'), true);
  assert.equal(H.isValidHeap([1, 3, 2, 0, 4, 5, 6], 'min'), false);
  assert.equal(H.isValidHeap([7, 4, 6, 3, 1, 5, 2], 'max'), true);
  assert.equal(H.isValidHeap([7, 8, 6, 3, 1, 5, 2], 'max'), false);
  assert.equal(H.isValidHeap([], 'min'), true);
  assert.equal(H.isValidHeap([42], 'max'), true);
  assert.equal(H.isValidHeap(null, 'min'), false);
});

/* ------------------------------------------------------------------ *
 * Insertion
 * ------------------------------------------------------------------ */

test('insert 0 into the running example: three comparisons, three swaps', function () {
  const frames = H.heapInsertFrames([1, 3, 2, 7, 4, 5, 6], 0, 'min');
  assertFramesWellFormed(frames);
  const last = finalFrame(frames);
  assert.deepEqual(last.heap, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(last.counters.comparisons, 3);
  assert.equal(last.counters.swaps, 3);
  assert.equal(last.phase, 'done');
  assert.equal(H.isValidHeap(last.heap, 'min'), true);
  assert.equal(multiset(last.heap), multiset([1, 3, 2, 7, 4, 5, 6, 0]));
});

test('insert into an empty heap and a single-element heap', function () {
  const empty = finalFrame(H.heapInsertFrames([], 5, 'min'));
  assert.deepEqual(empty.heap, [5]);
  assert.equal(empty.counters.comparisons, 0);
  assert.equal(empty.counters.swaps, 0);
  assert.equal(empty.phase, 'done');

  const single = finalFrame(H.heapInsertFrames([5], 1, 'min'));
  assert.deepEqual(single.heap, [1, 5]);
  assert.equal(single.counters.comparisons, 1);
  assert.equal(single.counters.swaps, 1);
});

test('max-heap insertion is the symmetric comparison', function () {
  const frames = H.heapInsertFrames([7, 4, 6, 3, 1, 5, 2], 8, 'max');
  const last = finalFrame(frames);
  assert.deepEqual(last.heap, [8, 7, 6, 4, 1, 5, 2, 3]);
  assert.equal(last.counters.comparisons, 3);
  assert.equal(last.counters.swaps, 3);
  assert.equal(H.isValidHeap(last.heap, 'max'), true);
});

test('insertion handles duplicates without swapping on equality', function () {
  const frames = H.heapInsertFrames([1, 2, 2], 2, 'min');
  const last = finalFrame(frames);
  assert.deepEqual(last.heap, [1, 2, 2, 2]);
  assert.equal(last.counters.comparisons, 1);
  assert.equal(last.counters.swaps, 0);
  assert.equal(H.isValidHeap(last.heap, 'min'), true);
});

test('insertion rejects a non-finite value with one error frame', function () {
  const frames = H.heapInsertFrames([1, 2], NaN, 'min');
  assert.equal(frames.length, 1);
  assert.equal(frames[0].phase, 'error');
  assert.deepEqual(frames[0].heap, [1, 2]);
  assert.match(frames[0].message, /finite/);
});

/* ------------------------------------------------------------------ *
 * Extract
 * ------------------------------------------------------------------ */

test('extract the running example: three comparisons, two swaps', function () {
  const frames = H.heapExtractFrames([1, 3, 2, 7, 4, 5, 6], 'min');
  assertFramesWellFormed(frames);
  const last = finalFrame(frames);
  assert.deepEqual(last.heap, [2, 3, 5, 7, 4, 6]);
  assert.equal(last.counters.comparisons, 3);
  assert.equal(last.counters.swaps, 2);
  assert.equal(last.phase, 'done');
  assert.equal(H.isValidHeap(last.heap, 'min'), true);
});

test('repeated extract-min returns the multiset in nondecreasing order', function () {
  const original = [5, 3, 8, 1, 4, 2];
  const roots = [];
  let heap = finalFrame(H.heapifyFrames(original, 'min')).heap;
  while (heap.length > 0) {
    roots.push(heap[0]);
    heap = finalFrame(H.heapExtractFrames(heap, 'min')).heap;
  }
  assert.deepEqual(roots, [1, 2, 3, 4, 5, 8]);
  assert.deepEqual(roots, sorted(original));
});

test('repeated extract-max returns the multiset in nonincreasing order', function () {
  let heap = finalFrame(H.heapifyFrames([5, 3, 8, 1, 4, 2], 'max')).heap;
  const roots = [];
  while (heap.length > 0) {
    roots.push(heap[0]);
    heap = finalFrame(H.heapExtractFrames(heap, 'max')).heap;
  }
  assert.deepEqual(roots, sorted([5, 3, 8, 1, 4, 2]).reverse());
});

test('empty extract is a single no-op error frame', function () {
  for (const kind of ['min', 'max']) {
    const frames = H.heapExtractFrames([], kind);
    assert.equal(frames.length, 1);
    assert.equal(frames[0].phase, 'error');
    assert.deepEqual(frames[0].heap, []);
    assert.equal(frames[0].counters.comparisons, 0);
    assert.equal(frames[0].counters.swaps, 0);
    assert.match(frames[0].message, /empty/);
  }
});

test('single-element extract leaves an empty heap', function () {
  const last = finalFrame(H.heapExtractFrames([7], 'min'));
  assert.deepEqual(last.heap, []);
  assert.equal(last.phase, 'done');
  assert.equal(last.counters.comparisons, 0);
  assert.equal(last.counters.swaps, 0);
});

/* ------------------------------------------------------------------ *
 * Arbitrary deletion
 * ------------------------------------------------------------------ */

test('delete index 2 from the running example sifts down', function () {
  const frames = H.heapDeleteFrames([1, 3, 2, 7, 4, 5, 6], 2, 'min');
  assertFramesWellFormed(frames);
  const last = finalFrame(frames);
  assert.deepEqual(last.heap, [1, 3, 5, 7, 4, 6]);
  assert.equal(last.counters.comparisons, 2);
  assert.equal(last.counters.swaps, 1);
  assert.equal(H.isValidHeap(last.heap, 'min'), true);
});

test('delete can require sift-up when the last element is smaller than the parent', function () {
  const start = [1, 2, 3, 10, 4, 5, 6, 11, 12, 7];
  assert.equal(H.isValidHeap(start, 'min'), true);
  const frames = H.heapDeleteFrames(start, 7, 'min');
  const last = finalFrame(frames);
  assert.deepEqual(last.heap, [1, 2, 3, 7, 4, 5, 6, 10, 12]);
  assert.equal(last.counters.comparisons, 3);
  assert.equal(last.counters.swaps, 1);
  assert.equal(H.isValidHeap(last.heap, 'min'), true);
});

test('deleting the last slot needs no sift and removing a single element empties the heap', function () {
  const tail = finalFrame(H.heapDeleteFrames([1, 3, 2], 2, 'min'));
  assert.deepEqual(tail.heap, [1, 3]);
  assert.equal(tail.counters.comparisons, 0);
  assert.equal(tail.counters.swaps, 0);
  assert.equal(tail.phase, 'done');

  const single = finalFrame(H.heapDeleteFrames([9], 0, 'min'));
  assert.deepEqual(single.heap, []);
  assert.equal(single.phase, 'done');
});

test('deleting an invalid index or from an empty heap is a no-op error frame', function () {
  const start = [1, 3, 2];
  const invalid = H.heapDeleteFrames(start, 99, 'min');
  assert.equal(invalid.length, 1);
  assert.equal(invalid[0].phase, 'error');
  assert.deepEqual(invalid[0].heap, start);
  assert.match(invalid[0].message, /outside/);

  const empty = H.heapDeleteFrames([], 0, 'max');
  assert.equal(empty.length, 1);
  assert.equal(empty[0].phase, 'error');
  assert.match(empty[0].message, /empty/);
});

test('delete works in a max-heap and preserves the order property', function () {
  const start = [9, 7, 6, 4, 1, 5, 2, 3];
  assert.equal(H.isValidHeap(start, 'max'), true);
  const last = finalFrame(H.heapDeleteFrames(start, 1, 'max'));
  assert.equal(last.heap.length, start.length - 1);
  assert.equal(multiset(last.heap), multiset(start.filter(function (_value, index) { return index !== 1; })));
  assert.equal(H.isValidHeap(last.heap, 'max'), true);
});

/* ------------------------------------------------------------------ *
 * Decrease-key / priority update
 * ------------------------------------------------------------------ */

test('decrease-key on a min-heap sifts up: two comparisons, two swaps', function () {
  const frames = H.heapDecreaseKeyFrames([1, 3, 2, 7, 4, 5, 6], 5, 0, 'min');
  assertFramesWellFormed(frames);
  const last = finalFrame(frames);
  assert.deepEqual(last.heap, [0, 3, 1, 7, 4, 2, 6]);
  assert.equal(last.counters.comparisons, 2);
  assert.equal(last.counters.swaps, 2);
  assert.equal(H.isValidHeap(last.heap, 'min'), true);
});

test('max-heap priority improvement increases the numeric value and sifts up', function () {
  const last = finalFrame(H.heapDecreaseKeyFrames([7, 4, 6, 3, 1, 5, 2], 5, 9, 'max'));
  assert.deepEqual(last.heap, [9, 4, 7, 3, 1, 6, 2]);
  assert.equal(last.counters.comparisons, 2);
  assert.equal(last.counters.swaps, 2);
  assert.equal(H.isValidHeap(last.heap, 'max'), true);
});

test('priority update rejects a worsening key, an invalid index and non-finite input', function () {
  const worse = H.heapDecreaseKeyFrames([1, 3, 2], 1, 9, 'min');
  assert.equal(worse.length, 1);
  assert.equal(worse[0].phase, 'error');
  assert.deepEqual(worse[0].heap, [1, 3, 2]);
  assert.match(worse[0].message, /improvement/);

  const badIndex = H.heapDecreaseKeyFrames([1, 3, 2], 7, 0, 'min');
  assert.equal(badIndex[0].phase, 'error');
  assert.match(badIndex[0].message, /outside/);

  const badValue = H.heapDecreaseKeyFrames([1, 3, 2], 1, NaN, 'min');
  assert.equal(badValue[0].phase, 'error');
  assert.match(badValue[0].message, /finite/);
});

/* ------------------------------------------------------------------ *
 * Bottom-up heapify
 * ------------------------------------------------------------------ */

test('heapify [5,4,3,2,1]: hand-computed six comparisons and three swaps', function () {
  const frames = H.heapifyFrames([5, 4, 3, 2, 1], 'min');
  assertFramesWellFormed(frames);
  const last = finalFrame(frames);
  assert.deepEqual(last.heap, [1, 2, 3, 5, 4]);
  assert.equal(last.counters.comparisons, 6);
  assert.equal(last.counters.swaps, 3);
  assert.equal(last.phase, 'done');
  assert.equal(H.isValidHeap(last.heap, 'min'), true);
  assert.equal(multiset(last.heap), multiset([5, 4, 3, 2, 1]));
});

test('heapify of every permutation of 1..5 yields a valid min-heap and max-heap', function () {
  const all = permutations([1, 2, 3, 4, 5]);
  assert.equal(all.length, 120);
  for (const values of all) {
    for (const kind of ['min', 'max']) {
      const last = finalFrame(H.heapifyFrames(values, kind));
      assert.equal(last.phase, 'done');
      assert.deepEqual(sorted(last.heap), [1, 2, 3, 4, 5]);
      assertValidHeap(last.heap, kind);
      const cost = H.heapifyCost(values, kind);
      assert.deepEqual(last.heap, cost.heap);
      assert.equal(last.counters.comparisons, cost.comparisons);
      assert.equal(last.counters.swaps, cost.swaps);
      assert.ok(cost.swaps <= values.length, 'heapify swaps should not exceed n');
    }
  }
});

test('heapify empty and single-element arrays are already valid', function () {
  const empty = H.heapifyFrames([], 'min');
  assert.equal(empty.length, 1);
  assert.equal(empty[0].phase, 'done');
  assert.deepEqual(empty[0].heap, []);

  const single = H.heapifyFrames([7], 'max');
  assert.equal(single.length, 1);
  assert.equal(single[0].phase, 'done');
  assert.deepEqual(single[0].heap, [7]);
  assert.equal(single[0].counters.comparisons, 0);
  assert.equal(H.heapifyCost([7], 'max').swaps, 0);
});

test('heapify with duplicates does not need a swap when the order already holds', function () {
  const last = finalFrame(H.heapifyFrames([2, 2, 2], 'min'));
  assert.deepEqual(last.heap, [2, 2, 2]);
  assert.equal(last.counters.comparisons, 2);
  assert.equal(last.counters.swaps, 0);
});

test('heapifyCost and repeatedInsertCost preserve the multiset and produce valid heaps', function () {
  const values = [9, 4, 7, 1, 8, 2, 6, 3, 5, 0, 11, 10, 13, 12, 14];
  for (const kind of ['min', 'max']) {
    const bottomUp = H.heapifyCost(values, kind);
    const inserts = H.repeatedInsertCost(values, kind);
    assert.equal(bottomUp.n, values.length);
    assert.equal(inserts.n, values.length);
    assert.deepEqual(sorted(bottomUp.heap), sorted(values));
    assert.deepEqual(sorted(inserts.heap), sorted(values));
    assertValidHeap(bottomUp.heap, kind);
    assertValidHeap(inserts.heap, kind);
    assert.ok(bottomUp.swaps <= values.length);
    assert.ok(bottomUp.comparisons <= 2 * values.length);
  }
});

test('repeated insertion on [5,4,3,2,1] uses six comparisons and six swaps', function () {
  const cost = H.repeatedInsertCost([5, 4, 3, 2, 1], 'min');
  assert.deepEqual(cost.heap, [1, 2, 4, 5, 3]);
  assert.equal(cost.comparisons, 6);
  assert.equal(cost.swaps, 6);
  assert.equal(H.isValidHeap(cost.heap, 'min'), true);
});

test('samplePermutation is deterministic and is a permutation of 1..n', function () {
  for (const n of [7, 15, 31, 63]) {
    const a = H.samplePermutation(n, 7);
    const b = H.samplePermutation(n, 7);
    assert.deepEqual(a, b);
    assert.deepEqual(sorted(a), Array.from({length: n}, function (_value, index) { return index + 1; }));
  }
});

/* ------------------------------------------------------------------ *
 * Running median
 * ------------------------------------------------------------------ */

function bruteMedian(values) {
  const copy = sorted(values);
  const n = copy.length;
  return n % 2 === 1 ? copy[(n - 1) / 2] : (copy[n / 2 - 1] + copy[n / 2]) / 2;
}

test('running median matches a sorted prefix at every step for the default stream', function () {
  const stream = [5, 15, 1, 3, 8, 7, 9, 10, 20, 2];
  const frames = H.runningMedianFrames(stream);
  assert.equal(frames.length, stream.length);
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    assert.equal(frame.median, bruteMedian(stream.slice(0, i + 1)), 'median at prefix ' + (i + 1));
    assertValidHeap(frame.lower, 'max');
    assertValidHeap(frame.upper, 'min');
    assert.ok(frame.lower.length === frame.upper.length || frame.lower.length === frame.upper.length + 1);
    if (frame.lower.length && frame.upper.length) {
      assert.ok(frame.lower[0] <= frame.upper[0], 'lower top must not exceed upper top');
    }
  }
  assert.equal(frames[3].median, 4);
  assert.equal(frames[9].median, 7.5);
});

test('running median handles duplicates, even prefixes and negative values', function () {
  const cases = [
    [2, 2, 2, 2],
    [-5, -1, -3],
    [1, 2],
    [1, 2, 3, 4, 5, 6],
    [7, 7, 1, 1, 9, 9, 3]
  ];
  for (const stream of cases) {
    const frames = H.runningMedianFrames(stream);
    for (let i = 0; i < frames.length; i += 1) {
      assert.equal(frames[i].median, bruteMedian(stream.slice(0, i + 1)),
        'stream ' + stream.join(',') + ' prefix ' + (i + 1));
      assertValidHeap(frames[i].lower, 'max');
      assertValidHeap(frames[i].upper, 'min');
    }
  }
  const duplicates = H.runningMedianFrames([2, 2, 2, 2]);
  assert.deepEqual(duplicates.map(function (frame) { return frame.median; }), [2, 2, 2, 2]);
});

test('running median of an empty stream has no frames; one value is its own median', function () {
  assert.deepEqual(H.runningMedianFrames([]), []);
  const one = H.runningMedianFrames([42]);
  assert.equal(one.length, 1);
  assert.equal(one[0].median, 42);
  assert.deepEqual(one[0].lower, [42]);
  assert.deepEqual(one[0].upper, []);
});

/* ------------------------------------------------------------------ *
 * Frame bookkeeping and symmetry
 * ------------------------------------------------------------------ */

test('every frame family reports monotone counters and a final done frame', function () {
  const families = [
    H.heapInsertFrames([4, 1, 3], 2, 'min'),
    H.heapInsertFrames([4, 1, 3], 5, 'max'),
    H.heapExtractFrames([4, 1, 3], 'min'),
    H.heapDeleteFrames([4, 1, 3], 1, 'min'),
    H.heapDecreaseKeyFrames([1, 4, 3], 1, 0, 'min'),
    H.heapifyFrames([4, 1, 3], 'min')
  ];
  for (const frames of families) {
    assertFramesWellFormed(frames);
    assert.equal(frames[frames.length - 1].phase, 'done');
  }
});

test('max-heap insert/extract/delete stay valid under repeated operations', function () {
  let heap = [3, 1, 7, 8, 2, 6, 5, 4];
  const original = heap.slice();
  heap = finalFrame(H.heapifyFrames(heap, 'max')).heap;
  assertValidHeap(heap, 'max');
  heap = finalFrame(H.heapInsertFrames(heap, 9, 'max')).heap;
  assertValidHeap(heap, 'max');
  heap = finalFrame(H.heapExtractFrames(heap, 'max')).heap;
  assertValidHeap(heap, 'max');
  heap = finalFrame(H.heapDeleteFrames(heap, 2, 'max')).heap;
  assertValidHeap(heap, 'max');
  heap = finalFrame(H.heapDecreaseKeyFrames(heap, 3, 99, 'max')).heap;
  assertValidHeap(heap, 'max');
  assert.equal(heap.length, original.length - 1);
});
