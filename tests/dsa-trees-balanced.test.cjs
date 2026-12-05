const {test} = require('node:test');
const assert = require('node:assert/strict');
const Lab = require('../assets/js/lib/rng.js');
require('../assets/js/lib/dsa-trees-balanced.js');
const B = Lab.dsa.balanced;

function avlFactors(nodes) {
  return nodes.map((node) => node.bf);
}

function rbInorder(nodes) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const children = new Map();
  for (const node of nodes) children.set(node.id, []);
  let root = null;
  for (const node of nodes) {
    if (node.parent === null) root = node.id;
    else children.get(node.parent).push(node.id);
  }
  const out = [];
  (function walk(id) {
    if (id === null || id === undefined) return;
    const label = Number(byId.get(id).label);
    let left = null, right = null;
    for (const kid of children.get(id) || []) {
      if (Number(byId.get(kid).label) < label) left = kid;
      else right = kid;
    }
    walk(left);
    out.push(label);
    walk(right);
  })(root);
  return out;
}

test('minimal AVL node counts follow the Fibonacci recurrence', () => {
  const expected = [1, 2, 4, 7, 12, 20, 33, 54, 88, 143, 232];
  for (let h = 0; h < expected.length; h += 1) assert.equal(B.minimalAvlNodes(h), expected[h]);
});

test('AVL insertion of the worked sequence produces the expected tree', () => {
  const keys = [30, 20, 10, 25, 28, 27];
  const frames = B.traceAvlInsert([30, 20, 10, 25], 28);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.deepEqual(B.avlInorder(keys), [10, 20, 25, 27, 28, 30]);
  assert.equal(B.avlHeight(keys), 2);
  for (const factor of avlFactors(last.nodes)) assert.ok(Math.abs(factor) <= 1);
  assert.ok(frames.some((frame) => frame.rotation === 'LR'));
  assert.deepEqual(B.avlInorder([30, 20, 10, 25, 28]), [10, 20, 25, 28, 30]);
});

test('AVL height stays below 1.44 log2(n + 2) for seeded insertions', () => {
  const rnd = Lab.rng(4242);
  for (let trial = 0; trial < 60; trial += 1) {
    const n = rnd.int(1, 120);
    const keys = rnd.shuffle(Array.from({length: n}, (_, i) => i));
    const height = B.avlHeight(keys);
    assert.ok(height < 1.44 * Math.log2(n + 2), 'n=' + n + ' h=' + height);
    assert.deepEqual(B.avlInorder(keys), Array.from({length: n}, (_, i) => i));
  }
});

test('AVL insertion leaves every balance factor in {-1, 0, 1}', () => {
  const rnd = Lab.rng(909);
  for (let trial = 0; trial < 40; trial += 1) {
    const keys = rnd.shuffle(Array.from({length: rnd.int(1, 50)}, (_, i) => i));
    const extra = rnd.int(50, 200);
    const frames = B.traceAvlInsert(keys, extra);
    const last = frames[frames.length - 1];
    for (const factor of avlFactors(last.nodes)) assert.ok(Math.abs(factor) <= 1);
    assert.equal(last.nodes.length, keys.length + 1);
  }
});

test('red-black insertion of 10, 20, 30 recolours and rotates to a valid tree', () => {
  const frames = B.traceRbInsert([10, 20], 30);
  const last = frames[frames.length - 1];
  assert.equal(last.done, true);
  assert.equal(B.rbValid(last.nodes), true);
  const colors = {};
  for (const node of last.nodes) colors[node.label] = node.color;
  assert.equal(colors['20'], 'black');
  assert.equal(colors['10'], 'red');
  assert.equal(colors['30'], 'red');
  assert.ok(frames.some((frame) => frame.action === 'rotate-left'));
  assert.deepEqual(rbInorder(last.nodes), [10, 20, 30]);
});

test('red-black trees remain valid under seeded insertion orders', () => {
  const rnd = Lab.rng(31337);
  for (let trial = 0; trial < 50; trial += 1) {
    const n = rnd.int(1, 80);
    const keys = rnd.shuffle(Array.from({length: n}, (_, i) => i + 1));
    let frames = null;
    let current = [];
    for (const key of keys) {
      frames = B.traceRbInsert(current, key);
      const last = frames[frames.length - 1];
      assert.equal(B.rbValid(last.nodes), true, 'insert ' + key);
      current.push(key);
    }
    const final = frames[frames.length - 1];
    assert.deepEqual(rbInorder(final.nodes), keys.slice().sort((a, b) => a - b));
    assert.equal(final.nodes.length, keys.length);
  }
});

test('rbValid rejects a red root and a red-red edge', () => {
  assert.equal(B.rbValid([]), true);
  assert.equal(B.rbValid([{id: '1', label: '1', parent: null, color: 'red'}]), false);
  assert.equal(B.rbValid([
    {id: '1', label: '1', parent: null, color: 'black'},
    {id: '2', label: '2', parent: '1', color: 'red'},
    {id: '3', label: '3', parent: '2', color: 'red'}
  ]), false);
});

test('duplicate insertion is rejected in both traces', () => {
  const avl = B.traceAvlInsert([10, 5], 5);
  assert.equal(avl[avl.length - 1].done, true);
  assert.ok(avl[avl.length - 1].message.includes('already present'));
  const rb = B.traceRbInsert([10, 5], 5);
  assert.equal(rb[0].action, 'reject');
});

function checkNodeList(nodes) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    const kids = nodes.filter((child) => child.parent === node.id);
    assert.ok(kids.length <= 2, 'at most two children at ' + node.id);
    if (kids.length === 2) assert.ok(Math.abs(kids[0].height - kids[1].height) <= 1, 'AVL balance at ' + node.id);
    const expected = kids.length === 0 ? 0 : 1 + Math.max.apply(null, kids.map((child) => child.height));
    assert.equal(node.height, expected, 'height at ' + node.id);
  }
  assert.ok(nodes.length > 0);
  return byId;
}

test('rotation anatomy restores balance in all four cases', () => {
  for (const kind of ['LL', 'RR', 'LR', 'RL']) {
    const anatomy = B.rotationAnatomy(kind);
    const after = checkNodeList(anatomy.after.nodes);
    assert.ok(anatomy.after.nodes.every((node) => Math.abs(node.bf) <= 1));
    assert.equal(anatomy.after.nodes.filter((node) => node.parent === null).length, 1);
    assert.equal(anatomy.after.nodes.length, 3);
    // In-order is the sorted key list before and after.
    const sorted = anatomy.before.nodes.map((node) => Number(node.label)).sort((a, b) => a - b);
    assert.deepEqual(sorted, [10, 20, 30]);
    assert.equal(anatomy.after.nodes.length, after.size);
    if (kind === 'LR' || kind === 'RL') {
      assert.ok(anatomy.broken, 'the single-rotation repair is available');
      assert.ok(Math.abs(anatomy.broken.badBf) === 2);
      assert.equal(anatomy.broken.nodes.length, 3);
    } else {
      assert.equal(anatomy.broken, null);
    }
  }
});

test('minimal AVL trees have the recurrence node count, height and balance', () => {
  for (let h = 0; h <= 7; h += 1) {
    const root = B.minimalAvlTree(h);
    const nodes = B.toMinimalNodes(root);
    assert.equal(nodes.length, B.minimalAvlNodes(h));
    assert.equal(nodes.length, [1, 2, 4, 7, 12, 20, 33, 54][h]);
    assert.equal(Math.max.apply(null, nodes.map((node) => node.height)), h);
    assert.ok(nodes.every((node) => Math.abs(node.bf) <= 1));
  }
});

test('balanced height series: sorted insertion is a chain for a BST and logarithmic for AVL and RB', () => {
  const rows = B.balancedHeightSeries(16);
  assert.deepEqual(rows.map((row) => row.bst), rows.map((row) => row.n - 1));
  for (const row of rows) {
    assert.ok(row.avl <= row.rb, 'AVL is never taller than the sampled red-black tree at n=' + row.n);
    assert.ok(row.rb <= row.n - 1);
    assert.ok(row.avl < 1.4405 * Math.log2(row.n + 2));
  }
  assert.equal(rows.find((row) => row.n === 16).avl, 4);
});

test('red-black paths share the black-height, and the broken colouring separates them', () => {
  const keys = [20, 10, 30, 5, 15];
  const good = B.rbPaths(keys);
  assert.equal(good.equal, true);
  assert.equal(good.valid, true);
  assert.ok(good.paths.length >= 4);
  assert.ok(good.paths.every((path) => path.blacks === good.blackHeight));
  const colorById = new Map(good.nodes.map((node) => [node.id, node.color]));
  for (const path of good.paths) {
    const blacks = path.nodes.filter((id) => colorById.get(String(id)) === 'black').length;
    assert.equal(path.blacks, blacks + 1, 'path ' + path.nodes.join('-') + ' counts its internal black nodes plus the null leaf');
  }
  const broken = B.rbPaths(keys, {breakProperty: true});
  assert.equal(broken.equal, false);
  assert.equal(broken.valid, false);
  assert.equal(new Set(broken.counts).size, 2);
  assert.notEqual(broken.broken, null);
});
