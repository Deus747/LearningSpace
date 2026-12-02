const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/advanced-dynamic-programming.js');
const {
  lisLengths,
  lisLength,
  lisSequence,
  editTable,
  editDistance,
  editScript,
  applyEditScript,
  editFrames,
  matrixChain,
  assignmentCost
} = Lab.lessons.advancedDynamicProgramming;

test('LIS lengths and patience length agree', () => {
  const nums = [10, 9, 2, 5, 3, 7, 101, 18];
  assert.deepEqual(lisLengths(nums), [1, 1, 1, 2, 2, 3, 4, 4]);
  assert.equal(lisLength(nums), 4);
  assert.equal(lisLength([]), 0);
  assert.equal(lisLength([2, 2, 2]), 1);
  assert.equal(lisLength([1, 2, 3, 4]), 4);
  assert.equal(lisLength([4, 3, 2, 1]), 1);
});

test('LIS reconstruction follows parent pointers', () => {
  assert.deepEqual(lisSequence([10, 9, 2, 5, 3, 7, 101, 18]), [2, 5, 7, 101]);
  assert.deepEqual(lisSequence([]), []);
  assert.deepEqual(lisSequence([5]), [5]);
  assert.deepEqual(lisSequence([2, 2, 2]), [2]);
});

test('edit-distance table matches the exact Levenshtein recurrence', () => {
  assert.deepEqual(editTable('kitten', 'sitting'), [
    [0, 1, 2, 3, 4, 5, 6, 7],
    [1, 1, 2, 3, 4, 5, 6, 7],
    [2, 2, 1, 2, 3, 4, 5, 6],
    [3, 3, 2, 1, 2, 3, 4, 5],
    [4, 4, 3, 2, 1, 2, 3, 4],
    [5, 5, 4, 3, 2, 2, 3, 4],
    [6, 6, 5, 4, 3, 3, 2, 3]
  ]);
  assert.equal(editDistance('kitten', 'sitting'), 3);
  assert.equal(editDistance('horse', 'ros'), 3);
  assert.equal(editDistance('', 'abc'), 3);
  assert.equal(editDistance('abc', ''), 3);
  assert.equal(editDistance('same', 'same'), 0);
});

test('edit scripts apply to the source and produce the target', () => {
  const pairs = [
    ['kitten', 'sitting'],
    ['horse', 'ros'],
    ['intention', 'execution'],
    ['', 'abc'],
    ['abc', ''],
    ['level', 'level'],
    ['ABCBDAB', 'BDCABA']
  ];
  for (const pair of pairs) {
    const script = editScript(pair[0], pair[1]);
    assert.equal(applyEditScript(pair[0], script), pair[1]);
    assert.equal(script.filter(function (step) { return step.op !== 'match'; }).length,
      editDistance(pair[0], pair[1]));
  }
  assert.deepEqual(editScript('', 'abc').map(function (step) { return step.op; }),
    ['insert', 'insert', 'insert']);
  assert.deepEqual(editScript('abc', '').map(function (step) { return step.op; }),
    ['delete', 'delete', 'delete']);
});

test('edit frames fill progressively and end with a complete traceback', () => {
  const frames = editFrames('kitten', 'sitting');
  assert.equal(frames[0].phase, 'base');
  assert.equal(frames[0].table[1][1], null);
  assert.equal(frames[0].table[0][7], 7);
  assert.equal(frames[1].phase, 'fill');
  assert.deepEqual([frames[1].row, frames[1].col], [1, 1]);
  assert.equal(frames[1].table[1][1], 1);
  assert.equal(frames[1].deps.length, 3);

  const fillFrames = frames.filter(function (frame) { return frame.phase === 'fill'; });
  assert.equal(fillFrames.length, 6 * 7);
  assert.deepEqual(fillFrames[fillFrames.length - 1].table, editTable('kitten', 'sitting'));

  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.deepEqual([last.row, last.col], [0, 0]);
  assert.equal(last.path.length, 8);
  assert.deepEqual(last.path[0], [6, 7]);
  assert.deepEqual(last.script, editScript('kitten', 'sitting'));
  assert.match(last.message, /7 operations/);
});

test('edit frames handle an empty source', () => {
  const frames = editFrames('', 'abc');
  assert.equal(frames[0].phase, 'base');
  assert.equal(frames[0].table[0][3], 3);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.equal(last.script.length, 3);
  assert.equal(applyEditScript('', last.script), 'abc');
});

test('matrix-chain interval DP returns the exact cost and split', () => {
  const result = matrixChain([10, 30, 5, 60]);
  assert.deepEqual(result.cost, [
    [0, 1500, 4500],
    [0, 0, 9000],
    [0, 0, 0]
  ]);
  assert.deepEqual(result.split, [
    [0, 0, 1],
    [0, 0, 1],
    [0, 0, 0]
  ]);
  assert.equal(result.minimum, 4500);
  assert.equal(matrixChain([5, 7]).minimum, 0);
  assert.throws(() => matrixChain([10]), RangeError);
});

test('bitmask assignment finds the minimum perfect matching', () => {
  assert.equal(assignmentCost([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), 5);
  assert.equal(assignmentCost([[2, 1], [1, 3]]), 2);
  assert.equal(assignmentCost([[7]]), 7);
  assert.equal(assignmentCost([]), 0);
  assert.throws(() => assignmentCost([[1, 2], [3]]), TypeError);
});
