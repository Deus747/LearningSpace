const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-trees-bst.js');
const B = Lab.dsa.bst;

const KEYS = [50, 30, 70, 20, 40, 60, 80, 35, 45, 65];

test('build, size, height and traversal orders of the reference tree', () => {
  const root = B.build(KEYS);
  assert.equal(B.size(root), 10);
  assert.equal(B.height(root), 3);
  assert.equal(B.height(null), -1);
  assert.equal(B.height(B.build([1])), 0);
  assert.deepEqual(B.inorder(root), [20, 30, 35, 40, 45, 50, 60, 65, 70, 80]);
  assert.deepEqual(B.preorder(root), [50, 30, 20, 40, 35, 45, 70, 60, 65, 80]);
  assert.deepEqual(B.postorder(root), [20, 35, 45, 40, 30, 65, 60, 80, 70, 50]);
  assert.deepEqual(B.levelorder(root), [50, 30, 70, 20, 40, 60, 80, 35, 45, 65]);
  assert.equal(B.contains(root, 65), true);
  assert.equal(B.contains(root, 66), false);
});

test('the in-order sequence is sorted after seeded random insertions and deletions', () => {
  const rnd = Lab.rng(808);
  for (let trial = 0; trial < 40; trial += 1) {
    let root = null;
    const alive = new Set();
    for (let step = 0; step < 120; step += 1) {
      const key = rnd.int(0, 40);
      if (rnd.next() < 0.65) {
        const result = B.insert(root, key);
        root = result.root;
        if (result.inserted) alive.add(key);
      } else {
        const result = B.remove(root, key);
        root = result.root;
        if (result.removed) alive.delete(key);
      }
      const expected = Array.from(alive).sort((a, b) => a - b);
      assert.deepEqual(B.inorder(root), expected);
      assert.equal(B.size(root), expected.length);
    }
  }
});

test('deletion preserves the in-order sequence for leaf, one-child and two-child nodes', () => {
  for (const key of KEYS) {
    const root = B.remove(B.build(KEYS), key);
    assert.deepEqual(B.inorder(root.root), KEYS.slice().sort((a, b) => a - b).filter((k) => k !== key), 'delete ' + key);
  }
  const empty = B.remove(B.build(KEYS), 999);
  assert.equal(empty.removed, false);
  assert.deepEqual(B.inorder(empty.root), KEYS.slice().sort((a, b) => a - b));
});

test('insertion traces end with the inserted key and rejection is explicit', () => {
  const frames = B.traceInsert([20, 10], 30);
  assert.equal(frames[frames.length - 1].done, true);
  assert.deepEqual(frames[frames.length - 1].nodes.map((n) => n.label), ['20', '10', '30']);
  const duplicate = B.traceInsert([20, 10], 10);
  assert.equal(duplicate.length, 1);
  assert.equal(duplicate[0].done, true);
  assert.equal(duplicate[0].result, false);
});

test('search traces report the comparison path and absence', () => {
  const found = B.traceSearch(KEYS, 65);
  assert.deepEqual(found[found.length - 1].visited, ['50', '70', '60', '65']);
  assert.equal(found[found.length - 1].result, true);
  const absent = B.traceSearch(KEYS, 66);
  assert.deepEqual(absent[absent.length - 1].visited, ['50', '70', '60', '65']);
  assert.equal(absent[absent.length - 1].result, false);
  const empty = B.traceSearch([], 1);
  assert.equal(empty[empty.length - 1].result, false);
});

test('delete traces end with a tree whose in-order sequence omits the key', () => {
  for (const key of KEYS) {
    const frames = B.traceDelete(KEYS, key);
    const last = frames[frames.length - 1];
    assert.equal(last.done, true);
    assert.equal(last.result, true);
    assert.equal(last.nodes.length, KEYS.length - 1);
    const labels = last.nodes.map((n) => Number(n.label)).sort((a, b) => a - b);
    assert.deepEqual(labels, KEYS.filter((k) => k !== key).sort((a, b) => a - b));
  }
  const absent = B.traceDelete(KEYS, 999);
  assert.equal(absent.length, 1);
  assert.equal(absent[0].result, false);
});

test('traversal traces visit every node once in the stated order', () => {
  for (const kind of ['pre', 'in', 'post', 'level']) {
    const frames = B.traceTraversal(KEYS, kind);
    const last = frames[frames.length - 1];
    assert.equal(last.done, true);
    const expected = B[kind === 'in' ? 'inorder' : kind === 'pre' ? 'preorder' : kind === 'post' ? 'postorder' : 'levelorder'](B.build(KEYS)).map(String);
    assert.deepEqual(last.visited, expected);
    assert.equal(last.visited.length, KEYS.length);
  }
});
