'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/backtracking.js');
const {
  MODES,
  subsets,
  permutations,
  combinations,
  queens,
  subsetFrames,
  permutationFrames,
  combinationFrames,
  queensFrames,
  buildFrames
} = Lab.lessons.backtracking;

function validQueens(solution, n) {
  if (solution.length !== n) return false;
  const columns = new Set();
  const down = new Set();
  const up = new Set();
  for (let row = 0; row < n; row += 1) {
    const col = solution[row];
    if (col < 0 || col >= n) return false;
    if (columns.has(col) || down.has(row - col) || up.has(row + col)) return false;
    columns.add(col);
    down.add(row - col);
    up.add(row + col);
  }
  return true;
}

test('subset search returns every subset exactly once in include-first order', () => {
  assert.deepEqual(subsets([1, 2, 3]), [
    [1, 2, 3], [1, 2], [1, 3], [1], [2, 3], [2], [3], []
  ]);
  assert.deepEqual(subsets([]), [[]]);
  assert.equal(subsets([1, 2, 3, 4]).length, 16);
  assert.equal(new Set(subsets([1, 2, 3]).map(values => values.join(','))).size, 8);
});

test('permutation search returns n! orders and never repeats an item', () => {
  assert.deepEqual(permutations([1, 2, 3]), [
    [1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]
  ]);
  assert.deepEqual(permutations([]), [[]]);
  const four = permutations([1, 2, 3, 4]);
  assert.equal(four.length, 24);
  assert.ok(four.every(order => new Set(order).size === 4));
});

test('combination search respects k and prunes impossible suffixes', () => {
  assert.deepEqual(combinations([1, 2, 3, 4], 2), [
    [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]
  ]);
  assert.deepEqual(combinations([1, 2, 3, 4], 0), [[]]);
  assert.deepEqual(combinations([1, 2, 3, 4], 4), [[1, 2, 3, 4]]);
  assert.deepEqual(combinations([1, 2, 3, 4], 5), []);
  assert.equal(combinations([1, 2, 3, 4, 5], 3).length, 10);
});

test('N-Queens returns the two 4x4 solutions in column order', () => {
  assert.deepEqual(queens(4), [[1, 3, 0, 2], [2, 0, 3, 1]]);
  assert.deepEqual(queens(1), [[0]]);
  assert.deepEqual(queens(2), []);
  assert.deepEqual(queens(3), []);
  assert.equal(queens(6).length, 4);
  assert.ok(queens(6).every(solution => validQueens(solution, 6)));
});

test('subset frames form a 15-node include/exclude tree with 8 leaves', () => {
  const frames = subsetFrames([1, 2, 3]);
  assert.equal(frames.length, 16);
  assert.equal(frames[frames.length - 1].nodes.length, 15);
  assert.equal(frames[frames.length - 1].resultCount, 8);
  assert.equal(frames[frames.length - 1].pruned, 0);
  assert.deepEqual(frames[frames.length - 1].results, subsets([1, 2, 3]));
  const actions = frames.map(frame => frame.action);
  assert.equal(actions[0], 'start');
  assert.equal(actions[1], 'include');
  assert.equal(actions[2], 'include');
  assert.equal(actions[3], 'emit');
  assert.equal(actions.filter(action => action === 'emit').length, 8);
  assert.equal(frames[14].depth, 3);
  assert.equal(frames[14].nodes.at(-1).role, 'success');
  assert.equal(frames[0].nodes[0].role, 'active');
  assert.equal(frames[15].action, 'done');
});

test('permutation frames record one leaf per ordering', () => {
  const frames = permutationFrames([1, 2, 3]);
  assert.equal(frames.length, 17);
  assert.equal(frames[frames.length - 1].nodes.length, 16);
  assert.equal(frames[frames.length - 1].resultCount, 6);
  assert.deepEqual(frames[frames.length - 1].results, permutations([1, 2, 3]));
  assert.equal(frames.filter(frame => frame.action === 'choose').length, 9);
  assert.equal(frames.filter(frame => frame.action === 'emit').length, 6);
  assert.equal(frames[1].depth, 1);
  assert.equal(frames[frames.length - 1].results[0].length, 3);
});

test('combination frames show the one pruned suffix for C(4, 2)', () => {
  const frames = combinationFrames([1, 2, 3, 4], 2);
  assert.equal(frames.length, 13);
  assert.equal(frames[frames.length - 1].nodes.length, 11);
  assert.equal(frames[frames.length - 1].resultCount, 6);
  assert.equal(frames[frames.length - 1].pruned, 1);
  assert.deepEqual(frames[frames.length - 1].results, combinations([1, 2, 3, 4], 2));
  const prune = frames.find(frame => frame.action === 'prune');
  assert.ok(prune);
  assert.equal(prune.pruned, 1);
  assert.equal(prune.nodes.find(node => node.id === prune.nodeId).role, 'error');
  assert.match(prune.message, /prune/);
});

test('combination frames prune immediately when k exceeds the item count', () => {
  const frames = combinationFrames([1], 2);
  assert.deepEqual(frames.map(frame => frame.action), ['start', 'prune', 'done']);
  assert.equal(frames[1].resultCount, 0);
  assert.equal(frames[1].pruned, 1);
});

test('queen frames end with both solutions and keep a valid prefix invariant', () => {
  const frames = queensFrames(4);
  const last = frames[frames.length - 1];
  assert.equal(last.resultCount, 2);
  assert.deepEqual(last.results, [[1, 3, 0, 2], [2, 0, 3, 1]]);
  assert.equal(last.action, 'done');
  assert.equal(last.pruned, 44);
  assert.equal(frames.filter(frame => frame.action === 'solution').length, 2);
  assert.ok(frames.some(frame => frame.action === 'backtrack'));

  for (const frame of frames) {
    assert.ok(frame.depth <= 4);
    if (frame.action === 'place') {
      const column = Number(frame.nodes.find(node => node.id === frame.nodeId).label.slice(1));
      assert.ok(column >= 0 && column < 4);
    }
  }
});

test('buildFrames exposes the four presets and rejects unknown modes', () => {
  for (const mode of Object.keys(MODES)) {
    const frames = buildFrames(mode);
    assert.ok(frames.length > 1);
    assert.equal(frames[0].action, 'start');
  }
  assert.deepEqual(
    buildFrames('subsets').map(frame => frame.action).slice(0, 3),
    ['start', 'include', 'include']
  );
  assert.throws(() => buildFrames('nope'), TypeError);
});
