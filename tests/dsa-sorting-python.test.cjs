const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-sorting-python.js');
const S = Lab.dsa.pysort;

const RECORDS = [
  {name: 'A', grade: 85, city: 'Oslo'},
  {name: 'B', grade: 90, city: 'Lima'},
  {name: 'C', grade: 85, city: 'Berlin'},
  {name: 'D', grade: 90, city: 'Oslo'},
  {name: 'E', grade: 78, city: 'Lima'}
];

function oracle(records, keys) {
  return records.map((record, index) => ({record, index}))
    .sort((p, q) => {
      for (const key of keys) {
        if (p.record[key] < q.record[key]) return -1;
        if (p.record[key] > q.record[key]) return 1;
      }
      return p.index - q.index;
    })
    .map((entry) => entry.record);
}

test('stable sort by one key keeps the input order of equal keys', () => {
  const sorted = S.stableSortByKey(RECORDS, 'grade');
  assert.deepEqual(sorted.map((r) => r.name), ['E', 'A', 'C', 'B', 'D']);
  assert.equal(RECORDS[0].name, 'A', 'the input array must not be mutated');
});

test('multi-key stable passes equal a lexicographic sort', () => {
  assert.deepEqual(S.stableSortByKeys(RECORDS, ['grade', 'city']).map((r) => r.name), ['E', 'C', 'A', 'B', 'D']);
  assert.deepEqual(S.stableSortByKeys(RECORDS, ['city', 'grade']).map((r) => r.name), ['C', 'E', 'B', 'A', 'D']);
  const rnd = Lab.rng(55);
  for (let trial = 0; trial < 80; trial += 1) {
    const n = rnd.int(0, 12);
    const records = Array.from({length: n}, (_, i) => ({
      id: i,
      a: rnd.int(0, 3),
      b: rnd.int(0, 3)
    }));
    assert.deepEqual(S.stableSortByKeys(records, ['a', 'b']), oracle(records, ['a', 'b']));
    assert.deepEqual(S.stableSortByKeys(records, ['b', 'a']), oracle(records, ['b', 'a']));
  }
});

test('the worked multi-key trace produces the exact order and reports ties', () => {
  const frames = S.traceMultiKey(RECORDS, ['grade', 'city']);
  assert.equal(frames.length, 3);
  assert.deepEqual(frames[0].records.map((r) => r.name), ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual(frames[1].records.map((r) => r.name), ['C', 'B', 'E', 'A', 'D']);
  assert.deepEqual(frames[2].records.map((r) => r.name), ['E', 'C', 'A', 'B', 'D']);
  assert.equal(frames[2].done, true);
  const grades = frames[2].ties.map((group) => group.value);
  assert.deepEqual(grades.sort((a, b) => a - b), [85, 90]);
  const grade85 = frames[2].ties.filter((group) => group.value === 85)[0];
  assert.deepEqual(grade85.indices, [1, 2]);
});

test('single-key and empty traces are handled without special cases', () => {
  const frames = S.traceMultiKey(RECORDS, ['grade']);
  assert.equal(frames.length, 2);
  assert.equal(frames[1].done, true);
  assert.deepEqual(frames[1].records.map((r) => r.name), ['E', 'A', 'C', 'B', 'D']);
  const empty = S.traceMultiKey([], ['grade']);
  assert.equal(empty.length, 2);
  assert.equal(empty[1].done, true);
  assert.deepEqual(S.stableSortByKeys([], ['grade']), []);
});

test('tie groups report only repeated values with their positions', () => {
  assert.deepEqual(S.tieGroups(RECORDS, 'grade'), [
    {value: 85, indices: [0, 2]},
    {value: 90, indices: [1, 3]}
  ]);
  assert.deepEqual(S.tieGroups(RECORDS, 'name'), []);
});

test('compareValues is a total order with zero for equal values', () => {
  assert.equal(S.compareValues('a', 'b'), -1);
  assert.equal(S.compareValues('b', 'a'), 1);
  assert.equal(S.compareValues('a', 'a'), 0);
  assert.equal(S.compareValues(2, 10), -1);
});

test('decorate-sort-undecorate calls the key once per record', () => {
  const frames = S.decorateTrace(RECORDS, 'grade');
  assert.equal(frames.length, 4);
  assert.equal(frames[0].keyCalls, 0);
  assert.equal(frames[1].phase, 'decorate');
  assert.equal(frames[1].keyCalls, 5);
  assert.deepEqual(frames[1].pairs.map((pair) => pair.keyValue), [85, 90, 85, 90, 78]);
  assert.deepEqual(frames[2].pairs.map((pair) => pair.keyValue), [78, 85, 85, 90, 90]);
  assert.deepEqual(frames[3].records.map((record) => record.name), ['E', 'A', 'C', 'B', 'D']);
  assert.equal(frames[3].done, true);
  assert.equal(frames[3].keyCalls, 5);
});

test('the comparator adapter makes one call per comparison and agrees with the stable order', () => {
  const trace = S.compareTrace(RECORDS, S.compareGradeCity);
  assert.equal(trace.calls, 8);
  assert.equal(trace.steps.length, 8);
  assert.deepEqual(trace.order.map((record) => record.name), ['E', 'C', 'A', 'B', 'D']);
  for (let i = 1; i < trace.steps.length; i += 1) {
    assert.equal(trace.steps[i].calls, i + 1);
  }
  assert.equal(S.compareGradeCity({grade: 85, city: 'Berlin', name: 'C'}, {grade: 85, city: 'Oslo', name: 'A'}), -1);
  assert.equal(S.compareGradeCity({grade: 85, city: 'Oslo', name: 'A'}, {grade: 85, city: 'Oslo', name: 'A'}), 0);
});

test('bisect finds the lower and upper insertion points on duplicates', () => {
  const trace = S.bisectTrace([1, 3, 3, 5, 8], 3);
  assert.equal(trace.left, 1);
  assert.equal(trace.right, 3);
  assert.deepEqual(trace.lower.steps.map((step) => step.lo), [0, 0, 0]);
  assert.deepEqual(trace.lower.steps.map((step) => step.hi), [5, 2, 1]);
  assert.equal(S.bisectTrace([1, 3, 3, 5, 8], 0).left, 0);
  assert.equal(S.bisectTrace([1, 3, 3, 5, 8], 0).right, 0);
  assert.equal(S.bisectTrace([1, 3, 3, 5, 8], 9).left, 5);
  assert.equal(S.bisectTrace([1, 3, 3, 5, 8], 9).right, 5);
  assert.equal(S.bisectTrace([1, 3, 3, 5, 8], 4).left, 3);
  assert.equal(S.bisectTrace([1, 3, 3, 5, 8], 4).right, 3);
  assert.equal(S.bisectTrace([], 1).left, 0);
  assert.equal(S.bisectTrace([], 1).right, 0);
});

test('the CPython comparison table keeps the adaptive and worst-case bounds', () => {
  const sorted = S.sortedCounts('sorted');
  const reversed = S.sortedCounts('reversed');
  const random = S.sortedCounts('random');
  assert.equal(sorted.length, random.length);
  for (let i = 0; i < sorted.length; i += 1) {
    assert.equal(sorted[i].comparisons, sorted[i].n - 1);
    assert.equal(reversed[i].comparisons, reversed[i].n - 1);
    assert.ok(random[i].comparisons <= random[i].n * Math.ceil(Math.log2(random[i].n)));
    assert.ok(random[i].comparisons >= random[i].n - 1);
  }
  assert.equal(random[2].n, 32);
  assert.equal(random[2].comparisons, 122);
  assert.throws(() => S.sortedCounts('nearly sorted'), RangeError);
});

test('reverse=True and a reversed slice differ on ties', () => {
  const modes = S.reverseModes(RECORDS, 'grade');
  assert.deepEqual(modes.reverseTrue.map((record) => record.name), ['B', 'D', 'A', 'C', 'E']);
  assert.deepEqual(modes.reversedSlice.map((record) => record.name), ['D', 'B', 'C', 'A', 'E']);
  assert.equal(modes.same, false);
  assert.deepEqual(modes.tieGroups.map((group) => group.value), [85, 90]);
  const pair = [{name: 'x', k: 1}, {name: 'y', k: 1}, {name: 'z', k: 2}];
  assert.deepEqual(S.stableSortDescByKey(pair, 'k').map((record) => record.name), ['z', 'x', 'y']);
});
