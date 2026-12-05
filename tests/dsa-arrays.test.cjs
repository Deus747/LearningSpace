const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-arrays.js');
const A = Lab.dsa.arrays;

test('address arithmetic is base + index * stride in one and two dimensions', () => {
  assert.equal(A.address1D(2000, 0, 4), 2000);
  assert.equal(A.address1D(2000, 5, 4), 2020);
  assert.equal(A.address1D(1000, 3, 8), 1024);
  assert.equal(A.address2D(2000, 0, 0, 3, 4, 4), 2000);
  assert.equal(A.address2D(2000, 1, 2, 3, 4, 4), 2024);
  assert.equal(A.address2D(2000, 2, 3, 3, 4, 4), 2044);
  assert.equal(A.address2D(2000, 2, 4, 3, 4, 4), NaN);
  assert.deepEqual(A.indexGrid(2, 3), [[0, 1, 2], [3, 4, 5]]);
});

test('rotateRight matches a slicing oracle, including negative and oversized shifts', () => {
  assert.deepEqual(A.rotateRight([1, 2, 3, 4, 5, 6, 7], 3), [5, 6, 7, 1, 2, 3, 4]);
  assert.deepEqual(A.rotateRight([1, 2, 3], 0), [1, 2, 3]);
  assert.deepEqual(A.rotateRight([1, 2, 3], 3), [1, 2, 3]);
  assert.deepEqual(A.rotateRight([1, 2, 3], 4), [3, 1, 2]);
  assert.deepEqual(A.rotateRight([1, 2, 3], -1), [2, 3, 1]);
  assert.deepEqual(A.rotateRight([], 5), []);
  for (let n = 1; n <= 12; n += 1) {
    const a = Array.from({length: n}, (_, i) => i * i - 3);
    for (let k = -2 * n; k <= 2 * n; k += 1) {
      const got = A.rotateRight(a, k);
      const shift = ((k % n) + n) % n;
      assert.deepEqual(got, a.slice(n - shift).concat(a.slice(0, n - shift)));
      assert.equal(got.length, n);
      assert.deepEqual(got.slice().sort((x, y) => x - y), a.slice().sort((x, y) => x - y));
    }
  }
});

test('the three-reversal trace ends at the rotation and never loses an element', () => {
  const input = [1, 2, 3, 4, 5, 6, 7];
  const frames = A.rotateReversalTrace(input, 3);
  assert.ok(frames.length > 5);
  frames.forEach((frame) => {
    assert.equal(frame.values.length, input.length);
    assert.deepEqual(frame.values.slice().sort((x, y) => x - y), input.slice().sort((x, y) => x - y));
    assert.equal(frame.moves, 2 * frame.swaps);
  });
  assert.deepEqual(frames[frames.length - 1].values, A.rotateRight(input, 3));
  assert.equal(frames[frames.length - 1].phase, 'done');
  // floor(7/2) + floor(3/2) + floor(4/2) swaps.
  assert.equal(frames[frames.length - 1].swaps, 3 + 1 + 2);
  assert.deepEqual(A.rotateReversalTrace([], 4).slice(-1)[0].values, []);
  assert.deepEqual(A.rotateReversalTrace([9], 5).slice(-1)[0].values, [9]);
});

test('Lomuto partition places the pivot and keeps every value', () => {
  const input = [3, 8, 2, 5, 1, 4, 7, 6];
  const result = A.partition(input, 3);      // pivot 5
  assert.equal(result.values[result.pivot], 5);
  for (let i = 0; i < result.pivot; i += 1) assert.ok(result.values[i] < 5);
  for (let i = result.pivot + 1; i < result.values.length; i += 1) assert.ok(result.values[i] >= 5);
  assert.deepEqual(result.values.slice().sort((x, y) => x - y), input.slice().sort((x, y) => x - y));
  const frames = A.partitionTrace(input, 3);
  assert.deepEqual(frames[frames.length - 1].values, result.values);
  assert.equal(frames[frames.length - 1].pivot, result.pivot);
  assert.deepEqual(A.partitionTrace([])[0].values, []);
  for (let n = 1; n <= 10; n += 1) {
    const a = Array.from({length: n}, (_, i) => (i * 7 + 3) % 11);
    const r = A.partition(a, n - 1);
    assert.equal(r.values[r.pivot], a[n - 1]);
    assert.deepEqual(r.values.slice().sort((x, y) => x - y), a.slice().sort((x, y) => x - y));
  }
});

test('sorted deduplication keeps the first occurrence order and reports the new length', () => {
  const r = A.removeDuplicatesSorted([1, 1, 2, 2, 2, 3, 5, 5]);
  assert.equal(r.length, 4);
  assert.deepEqual(r.values, [1, 2, 3, 5]);
  assert.deepEqual(A.removeDuplicatesSorted([]).values, []);
  assert.equal(A.removeDuplicatesSorted([4, 4, 4]).length, 1);
  assert.equal(A.removeDuplicatesSorted([1, 2, 3]).length, 3);
});

test('repeated concatenation copies the sum of the running lengths; join copies once', () => {
  assert.equal(A.concatCost(['ab', 'cd', 'ef']), 12);
  assert.equal(A.joinCost(['ab', 'cd', 'ef']), 6);
  const parts = Array.from({length: 10}, () => 'x');
  assert.equal(A.joinCost(parts), 10);
  assert.equal(A.concatCost(parts), 55);
});

test('the input parser rejects malformed and out-of-range values without throwing', () => {
  assert.deepEqual(A.parseIntList('1, 2 3'), {ok: true, values: [1, 2, 3]});
  assert.equal(A.parseIntList('1, x').ok, false);
  assert.equal(A.parseIntList('').ok, false);
  assert.equal(A.parseIntList('1, 2, 3', {maxLen: 2}).ok, false);
  assert.equal(A.parseIntList('100', {max: 99}).ok, false);
  assert.match(A.parseIntList('1, x').error, /not an integer/);
});

test('[[0]*3]*3 shares one row while a comprehension builds independent rows', () => {
  const shared = A.aliasRows({mode: 'shared', rows: 3, cols: 3, mutations: [{r: 0, c: 0, value: 7}]});
  assert.deepEqual(shared.rows, [[7, 0, 0], [7, 0, 0], [7, 0, 0]]);
  assert.deepEqual(shared.rowIds, [0, 0, 0]);
  assert.equal(shared.shared, true);
  const independent = A.aliasRows({mode: 'independent', rows: 3, cols: 3, mutations: [{r: 0, c: 0, value: 7}]});
  assert.deepEqual(independent.rows, [[7, 0, 0], [0, 0, 0], [0, 0, 0]]);
  assert.deepEqual(independent.rowIds, [0, 1, 2]);
  assert.equal(independent.shared, false);
  // Out-of-range mutations are ignored, never thrown.
  assert.deepEqual(A.aliasRows({mode: 'independent', rows: 2, cols: 2, mutations: [{r: 3, c: 0, value: 9}]}).rows,
    [[0, 0], [0, 0]]);
});

test('UTF-8 units count code points and bytes with exact boundaries', () => {
  const u = A.utf8Units('a\u00e9\u6570');
  assert.equal(u.codePoints, 3);
  assert.equal(u.bytes, 6);
  assert.deepEqual(u.units.map((x) => x.bytes), [[0x61], [0xc3, 0xa9], [0xe6, 0x95, 0xb0]]);
  assert.deepEqual(u.boundaries, [0, 1, 3, 6]);
  assert.deepEqual(A.utf8Units('').units, []);
  assert.equal(A.utf8Units('').bytes, 0);
  assert.deepEqual(A.utf8BytesOf(0x1f600), [0xf0, 0x9f, 0x98, 0x80]);
  assert.equal(A.utf8Units('\u20ac').bytes, 3);
});
