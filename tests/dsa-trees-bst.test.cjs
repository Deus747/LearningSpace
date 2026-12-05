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

test('traversal walks visit in the documented order and leave the frontier empty', () => {
  for (const kind of ['pre', 'in', 'post', 'level']) {
    const frames = B.traceTraversalWalk(KEYS, kind);
    const last = frames[frames.length - 1];
    const expected = B[kind === 'in' ? 'inorder' : kind === 'pre' ? 'preorder' : kind === 'post' ? 'postorder' : 'levelorder'](B.build(KEYS)).map(String);
    assert.deepEqual(last.visited, expected);
    assert.equal(last.frontier.length, 0);
    assert.equal(last.done, true);
    for (const frame of frames) {
      assert.ok(frame.frontier.every((id) => frame.nodes.some((node) => node.id === id)));
      assert.ok(frame.visited.every((id) => frame.nodes.some((node) => node.id === id)));
      if (frame.current !== null) assert.ok(frame.path[frame.path.length - 1] === frame.current);
    }
  }
  const empty = B.traceTraversalWalk([], 'in');
  assert.equal(empty[empty.length - 1].done, true);
  assert.deepEqual(empty[empty.length - 1].visited, []);
});

test('bounds narrow along every path and reproduce the inherited interval', () => {
  const info = B.boundsInfo(KEYS, 35);
  assert.equal(info.found, true);
  assert.deepEqual(info.interval, [30, 40]);
  assert.deepEqual(info.path.map((step) => step.decision), ['left', 'right', 'left', 'found']);
  // Each child's interval is a strict subset of its parent's, split at the parent key.
  for (const node of info.nodes) {
    for (const child of info.nodes.filter((n) => n.parent === node.id)) {
      const lo = (value) => (value === null ? -Infinity : value);
      const hi = (value) => (value === null ? Infinity : value);
      assert.ok(lo(child.lo) >= lo(node.lo));
      assert.ok(hi(child.hi) <= hi(node.hi));
      if (child.lo !== null) assert.ok(child.lo === Number(node.id) || child.lo === node.lo);
      if (child.hi !== null) assert.ok(child.hi === Number(node.id) || child.hi === node.hi);
    }
  }
  const absent = B.boundsInfo(KEYS, 66);
  assert.equal(absent.found, false);
  assert.deepEqual(absent.interval, [65, 70]);
  const rootInfo = B.boundsInfo(KEYS, 50);
  assert.deepEqual(rootInfo.interval, [null, null]);
});

test('deletion-case traces cover a leaf, a one-child and a two-child node', () => {
  const leaf = B.traceDeleteCase(KEYS, 20).pop();
  assert.equal(leaf.result.removed, 20);
  assert.deepEqual(leaf.result.inorder, [30, 35, 40, 45, 50, 60, 65, 70, 80]);
  const one = B.traceDeleteCase(KEYS, 60);
  assert.ok(one.some((frame) => frame.caseName === 'one child'));
  assert.deepEqual(one.pop().result.inorder, [20, 30, 35, 40, 45, 50, 65, 70, 80]);
  const two = B.traceDeleteCase(KEYS, 50);
  assert.ok(two.some((frame) => frame.successor === 'n5'));
  const middle = B.traceDeleteCase(KEYS, 30);
  assert.ok(middle.some((frame) => frame.successor === 'n7'));
  const last = two.pop();
  assert.deepEqual(last.result.inorder, [20, 30, 35, 40, 45, 60, 65, 70, 80]);
  // The copied label appears at the deleted node's id while the successor node is removed.
  const copy = two.find((frame) => frame.message.startsWith('Copy'));
  const labels = copy.nodes.map((node) => node.label);
  assert.equal(labels.filter((label) => label === '60').length, 2);
  assert.equal(copy.nodes.length, KEYS.length);
  assert.equal(B.traceDeleteCase(KEYS, 999).pop().result, null);
});

test('validity finds exactly the ancestor-descendant pairs and the inversion', () => {
  const valid = B.violationsOf(B.fromSpec({key: 10, left: {key: 5}, right: {key: 20}}));
  assert.deepEqual(valid.pairs, []);
  assert.equal(valid.sorted, true);
  const left = B.violationsOf(B.fromSpec({key: 10, left: {key: 5, left: null, right: {key: 12}}}));
  assert.deepEqual(left.pairs, [{ancestor: '10', descendant: '12', branch: 'left', message: '12 lies in the left subtree of 10 but is greater.'}]);
  assert.equal(left.sorted, false);
  assert.equal(left.inversion, 1);
  const right = B.violationsOf(B.fromSpec({key: 10, right: {key: 20, left: {key: 5}}}));
  assert.deepEqual(right.pairs.map((p) => [p.ancestor, p.descendant]), [['10', '5']]);
  assert.deepEqual(right.inorder, [10, 5, 20]);
});

test('height series is deterministic and matches the definitions', () => {
  const rows = B.heightSeries([1, 2, 8, 16, 32, 64]);
  assert.deepEqual(rows.map((r) => r.sorted), [0, 1, 7, 15, 31, 63]);
  assert.deepEqual(B.heightSeries([16]), B.heightSeries([16]));
  const row = rows.find((r) => r.n === 16);
  assert.equal(row.randomHeights.length, 5);
  // Every random height is a valid BST height for 16 keys.
  assert.ok(row.randomHeights.every((h) => h >= Math.floor(Math.log2(16)) && h <= 15));
  assert.ok(row.random < row.sorted);
  assert.equal(rows.find((r) => r.n === 8).log2, 3);
});
