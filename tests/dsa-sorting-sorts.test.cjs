const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-sorting-sorts.js');
const S = Lab.dsa.sorts;

function expected(values) {
  return values.slice().sort((a, b) => a - b);
}

test('every sort returns the sorted array and ends with a done frame', () => {
  const cases = [
    [],
    [1],
    [2, 1],
    [3, 1, 2],
    [5, 5, 5, 5],
    [9, 8, 7, 6, 5, 4, 3, 2, 1],
    [4, 1, 3, 1, 5, 9, 2, 6, 5]
  ];
  for (const kind of S.KINDS) {
    for (const values of cases) {
      const original = values.slice();
      const frames = S.trace(kind.id, values);
      assert.ok(frames.length >= 2, kind.id);
      assert.deepEqual(frames[frames.length - 1].array, expected(values), kind.id + ' ' + values.join(','));
      assert.equal(frames[frames.length - 1].done, true);
      assert.deepEqual(values, original, 'input must not be mutated');
    }
  }
});

test('random inputs across all sorts agree with the built-in sort', () => {
  const rnd = Lab.rng(99);
  for (let trial = 0; trial < 60; trial += 1) {
    const n = rnd.int(0, 14);
    const values = Array.from({length: n}, () => rnd.int(-6, 10));
    for (const kind of S.KINDS) {
      assert.deepEqual(S.sort(kind.id, values), expected(values), kind.id + ' ' + values.join(','));
    }
  }
});

test('counters are monotone and the input array is not mutated', () => {
  const values = [7, 2, 9, 1, 5, 3];
  for (const kind of S.KINDS) {
    const frames = S.trace(kind.id, values);
    let comparisons = 0;
    let moves = 0;
    for (const f of frames) {
      assert.ok(f.comparisons >= comparisons, kind.id + ' comparisons');
      assert.ok(f.moves >= moves, kind.id + ' moves');
      comparisons = f.comparisons;
      moves = f.moves;
    }
    assert.deepEqual(values, [7, 2, 9, 1, 5, 3]);
  }
});

test('selection sort always uses exactly n(n-1)/2 comparisons', () => {
  for (let n = 0; n <= 9; n += 1) {
    const values = Array.from({length: n}, (_, i) => n - i);
    const frames = S.traceSelection(values);
    const expected = n < 2 ? 0 : n * (n - 1) / 2;
    assert.equal(frames[frames.length - 1].comparisons, expected);
  }
});

test('merge sort comparisons stay below n ceil(log2 n) for n <= 32', () => {
  const rnd = Lab.rng(5);
  for (let n = 1; n <= 32; n += 1) {
    const values = Array.from({length: n}, () => rnd.int(0, 4));
    const frames = S.traceMerge(values);
    const bound = n * Math.ceil(Math.log2(n));
    assert.ok(frames[frames.length - 1].comparisons <= bound, 'n=' + n + ' count=' + frames[frames.length - 1].comparisons);
  }
});

test('the three-element decision tree has six leaves, one per permutation', () => {
  const tree = S.decisionTree3();
  const seen = new Map();
  for (const perm of ['abc', 'acb', 'bac', 'bca', 'cab', 'cba']) {
    const result = S.decisionPath(tree, perm);
    assert.equal(result.leaf, perm, perm);
    assert.ok(result.comparisons <= 3, perm);
    seen.set(result.leaf, (seen.get(result.leaf) || 0) + 1);
  }
  assert.equal(seen.size, 6);
  for (const count of seen.values()) assert.equal(count, 1);
});

test('a decision path is consistent with the leaf order', () => {
  const tree = S.decisionTree3();
  for (const perm of ['abc', 'acb', 'bac', 'bca', 'cab', 'cba']) {
    const rank = {};
    for (let i = 0; i < 3; i += 1) rank[String.fromCharCode(97 + i)] = perm.indexOf(String.fromCharCode(97 + i));
    const result = S.decisionPath(tree, perm);
    for (const step of result.path) {
      const left = rank[String.fromCharCode(97 + step.pair[0])];
      const right = rank[String.fromCharCode(97 + step.pair[1])];
      assert.equal(step.yes, left < right, perm + ' at depth ' + step.depth);
    }
    assert.equal(result.leaf, perm);
  }
});

test('an unknown sort name is rejected', () => {
  assert.throws(() => S.trace('bogus', [1, 2]), RangeError);
});

test('counts equal the final frame and sorts agree with the oracle', () => {
  const a = [5, 2, 9, 1, 5, 6, 3, 8];
  for (const kind of Lab.dsa.sorts.KINDS.map((k) => k.id)) {
    const frames = Lab.dsa.sorts.trace(kind, a);
    const last = frames[frames.length - 1];
    assert.deepEqual(Lab.dsa.sorts.counts(kind, a), {comparisons: last.comparisons, moves: last.moves});
    assert.deepEqual(last.array, a.slice().sort((x, y) => x - y), kind);
    assert.equal(last.done, true);
  }
  assert.equal(Lab.dsa.sorts.counts('insertion', a).comparisons, 16);
  assert.equal(Lab.dsa.sorts.counts('merge', a).comparisons, 17);
});

test('stability demo: insertion preserves ties, selection reverses them', () => {
  const demo = Lab.dsa.sorts.stabilityDemo([
    {key: 2, payload: 'a'}, {key: 2, payload: 'b'}, {key: 1, payload: 'c'}
  ]);
  assert.deepEqual(demo.insertion.map((r) => r.payload).join(''), 'cab');
  assert.deepEqual(demo.selection.map((r) => r.payload).join(''), 'cba');
  assert.equal(demo.insertionStable, true);
  assert.equal(demo.selectionStable, false);
  const four = Lab.dsa.sorts.stabilityDemo([
    {key: 2, payload: 'a'}, {key: 1, payload: 'b'}, {key: 2, payload: 'c'}, {key: 1, payload: 'd'}
  ]);
  assert.equal(four.insertion.map((r) => r.payload).join(''), 'bdac');
  assert.equal(four.selection.map((r) => r.payload).join(''), 'bdca');
  assert.equal(four.insertionStable, true);
});
