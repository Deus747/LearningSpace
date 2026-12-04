const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../assets/js/lib/dsa-trees-python.js');
const P = globalThis.Lab.dsa.pytrees;

test('the chain nodes form a single right spine', () => {
  const nodes = P.chain(6);
  assert.equal(nodes.length, 6);
  assert.equal(nodes[0].parent, null);
  for (let i = 1; i < nodes.length; i += 1) {
    assert.equal(nodes[i].parent, String(i - 1));
    assert.equal(nodes[i].side, 'right');
  }
  assert.deepEqual(P.chain(0), []);
});

test('iterative pre-order visits every node and keeps a constant stack', () => {
  const frames = P.traceIterative(12);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.deepEqual(last.visited, Array.from({length: 12}, (_, i) => i));
  assert.equal(last.maxDepth, 1);
  assert.deepEqual(P.preorderIterative(12), last.visited);
  assert.equal(P.traceIterative(0).slice(-1)[0].done, true);
});

test('recursive traces hit the limit on a chain that is deeper than the limit', () => {
  const frames = P.traceRecursive(12, 6);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.equal(last.error, true);
  assert.equal(last.depth, 7);
  assert.deepEqual(last.visited, [0, 1, 2, 3, 4, 5]);
  assert.ok(last.message.includes('RecursionError'));
});

test('recursive traces complete when the limit is at least the chain length', () => {
  const frames = P.traceRecursive(8, 8);
  const last = frames[frames.length - 1];
  assert.equal(last.error, false);
  assert.equal(last.done, true);
  assert.deepEqual(last.visited, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(last.maxDepth, 8);
});
