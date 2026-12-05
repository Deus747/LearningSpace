const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-foundations-protocols.js');
const P = Lab.dsa.protocols;

test('attribute lookup stops at the first dictionary that has the name', () => {
  assert.deepEqual(P.lookupPath('instance').steps, ['instance dictionary (hit)']);
  assert.equal(P.lookupPath('class').steps.length, 2);
  assert.equal(P.lookupPath('base').found, 'base class dictionary');
  assert.equal(P.lookupPath('missing').found, 'AttributeError');
  assert.equal(P.lookupPath('base').steps[2], 'base class dictionary (hit)');
});

test('a minimal container derives iteration and membership from getitem', () => {
  const length = P.derivedTrace('len');
  assert.equal(length.usedFallback, false);
  assert.equal(length.result, '3');
  const contains = P.derivedTrace('contains');
  assert.equal(contains.usedFallback, true);
  assert.equal(contains.frames[2].state, 'fallback');
  assert.equal(contains.result, 'True');
  const iteration = P.derivedTrace('iter');
  assert.equal(iteration.result, '10, 20, 30');
});

test('equal keys are found only when their hashes agree', () => {
  const good = P.eqHashLookup(true);
  assert.equal(good.hit, true);
  assert.equal(good.storedBucket, good.lookupBucket);
  const bad = P.eqHashLookup(false);
  assert.equal(bad.hit, false);
  assert.notEqual(bad.storedBucket, bad.lookupBucket);
  assert.match(bad.steps[2], /not found/);
});

test('total_ordering generates three methods and requires the fourth', () => {
  const rows = P.orderingTable();
  assert.equal(rows.filter((row) => row.generated).length, 3);
  assert.equal(rows.filter((row) => row.supplied).length, 2);
  assert.equal(rows.find((row) => row.method === '__eq__').generated, false);
});

test('slots model draws a dictionary against inline slots', () => {
  const model = P.slotsModel();
  assert.equal(model.withDict.parts.length, 3);
  assert.equal(model.withSlots.parts.length, 4);
  assert.match(model.withSlots.label, /__slots__/);
});
