'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/segment-and-fenwick-trees.js');
const {
  nextPowerOfTwo,
  buildSegmentTree,
  nodeRange,
  segmentQuery,
  segmentQueryFrames,
  pointAdd,
  lowbit,
  fenwickBuild,
  fenwickPrefix,
  fenwickRange,
  fenwickAdd,
  fenwickQueryFrames
} = Lab.lessons.segmentAndFenwickTrees;

const VALUES = [5, 2, 7, 1, 3, 6, 4, 2];

test('size rounds up to a power of two', () => {
  assert.equal(nextPowerOfTwo(0), 1);
  assert.equal(nextPowerOfTwo(1), 1);
  assert.equal(nextPowerOfTwo(2), 2);
  assert.equal(nextPowerOfTwo(5), 8);
  assert.equal(nextPowerOfTwo(8), 8);
  assert.equal(nextPowerOfTwo(9), 16);
  assert.throws(() => nextPowerOfTwo(-1), /non-negative/);
});

test('build lays the leaves at size and fills parents with sums', () => {
  const built = buildSegmentTree(VALUES);
  assert.equal(built.n, 8);
  assert.equal(built.size, 8);
  assert.equal(built.tree.length, 16);
  assert.equal(built.tree[0], 0);
  assert.equal(built.tree[1], 30);
  assert.equal(built.tree[2], 15);
  assert.equal(built.tree[3], 15);
  assert.equal(built.tree[4], 7);
  assert.equal(built.tree[5], 8);
  assert.equal(built.tree[6], 9);
  assert.equal(built.tree[7], 6);
  assert.deepEqual(built.tree.slice(8), [5, 2, 7, 1, 3, 6, 4, 2]);
});

test('nodeRange maps heap indices to half-open array intervals', () => {
  assert.deepEqual(nodeRange(1, 8), [0, 8]);
  assert.deepEqual(nodeRange(2, 8), [0, 4]);
  assert.deepEqual(nodeRange(3, 8), [4, 8]);
  assert.deepEqual(nodeRange(5, 8), [2, 4]);
  assert.deepEqual(nodeRange(12, 8), [4, 5]);
  assert.deepEqual(nodeRange(15, 8), [7, 8]);
  assert.deepEqual(nodeRange(1, 1), [0, 1]);
});

test('segment query decomposes [2, 5) into nodes 12 and 5', () => {
  const built = buildSegmentTree(VALUES);
  const result = segmentQuery(built, 2, 5);
  assert.equal(result.sum, 11);
  assert.deepEqual(result.visited, [12, 5]);
});

test('segment query handles full, empty and four-node ranges', () => {
  const built = buildSegmentTree(VALUES);
  assert.deepEqual(segmentQuery(built, 1, 7), {sum: 23, visited: [9, 14, 5, 6]});
  assert.deepEqual(segmentQuery(built, 0, 8), {sum: 30, visited: [1]});
  assert.deepEqual(segmentQuery(built, 3, 4), {sum: 1, visited: [11]});
  assert.deepEqual(segmentQuery(built, 2, 2), {sum: 0, visited: []});
  assert.throws(() => segmentQuery(built, 2, 9), /left/);
});

test('non-power-of-two lengths use zero padding', () => {
  const built = buildSegmentTree([3, 1, 4, 1, 5]);
  assert.equal(built.size, 8);
  assert.equal(built.tree[1], 14);
  assert.equal(built.tree[2], 9);
  assert.equal(built.tree[3], 5);
  assert.deepEqual(segmentQuery(built, 0, 5), {sum: 14, visited: [12, 2]});
  assert.deepEqual(segmentQuery(built, 1, 5), {sum: 11, visited: [9, 12, 5]});
  assert.deepEqual(segmentQuery(built, 0, 3), {sum: 8, visited: [10, 4]});
  assert.equal(buildSegmentTree([]).tree.length, 2);
  assert.deepEqual(segmentQuery(buildSegmentTree([]), 0, 0), {sum: 0, visited: []});
});

test('pointAdd recomputes exactly the leaf-to-root path', () => {
  const built = buildSegmentTree(VALUES);
  const updated = pointAdd(built, 3, 9);
  assert.deepEqual(updated.path, [11, 5, 2, 1]);
  assert.equal(updated.oldValue, 1);
  assert.equal(updated.newValue, 10);
  assert.equal(updated.tree[11], 10);
  assert.equal(updated.tree[5], 17);
  assert.equal(updated.tree[2], 24);
  assert.equal(updated.tree[1], 39);
  assert.equal(updated.tree[3], 15);
  assert.equal(built.tree[11], 1);
  assert.equal(built.tree[1], 30);
  assert.equal(segmentQuery(updated, 2, 5).sum, 20);
});

test('segment frames report each node, running sum and halving step', () => {
  const frames = segmentQueryFrames(VALUES, 2, 5);
  assert.deepEqual(frames.map(frame => frame.kind), ['start', 'iteration', 'iteration', 'done']);
  const iterations = frames.filter(frame => frame.kind === 'iteration');
  assert.deepEqual(iterations.map(frame => frame.nodes.map(node => node.index)), [[12], [5]]);
  assert.deepEqual(iterations.map(frame => frame.sum), [3, 11]);
  assert.deepEqual(iterations.map(frame => [frame.l, frame.r, frame.nextL, frame.nextR]), [
    [10, 13, 5, 6],
    [5, 6, 3, 3]
  ]);
  assert.equal(iterations[0].nodes[0].side, 'right');
  assert.deepEqual(iterations[0].nodes[0].range, [4, 5]);
  assert.equal(iterations[1].nodes[0].side, 'left');
  assert.deepEqual(iterations[1].nodes[0].range, [2, 4]);
  assert.equal(frames[0].roles[10], 'candidate');
  assert.equal(frames[0].roles[8], undefined);
  assert.equal(iterations[0].roles[12], 'active');
  assert.equal(iterations[1].roles[12], 'success');
  assert.equal(frames[3].sum, 11);
  assert.match(frames[3].message, /the sum is 11/);
});

test('an empty segment query has a start and a done frame only', () => {
  const frames = segmentQueryFrames(VALUES, 4, 4);
  assert.deepEqual(frames.map(frame => frame.kind), ['start', 'done']);
  assert.equal(frames[1].sum, 0);
  assert.deepEqual(frames[1].visited, []);
});

test('Fenwick build matches the lowbit block sums', () => {
  const tree = fenwickBuild(VALUES);
  assert.deepEqual(tree, [0, 5, 7, 7, 15, 3, 9, 4, 30]);
  assert.equal(lowbit(1), 1);
  assert.equal(lowbit(6), 2);
  assert.equal(lowbit(8), 8);
  assert.equal(lowbit(12), 4);
  assert.deepEqual(fenwickBuild([]), [0]);
});

test('Fenwick prefix and range sums telescope', () => {
  const tree = fenwickBuild(VALUES);
  assert.equal(fenwickPrefix(tree, 0), 0);
  assert.equal(fenwickPrefix(tree, 2), 7);
  assert.equal(fenwickPrefix(tree, 5), 18);
  assert.equal(fenwickPrefix(tree, 6), 24);
  assert.equal(fenwickPrefix(tree, 8), 30);
  assert.equal(fenwickRange(tree, 2, 5), 11);
  assert.equal(fenwickRange(tree, 0, 8), 30);
  assert.equal(fenwickRange(tree, 3, 3), 0);
  assert.throws(() => fenwickPrefix(tree, 9), /count/);
  assert.throws(() => fenwickRange(tree, 5, 2), /left/);
});

test('Fenwick add touches i += lowbit(i) and does not mutate the input', () => {
  const tree = fenwickBuild(VALUES);
  const updated = fenwickAdd(tree, 3, 9);
  assert.deepEqual(updated.path, [4, 8]);
  assert.equal(updated.oldValue, 1);
  assert.equal(updated.newValue, 10);
  assert.equal(updated.tree[4], 24);
  assert.equal(updated.tree[8], 39);
  assert.equal(tree[4], 15);
  assert.equal(tree[8], 30);
  assert.equal(fenwickRange(updated.tree, 2, 5), 20);

  const shifted = fenwickAdd(tree, 4, 1);
  assert.deepEqual(shifted.path, [5, 6, 8]);
  assert.equal(shifted.tree[5], 4);
  assert.equal(shifted.tree[6], 10);
  assert.equal(shifted.tree[8], 31);
});

test('Fenwick query frames build prefix(right) then subtract prefix(left)', () => {
  const frames = fenwickQueryFrames(VALUES, 2, 5);
  assert.deepEqual(frames.map(frame => frame.kind), [
    'start', 'prefix-right', 'prefix-right', 'prefix-left', 'done'
  ]);
  assert.deepEqual(frames.filter(frame => frame.node !== null).map(frame => frame.node), [5, 4, 2]);
  assert.equal(frames[2].sumRight, 18);
  assert.equal(frames[4].sumLeft, 7);
  assert.equal(frames[4].result, 11);
  assert.deepEqual(frames[4].visited, [5, 4, 2]);
  assert.match(frames[4].message, /18 - 7 = 11/);
  assert.equal(frames[0].roles[0], 'inactive');
  assert.equal(frames[1].roles[5], 'active');
});

test('an empty Fenwick range subtracts the same prefix', () => {
  const frames = fenwickQueryFrames(VALUES, 5, 5);
  assert.equal(frames[frames.length - 1].result, 0);
  assert.equal(frames[frames.length - 1].sumRight, 18);
  assert.equal(frames[frames.length - 1].sumLeft, 18);
});

test('a single-element range agrees across both structures', () => {
  const built = buildSegmentTree(VALUES);
  const tree = fenwickBuild(VALUES);
  for (let i = 0; i < VALUES.length; i += 1) {
    assert.equal(segmentQuery(built, i, i + 1).sum, VALUES[i]);
    assert.equal(fenwickRange(tree, i, i + 1), VALUES[i]);
  }
});
