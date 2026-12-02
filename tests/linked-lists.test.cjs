const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/linked-lists.js');
const {
  buildChain,
  toValues,
  traverseFrames,
  reverseFrames,
  floydFrames,
  mergeSorted
} = Lab.lessons.linkedLists;

test('buildChain links consecutive nodes and closes a cycle on request', () => {
  const linear = buildChain([10, 20, 30]);
  assert.deepEqual(linear.nodes, [
    {id: 0, value: 10, next: 1},
    {id: 1, value: 20, next: 2},
    {id: 2, value: 30, next: -1}
  ]);
  assert.equal(linear.head, 0);
  assert.equal(linear.length, 3);
  assert.deepEqual(toValues(linear.nodes, linear.head), [10, 20, 30]);

  const cyclic = buildChain([10, 20, 30], 1);
  assert.equal(cyclic.nodes[2].next, 1);
  assert.deepEqual(toValues(cyclic.nodes, cyclic.head), [10, 20, 30]);
  assert.deepEqual(buildChain([]), {nodes: [], head: -1, length: 0});
});

test('buildChain rejects invalid values and cycle targets', () => {
  assert.throws(() => buildChain('nope'), /array/);
  assert.throws(() => buildChain([1, NaN]), /finite/);
  assert.throws(() => buildChain([1, 2], 2), /valid node/);
  assert.throws(() => buildChain([1, 2], -2), /non-negative/);
  assert.throws(() => buildChain([], 0), /empty chain/);
  assert.throws(() => buildChain([1, 2], 1.5), /integer/);
});

test('traverseFrames visits each node once and ends on null', () => {
  const result = traverseFrames([7, 8, 9]);
  assert.deepEqual(result.visited, [0, 1, 2]);
  assert.deepEqual(result.frames.map(frame => frame.index), [0, 1, 2]);
  assert.deepEqual(result.frames.map(frame => frame.visited), [[0], [0, 1], [0, 1, 2]]);
  assert.equal(result.frames[2].done, true);
  assert.match(result.frames[2].message, /null/);

  const empty = traverseFrames([]);
  assert.equal(empty.frames.length, 1);
  assert.equal(empty.frames[0].index, -1);
  assert.deepEqual(empty.frames[0].visited, []);
});

test('reverseFrames rewires one link per step and ends at the old tail', () => {
  const result = reverseFrames([1, 2, 3]);
  assert.deepEqual(result.reversed, [3, 2, 1]);
  assert.equal(result.frames.length, 4);
  assert.deepEqual(result.frames.map(frame => frame.prev), [-1, 0, 1, 2]);
  assert.deepEqual(result.frames.map(frame => frame.curr), [0, 1, 2, -1]);
  assert.deepEqual(
    result.frames.map(frame => frame.nodes.map(node => node.next)),
    [
      [1, 2, -1],
      [-1, 2, -1],
      [-1, 0, -1],
      [-1, 0, 1]
    ]
  );
  assert.deepEqual(result.frames.map(frame => frame.head), [0, 0, 0, 2]);
  assert.equal(result.frames[3].done, true);
  assert.match(result.frames[3].message, /new head/);

  const single = reverseFrames([5]);
  assert.deepEqual(single.reversed, [5]);
  assert.equal(single.frames.length, 2);
  assert.equal(single.frames[1].nodes[0].next, -1);
  assert.equal(single.frames[1].head, 0);
  assert.deepEqual(reverseFrames([]), {frames: [], reversed: []});
});

test('reverseFrames snapshots do not alias the live chain', () => {
  const result = reverseFrames([1, 2, 3]);
  result.frames[0].nodes[0].next = 99;
  assert.equal(result.frames[1].nodes[0].next, -1);
});

test('mergeSorted is stable on equal values and preserves both tails', () => {
  assert.deepEqual(mergeSorted([1, 3, 5], [2, 4, 6]), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(mergeSorted([1, 2, 3], [4, 5]), [1, 2, 3, 4, 5]);
  assert.deepEqual(mergeSorted([], [1]), [1]);
  assert.deepEqual(mergeSorted([2, 2], [2, 3]), [2, 2, 2, 3]);
  assert.deepEqual(mergeSorted([5], []), [5]);
  assert.throws(() => mergeSorted([1], 'x'), /array/);
});

test('floydFrames finds a cycle entry with exact pointer positions', () => {
  const result = floydFrames([1, 2, 3, 4, 5, 6], 2);
  assert.equal(result.hasCycle, true);
  assert.equal(result.entry, 2);
  assert.deepEqual(
    result.frames.map(frame => [frame.slow, frame.fast, frame.phase]),
    [
      [0, 0, 'walk'],
      [1, 2, 'walk'],
      [2, 4, 'walk'],
      [3, 2, 'walk'],
      [4, 4, 'meet'],
      [0, 4, 'locate'],
      [1, 5, 'locate'],
      [2, 2, 'done']
    ]
  );
  assert.equal(result.frames[result.frames.length - 1].entry, 2);
  assert.match(result.frames[result.frames.length - 1].message, /node 2/);
});

test('floydFrames handles no cycle, a self-loop and a cycle at the head', () => {
  const acyclic = floydFrames([1, 2, 3], -1);
  assert.equal(acyclic.hasCycle, false);
  assert.equal(acyclic.entry, -1);
  assert.equal(acyclic.frames[acyclic.frames.length - 1].phase, 'none');

  const selfLoop = floydFrames([1, 2, 3], 2);
  assert.equal(selfLoop.hasCycle, true);
  assert.equal(selfLoop.entry, 2);

  const headLoop = floydFrames([1, 2, 3], 0);
  assert.equal(headLoop.hasCycle, true);
  assert.equal(headLoop.entry, 0);
  assert.equal(headLoop.frames[headLoop.frames.length - 1].phase, 'done');
  assert.equal(headLoop.frames[headLoop.frames.length - 1].slow, 0);
});

test('floydFrames reports an empty chain without pointers', () => {
  const result = floydFrames([], -1);
  assert.equal(result.hasCycle, false);
  assert.equal(result.entry, -1);
  assert.equal(result.frames[0].phase, 'none');
  assert.equal(result.frames[0].slow, -1);
});
