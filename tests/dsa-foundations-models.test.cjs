const {test} = require('node:test');
const assert = require('node:assert/strict');

const Lab = require('../assets/js/lib/dsa-foundations-models.js');
const M = Lab.dsa.models;

test('identity rows keep identity, equality and hash distinct', () => {
  const rows = M.identityRows();
  assert.equal(rows.length, 4);
  const shared = rows.find((row) => row.id === 'shared');
  assert.equal(shared.is, true);
  assert.equal(shared.equal, true);
  const keys = rows.find((row) => row.id === 'keys');
  assert.equal(keys.is, false);
  assert.equal(keys.equal, true);
  assert.match(keys.hash, /hash 7 = hash 7/);
  const different = rows.find((row) => row.id === 'different');
  assert.equal(different.equal, false);
});

test('mutable default is one object across three calls; sentinel allocates three', () => {
  const bad = M.defaultTrace(false);
  assert.equal(bad.frames.length, 3);
  assert.deepEqual(bad.frames[0].defaultContents, [1]);
  assert.deepEqual(bad.frames[2].defaultContents, [1, 2, 3]);
  assert.equal(bad.distinctObjects, 1);
  assert.deepEqual(bad.final, [1, 2, 3]);
  const good = M.defaultTrace(true);
  assert.deepEqual(good.frames[2].result, [3]);
  assert.equal(good.distinctObjects, 3);
  assert.equal(good.frames.every((frame) => frame.fresh), true);
});

test('copy model shares both children only in the shallow case', () => {
  const shallow = M.copyModel('shallow');
  assert.equal(shallow.sharedChildren, 2);
  assert.equal(shallow.nodes.filter((node) => node.sharedWith).length, 2);
  const deep = M.copyModel('deep');
  assert.equal(deep.sharedChildren, 0);
  assert.equal(deep.mutatedCopy, '[1]');
  assert.equal(shallow.mutatedCopy, '[1, 9]');
});

test('reference counts reach zero, while a cycle survives until collection', () => {
  const frames = M.refcountFrames();
  assert.equal(frames[1].objects[0].count, 1);
  assert.equal(frames[2].objects[0].count, 2);
  assert.equal(frames[3].objects[0].count, 1);
  assert.equal(frames[4].alive, 0);
  assert.equal(frames[5].alive, 2);
  assert.equal(frames[5].cycle, true);
  assert.equal(frames[6].alive, 0);
});

test('a consistent hash finds an equal key; a raw hash misses it', () => {
  const good = M.bucketLookup(true);
  assert.equal(good.hit, true);
  assert.equal(good.storedBucket, good.lookupBucket);
  const bad = M.bucketLookup(false);
  assert.equal(bad.hit, false);
  assert.notEqual(bad.storedBucket, bad.lookupBucket);
  assert.equal(bad.buckets[bad.storedBucket].keys[0], 'Ada');
  assert.equal(bad.buckets[bad.lookupBucket].keys.includes('Ada'), false);
});
