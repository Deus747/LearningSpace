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

test('balanced trees are ordered and their inorder is sorted', () => {
  const nodes = P.balanced(7);
  assert.equal(nodes.length, 7);
  assert.equal(nodes[0].label, '4');
  const check = P.checkBST(nodes);
  assert.equal(check.ok, true);
  assert.deepEqual(check.inorder, [1, 2, 3, 4, 5, 6, 7]);
});

test('the inorder generator chain suspends and resumes at each yield', () => {
  const frames = P.traceInorderGenerator(7);
  const yields = frames.filter((frame) => frame.message.indexOf('yield ') === 0);
  assert.equal(yields.length, 7);
  assert.deepEqual(yields.map((frame) => frame.output[frame.output.length - 1]), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(yields[0].chain.map((entry) => entry.id), ['4', '2', '1']);
  assert.deepEqual(yields[0].chain.map((entry) => entry.phase), ['left', 'left', 'yield']);
  assert.deepEqual(yields[6].chain.map((entry) => entry.id), ['4', '6', '7']);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.deepEqual(last.output, [1, 2, 3, 4, 5, 6, 7]);
});

test('the invariant checker accepts a valid BST and reports the broken node', () => {
  const valid = P.checkBST(P.bstNodes('valid'));
  assert.equal(valid.ok, true);
  const broken = P.checkBST(P.bstNodes('broken'));
  assert.equal(broken.ok, false);
  assert.deepEqual(broken.violations, [{id: '8', key: 8, low: 10, high: 15}]);
  assert.deepEqual(broken.inorder, [3, 5, 9, 10, 8, 15, 18]);
});

test('the hand-written max-heap mirrors heapq on negated priorities', () => {
  const ops = [
    {op: 'push', value: 5}, {op: 'push', value: 3}, {op: 'push', value: 8},
    {op: 'pop'}, {op: 'push', value: 1}, {op: 'pop'}, {op: 'pop'}
  ];
  const frames = P.traceHeapOps(ops);
  assert.deepEqual(frames.map((frame) => frame.hand), [[], [5], [5, 3], [8, 3, 5], [5, 3], [5, 3, 1], [3, 1], [1]]);
  for (const frame of frames) assert.deepEqual(frame.hand, frame.heap);
  assert.deepEqual(frames[frames.length - 1].extracted, [8, 5, 3]);
  assert.equal(frames[frames.length - 1].done, true);
});

test('depth series matches the chain traces', () => {
  const series = P.depthSeries(20, 12);
  assert.equal(series.limit, 12);
  assert.equal(series.points.length, 20);
  assert.equal(series.points[0].recursive, 1);
  assert.equal(series.points[19].recursive, 20);
  assert.equal(series.points[19].stack, 1);
  const recursive = P.traceRecursive(12, 12);
  assert.equal(recursive[recursive.length - 1].done, true);
  const over = P.traceRecursive(13, 12);
  assert.equal(over[over.length - 1].error, true);
});
