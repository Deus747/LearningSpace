const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-foundations-collections.js');
const C = Lab.dsa.collections;

test('operation grid exposes the documented cost shape', () => {
  const rows = C.operationGrid();
  assert.equal(rows.length, 7);
  const front = rows.find((row) => row.op === 'insert at front');
  assert.equal(front.list, 'O(n)');
  assert.equal(front.deque, 'O(1)');
  const membership = rows.find((row) => row.op === 'x in s');
  assert.equal(membership.list, 'O(n)');
  assert.equal(membership.dict, 'O(1) avg');
});

test('membership counts are n for a list scan and 1 for a hash probe', () => {
  const list = C.membershipSeries('list', 8);
  assert.deepEqual(list.points.map((point) => point.count), [1, 2, 3, 4, 5, 6, 7, 8]);
  const set = C.membershipSeries('set', 8);
  assert.equal(set.points.every((point) => point.count === 1), true);
});

test('doubling ledger has the exact eight-append costs and a non-negative balance', () => {
  const ledger = C.capacityLedger(8);
  assert.deepEqual(ledger.rows.map((row) => row.actual), [1, 2, 3, 1, 5, 1, 1, 1]);
  assert.deepEqual(ledger.rows.map((row) => row.copied), [0, 1, 2, 0, 4, 0, 0, 0]);
  assert.equal(ledger.copies, 7);
  assert.equal(ledger.actual, 15);
  assert.equal(ledger.finalBalance, 9);
  assert.equal(ledger.rows.every((row) => row.balance >= 0), true);
  assert.equal(ledger.rows[7].capacity, 8);
});

test('ring buffer wraparound keeps logical order and rejects a full insert', () => {
  const ring = C.ringState();
  assert.equal(ring.capacity, 8);
  assert.deepEqual(ring.events[0].values, []);
  assert.deepEqual(ring.events[1].values, ['a']);
  assert.deepEqual(ring.events[3].values, ['z', 'a', 'b']);
  assert.equal(ring.events[3].head, 7);
  assert.deepEqual(ring.events[4].values, ['a', 'b']);
  assert.equal(ring.events[10].length, 8);
  assert.match(ring.events[11].note, /full/);
  assert.deepEqual(ring.final.values, ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  assert.equal(ring.final.length, 7);
});

test('key admission rejects mutable containers and tuples containing them', () => {
  assert.equal(C.keyAdmission('tuple').hashable, true);
  assert.equal(C.keyAdmission('frozenset').hashable, true);
  assert.equal(C.keyAdmission('list').hashable, false);
  assert.match(C.keyAdmission('list').reason, /mutable/);
  assert.equal(C.keyAdmission('tuple-list').hashable, false);
  assert.match(C.keyAdmission('tuple-list').reason, /inner list/);
});
