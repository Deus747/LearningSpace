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
