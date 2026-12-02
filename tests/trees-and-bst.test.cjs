'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');

require('../assets/js/lib/core.js');
const Lab = require('../assets/js/lessons/trees-and-bst.js');
const {
  SAMPLE_KEYS,
  buildBst,
  insertKey,
  containsKey,
  deleteKey,
  inorder,
  preorder,
  postorder,
  levelOrder,
  height,
  size,
  isBst,
  treeNodes,
  searchFrames,
  insertFrames,
  deleteFrames,
  bstFrames
} = Lab.lessons.treesAndBst;

const TREE = buildBst(SAMPLE_KEYS);

test('the sample BST has the documented size, height and inorder sequence', () => {
  assert.deepEqual(SAMPLE_KEYS, [8, 3, 10, 1, 6, 14, 4, 7, 13]);
  assert.equal(size(TREE), 9);
  assert.equal(height(TREE), 3);
  assert.equal(isBst(TREE), true);
  assert.deepEqual(inorder(TREE), [1, 3, 4, 6, 7, 8, 10, 13, 14]);
  assert.deepEqual(preorder(TREE), [8, 3, 1, 6, 4, 7, 10, 14, 13]);
  assert.deepEqual(postorder(TREE), [1, 4, 7, 6, 3, 13, 14, 10, 8]);
  assert.deepEqual(levelOrder(TREE), [8, 3, 10, 1, 6, 14, 4, 7, 13]);
});

test('search reports exact comparison counts for present and absent keys', () => {
  const found = containsKey(TREE, 7);
  assert.deepEqual(found, {found: true, comparisons: 4, path: [8, 3, 6, 7]});

  const absent = containsKey(TREE, 5);
  assert.deepEqual(absent, {found: false, comparisons: 4, path: [8, 3, 6, 4]});

  const root = containsKey(TREE, 8);
  assert.deepEqual(root, {found: true, comparisons: 1, path: [8]});
});

test('insert builds a copy, ignores duplicates and keeps the BST property', () => {
  const result = insertKey(TREE, 5);
  assert.equal(result.inserted, true);
  assert.equal(result.comparisons, 4);
  assert.equal(containsKey(result.root, 5).found, true);
  assert.equal(containsKey(TREE, 5).found, false, 'the original tree is unchanged');
  assert.equal(isBst(result.root), true);
  assert.deepEqual(inorder(result.root), [1, 3, 4, 5, 6, 7, 8, 10, 13, 14]);

  const duplicate = insertKey(TREE, 7);
  assert.equal(duplicate.inserted, false);
  assert.equal(duplicate.comparisons, 4);
  assert.equal(duplicate.root, TREE, 'a duplicate returns the same tree');
});

test('delete handles a leaf, one child and two children', () => {
  const leaf = deleteKey(TREE, 1);
  assert.equal(leaf.deleted, true);
  assert.equal(leaf.comparisons, 3);
  assert.equal(leaf.successor, null);
  assert.deepEqual(inorder(leaf.root), [3, 4, 6, 7, 8, 10, 13, 14]);

  const oneChild = deleteKey(TREE, 14);
  assert.equal(oneChild.deleted, true);
  assert.equal(oneChild.comparisons, 3);
  assert.deepEqual(inorder(oneChild.root), [1, 3, 4, 6, 7, 8, 10, 13]);

  const twoChildren = deleteKey(TREE, 3);
  assert.equal(twoChildren.deleted, true);
  assert.equal(twoChildren.comparisons, 2);
  assert.equal(twoChildren.successor, 4);
  assert.equal(twoChildren.successorSteps, 1);
  assert.deepEqual(inorder(twoChildren.root), [1, 4, 6, 7, 8, 10, 13, 14]);
  assert.equal(isBst(twoChildren.root), true);
});

test('deleting the root with two children promotes the successor', () => {
  const result = deleteKey(TREE, 8);
  assert.equal(result.comparisons, 1);
  assert.equal(result.successor, 10);
  assert.equal(result.root.key, 10);
  assert.equal(result.root.left.key, 3);
  assert.equal(result.root.right.key, 14);
  assert.deepEqual(inorder(result.root), [1, 3, 4, 6, 7, 10, 13, 14]);
});

test('absent deletion changes nothing and counts the searched path', () => {
  const result = deleteKey(TREE, 99);
  assert.equal(result.deleted, false);
  assert.equal(result.comparisons, 3);
  assert.deepEqual(inorder(result.root), inorder(TREE));
  assert.equal(isBst(result.root), true);
});

test('sorted insertion degenerates into a chain', () => {
  const chain = buildBst([1, 2, 3, 4, 5, 6, 7]);
  assert.equal(size(chain), 7);
  assert.equal(height(chain), 6);
  assert.equal(isBst(chain), true);
  assert.deepEqual(inorder(chain), [1, 2, 3, 4, 5, 6, 7]);
});

test('isBst checks the full bounds, not only immediate children', () => {
  assert.equal(isBst(null), true);
  assert.equal(isBst({key: 5, left: {key: 1, right: {key: 9}}, right: null}), false);
  assert.equal(isBst({key: 5, left: {key: 2, right: {key: 4}}, right: null}), true);
  assert.equal(isBst({key: 5, left: {key: 5}, right: null}), false);
});

test('treeNodes produces unique ids and consistent parent links', () => {
  const nodes = treeNodes(TREE);
  assert.equal(nodes.length, 9);
  const ids = new Set(nodes.map(function (node) { return node.id; }));
  assert.equal(ids.size, 9);
  const parentById = new Map(nodes.map(function (node) { return [node.id, node.parent]; }));
  for (const node of nodes) {
    if (node.parent === null) continue;
    assert.ok(ids.has(node.parent), 'parent id exists');
    assert.notEqual(parentById.get(node.id), node.id, 'a node is not its own parent');
  }
  assert.equal(nodes[0].label, '8');
});

test('search frames mark the comparison path and the final result', () => {
  const frames = searchFrames(TREE, 7);
  assert.equal(frames.length, 4);
  assert.equal(frames[3].found, true);
  assert.equal(frames[3].comparisons, 4);
  assert.equal(frames[3].inorder.join(','), '1,3,4,6,7,8,10,13,14');
  const foundNode = frames[3].nodes.find(function (node) { return node.label === '7'; });
  assert.equal(foundNode.role, 'success');
  assert.equal(frames[1].edgeRoles['n-nL'], 'active');
  assert.equal(frames[3].edgeRoles['nLR-nLRR'], 'active');

  const absent = searchFrames(TREE, 5);
  assert.equal(absent.length, 5);
  assert.equal(absent[4].found, false);
  assert.equal(absent[4].comparisons, 4);
  assert.equal(absent[4].pointers[0].label, 'null');
  const lastNode = absent[4].nodes.find(function (node) { return node.label === '4'; });
  assert.equal(lastNode.role, 'error');
});

test('insert frames end with a new leaf and leave the original snapshot alone', () => {
  const frames = insertFrames(TREE, 5);
  assert.equal(frames.length, 5);
  const last = frames[frames.length - 1];
  assert.equal(last.found, true);
  assert.equal(last.nodes.length, 10);
  assert.deepEqual(last.inorder, [1, 3, 4, 5, 6, 7, 8, 10, 13, 14]);
  assert.equal(last.pointers[0].label, 'new leaf');

  const duplicate = insertFrames(TREE, 7);
  assert.equal(duplicate.length, 4);
  assert.match(duplicate[duplicate.length - 1].message, /already present/);

  frames[0].nodes[0].label = '999';
  assert.notEqual(frames[1].nodes[0].label, '999', 'frames hold independent snapshots');
});

test('delete frames show the successor before the final tree', () => {
  const frames = deleteFrames(TREE, 3);
  assert.equal(frames.length, 4);
  const successorFrame = frames[2];
  assert.equal(successorFrame.pointers[0].label, 'successor');
  const successorNode = successorFrame.nodes.find(function (node) { return node.label === '4'; });
  assert.equal(successorNode.role, 'success');
  const last = frames[3];
  assert.equal(last.found, true);
  assert.equal(last.nodes.length, 8);
  assert.equal(last.nodes.some(function (node) { return node.label === '3'; }), false);
  assert.deepEqual(last.inorder, [1, 4, 6, 7, 8, 10, 13, 14]);
});

test('absent deletion ends with an error frame and no structural change', () => {
  const frames = deleteFrames(TREE, 99);
  assert.equal(frames.length, 4);
  assert.equal(frames[3].found, false);
  assert.equal(frames[3].nodes.length, 9);
  assert.match(frames[3].message, /absent/);
});

test('bstFrames dispatches and rejects unknown operations', () => {
  assert.deepEqual(bstFrames(TREE, 'search', 7), searchFrames(TREE, 7));
  assert.deepEqual(bstFrames(TREE, 'insert', 5), insertFrames(TREE, 5));
  assert.deepEqual(bstFrames(TREE, 'delete', 5), deleteFrames(TREE, 5));
  assert.throws(function () { bstFrames(TREE, 'traverse', 7); }, TypeError);
  assert.throws(function () { buildBst('123'); }, TypeError);
  assert.throws(function () { insertKey(TREE, '5'); }, TypeError);
  assert.throws(function () { containsKey(TREE, NaN); }, TypeError);
});
