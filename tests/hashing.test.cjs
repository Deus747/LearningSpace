const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/hashing.js');
const {
  ACTIONS,
  hashIndex,
  emptyTable,
  loadFactor,
  probeLookup,
  insertKey,
  buildFrames
} = Lab.lessons.hashing;

function workedTable() {
  let table = emptyTable(7);
  for (const key of [10, 22, 31, 4, 15, 28]) {
    table = insertKey(table, key).table;
  }
  return table;
}

function actions(result) {
  return result.frames.map(frame => frame.action);
}

function indices(result) {
  return result.frames.map(frame => frame.index);
}

test('hashing maps negative keys into a non-negative slot', () => {
  assert.equal(hashIndex(10, 7), 3);
  assert.equal(hashIndex(22, 7), 1);
  assert.equal(hashIndex(0, 7), 0);
  assert.equal(hashIndex(-1, 7), 6);
  assert.equal(hashIndex(-8, 7), 6);
  assert.equal(hashIndex(-7, 7), 0);
  assert.throws(() => hashIndex(1.5, 7), TypeError);
  assert.throws(() => hashIndex(1, 0), RangeError);
  assert.throws(() => hashIndex(1, 2.5), RangeError);
});

test('tables start empty and report their exact load factor', () => {
  assert.deepEqual(emptyTable(3), [null, null, null]);
  assert.equal(loadFactor(emptyTable(7)), 0);
  assert.equal(loadFactor([1, null, 2, null]), 0.5);
  assert.equal(loadFactor([1, 2, 3, 4]), 1);
  assert.equal(loadFactor([]), 0);
  assert.throws(() => emptyTable(0), RangeError);
});

test('the worked insertion sequence produces the exact linear-probing table', () => {
  const table = workedTable();
  assert.deepEqual(table, [28, 22, 15, 10, 31, 4, null]);
  assert.equal(loadFactor(table), 6 / 7);

  const probeCounts = {};
  let scratch = emptyTable(7);
  for (const key of [10, 22, 31, 4, 15, 28]) {
    const result = insertKey(scratch, key);
    probeCounts[key] = result.probes;
    scratch = result.table;
  }
  assert.deepEqual(probeCounts, {10: 1, 22: 1, 31: 2, 4: 2, 15: 2, 28: 1});
  assert.equal(1 + 1 + 2 + 2 + 2 + 1, 9);
});

test('lookup 31 follows the collision at slot 3 and stops at the match', () => {
  const result = probeLookup(workedTable(), 31);
  assert.equal(result.found, true);
  assert.equal(result.index, 4);
  assert.equal(result.probes, 2);
  assert.deepEqual(indices(result), [3, 4]);
  assert.deepEqual(actions(result), ['collision', 'match']);
  assert.match(result.frames[0].message, /slot 3 holds 10/);
  assert.match(result.frames[1].message, /slot 4 holds 31\. Found/);
});

test('lookup 17 stops at the first empty slot and reports absence', () => {
  const result = probeLookup(workedTable(), 17);
  assert.equal(result.found, false);
  assert.equal(result.index, null);
  assert.equal(result.probes, 4);
  assert.deepEqual(indices(result), [3, 4, 5, 6]);
  assert.deepEqual(actions(result), ['collision', 'collision', 'collision', 'empty']);
  assert.equal(result.frames[3].value, null);
  assert.match(result.frames[3].message, /slot 6 is empty/);
});

test('insert 17 fills the last slot and does not mutate the input table', () => {
  const table = workedTable();
  const copy = table.slice();
  const result = insertKey(table, 17);
  assert.equal(result.inserted, true);
  assert.equal(result.index, 6);
  assert.equal(result.probes, 4);
  assert.equal(result.reason, 'inserted');
  assert.deepEqual(result.table, [28, 22, 15, 10, 31, 4, 17]);
  assert.deepEqual(table, copy);
  assert.deepEqual(actions(result), ['collision', 'collision', 'collision', 'inserted']);
  assert.deepEqual(indices(result), [3, 4, 5, 6]);
  assert.equal(result.frames[3].table[6], 17);
});

test('a duplicate key is detected at its stored slot and not inserted twice', () => {
  const table = workedTable();
  const result = insertKey(table, 31);
  assert.equal(result.inserted, false);
  assert.equal(result.reason, 'duplicate');
  assert.equal(result.index, 4);
  assert.equal(result.probes, 2);
  assert.deepEqual(actions(result), ['collision', 'duplicate']);
  assert.deepEqual(result.table, table);
  assert.match(result.frames[1].message, /already holds 31/);
});

test('a full table stops after m probes for both lookup and insertion', () => {
  const full = [28, 22, 15, 10, 31, 4, 17];
  const lookup = probeLookup(full, 8);
  assert.equal(lookup.found, false);
  assert.equal(lookup.probes, 7);
  assert.deepEqual(indices(lookup), [1, 2, 3, 4, 5, 6, 0, null]);
  assert.equal(lookup.frames[lookup.frames.length - 1].action, 'absent');
  assert.equal(lookup.frames[lookup.frames.length - 1].probes, 7);

  const insertion = insertKey(full, 8);
  assert.equal(insertion.inserted, false);
  assert.equal(insertion.reason, 'full');
  assert.equal(insertion.probes, 7);
  assert.equal(insertion.frames[insertion.frames.length - 1].action, 'full');
  assert.deepEqual(insertion.table, full);
  assert.equal(insertion.frames[0].action, 'collision');
});

test('probing wraps past the end of the table', () => {
  const table = [null, 5, 6];
  const result = probeLookup(table, 10);
  assert.equal(result.found, false);
  assert.equal(result.probes, 3);
  assert.deepEqual(indices(result), [1, 2, 0]);
  assert.deepEqual(actions(result), ['collision', 'collision', 'empty']);
});

test('the builder dispatches, validates and keeps action labels', () => {
  const table = workedTable();
  assert.equal(buildFrames(table, 'lookup', 31).found, true);
  assert.equal(buildFrames(table, 'insert', 17).reason, 'inserted');
  assert.throws(() => buildFrames(table, 'delete', 1), RangeError);
  assert.throws(() => probeLookup([], 1), TypeError);
  assert.throws(() => insertKey(table, 1.5), TypeError);
  assert.equal(ACTIONS.match, 'key found');
  assert.equal(ACTIONS.collision, 'occupied by another key — continue');
});

test('each frame carries an independent table snapshot', () => {
  const result = insertKey(workedTable(), 17);
  result.frames[0].table[0] = 999;
  assert.equal(result.table[0], 28);
  assert.notEqual(result.frames[result.frames.length - 1].table[0], 999);
});
